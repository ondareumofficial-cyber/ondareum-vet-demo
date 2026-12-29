"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BriefingCard } from "@/components/admin/briefing-card";
import { ConsultationWorkspace } from "@/components/admin/consultation-workspace";
import { QrPosterModal } from "@/components/admin/qr-poster-modal";
import { QuickEntryBar } from "@/components/admin/quick-entry";
import { ReminderBoard } from "@/components/admin/reminder-board";
import { ReviewAssistant } from "@/components/admin/review-assistant";
import { HospitalForm } from "@/components/admin/hospital-form";
import { ManualAssistant } from "@/components/admin/manual-assistant";
import { GoldenBoard } from "@/components/admin/golden-board";
import { parseSheetManuals, type SheetManual } from "@/lib/manual";
import { bizHref, resolveBizPreset, type BizKey } from "@/lib/biz-presets";
import { PasswordGate } from "@/components/admin/password-gate";
import { useClientReady } from "@/components/use-store";
import { canDownloadCsv, consoleSubtitle, DIRECTOR_ONLY_LABEL, roleLabel, type AdminRole } from "@/lib/admin-role";
import { downloadCsv, tableToCsv } from "@/lib/csv";
import { fileStamp, formatDateTime, formatParty } from "@/lib/format";
import { buildSheetUpdatePayload, isSheetWriteOk, isVetReservation, parseSheetRows, toAdminRecord, type AdminRecord } from "@/lib/sheet";
import { loadConsultations } from "@/lib/storage";

export function AdminShell({ biz = "vet", lang = "ko" }: { biz?: string; lang?: "ko" | "en" }) {
  const presetKey: BizKey = resolveBizPreset(biz).key;
  const en = lang === "en";
  const mounted = useClientReady();
  const [role, setRole] = useState<AdminRole | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loginHint, setLoginHint] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rows, setRows] = useState<AdminRecord[] | null>(null);
  const [sheetManuals, setSheetManuals] = useState<SheetManual[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [tab, setTab] = useState<"전체" | "대기" | "상담중" | "예약확정" | "방문완료" | "도우미" | "문자" | "매뉴얼">("전체");
  const [qrOpen, setQrOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rowsRef = useRef<AdminRecord[] | null>(null);
  const pendingRef = useRef<Map<string, { status: string; memo: string }>>(new Map());
  const writingRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const response = await fetch("/api/sheet", { cache: "no-store" });
      const payload: unknown = await response.json();
      if (!response.ok || !isSheetWriteOk(payload)) throw new Error("sheet");
      const local = loadConsultations();
      const next = parseSheetRows(payload)
        .filter(isVetReservation)
        .map((row) => {
          const localChat = local.find((item) => row.summary.includes(item.id));
          const record = toAdminRecord(row, localChat?.messages);
          const pending = pendingRef.current.get(record.id);
          if (pending) return { ...record, status: pending.status, memo: pending.memo };
          if (writingRef.current.has(record.id)) {
            const local = rowsRef.current?.find((item) => item.id === record.id);
            if (local) return { ...record, status: local.status, memo: local.memo };
          }
          return record;
        });
      setRows(next);
      setSheetManuals(parseSheetManuals(payload));
      setError("");
    } catch {
      setError("시트 데이터를 불러오지 못했습니다.");
      setRows((current) => current ?? []);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetch("/api/admin-auth", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload: { authenticated?: boolean; role?: AdminRole; hint?: string | null }) => {
        if (!active) return;
        setLoginHint(typeof payload.hint === "string" ? payload.hint : null);
        setRole(payload.authenticated && (payload.role === "director" || payload.role === "staff") ? payload.role : null);
      })
      .catch(() => {
        if (active) setRole(null);
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!role) return;
    let active = true;
    const run = () => {
      if (active) void load();
    };
    const timer = window.setInterval(run, 30_000);
    const kickoff = window.setTimeout(run, 0);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.clearTimeout(kickoff);
    };
  }, [role, load]);

  function applyLocal(id: string, patch: { status?: string; memo?: string }) {
    setRows((current) => (current ? current.map((row) => (row.id === id ? { ...row, ...patch } : row)) : current));
  }

  async function flushRow(id: string) {
    if (writingRef.current.has(id)) return;
    writingRef.current.add(id);
    let failed = false;
    while (!failed) {
      const desired = pendingRef.current.get(id);
      if (!desired) break;
      pendingRef.current.delete(id);
      try {
        const response = await fetch("/api/sheet", {
          method: "POST",
          headers: { "content-type": "text/plain;charset=utf-8" },
          body: JSON.stringify(buildSheetUpdatePayload(id, desired)),
        });
        const payload: unknown = await response.json().catch(() => null);
        if (!response.ok || !isSheetWriteOk(payload)) throw new Error("sheet");
        setToast({ tone: "ok", text: "구글 시트에 저장되었습니다 ✓" });
      } catch {
        failed = true;
        pendingRef.current.delete(id);
        setToast({ tone: "err", text: "시트 저장에 실패했습니다. 다시 시도해 주세요." });
        void load();
      }
    }
    writingRef.current.delete(id);
    if (!failed && pendingRef.current.has(id)) void flushRow(id);
  }

  function saveToSheet(id: string, patch: { status?: string; memo?: string }) {
    const previous = rowsRef.current?.find((row) => row.id === id);
    if (!previous) return;
    const desired = {
      status: patch.status ?? pendingRef.current.get(id)?.status ?? previous.status,
      memo: patch.memo ?? pendingRef.current.get(id)?.memo ?? previous.memo,
    };
    pendingRef.current.set(id, desired);
    applyLocal(id, desired);
    void flushRow(id);
  }

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (!mounted || !authReady) {
    return (
      <div className="min-h-dvh bg-[#F8FAFC]">
        <p className="px-4 py-8 text-sm text-slate-500">{en ? "Loading the admin console." : "관리 화면을 준비하고 있습니다."}</p>
      </div>
    );
  }

  if (!role) {
    return <PasswordGate hint={en && loginHint ? loginHint.replace("대표님·원장님", "Owner").replace("직원", "Staff") : loginHint} lang={lang} onSuccess={setRole} />;
  }

  const csvAllowed = canDownloadCsv(role);

  const list = rows ?? [];
  const waiting = list.filter((item) => item.status === "대기").length;
  const consulting = list.filter((item) => item.status === "상담중").length;
  const confirmed = list.filter((item) => item.status === "예약확정").length;
  const visited = list.filter((item) => item.status === "방문완료").length;
  const needle = query.trim();
  const showingAssistant = tab === "도우미";
  const showingReminders = tab === "문자";
  const showingManual = tab === "매뉴얼";
  const visible = list.filter((item) => {
    if (!showingAssistant && !showingReminders && !showingManual && tab !== "전체" && item.status !== tab) return false;
    if (!needle) return true;
    return item.guardianName.includes(needle);
  });

  return (
    <div className="min-h-dvh bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-3 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0F172A] text-sm font-bold text-white">{en ? "O" : "온"}</span>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold">{en ? "Ondareum AI desk" : "온다름 AI 실장"}</p>
              <p className="truncate text-xs text-slate-500">{en ? (role === "director" ? "Operations console · Owner" : "Operations console · Front desk") : consoleSubtitle(role)}</p>
            </div>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Link href={bizHref("/", presetKey, lang)} className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
              {en ? "Customer chat" : "고객 상담"}
            </Link>
            <button type="button" onClick={() => setSettingsOpen(true)} className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
              {en ? "Business info" : "병원 정보"}
            </button>
            <button type="button" onClick={() => setQrOpen(true)} className="rounded-xl border-2 border-[#0F172A] bg-white px-3 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#0F172A] hover:text-white">
              {en ? "Booking QR code" : "예약 QR코드"}
            </button>
            <button
              type="button"
              onClick={() => void load()}
              disabled={refreshing}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {refreshing ? (en ? "Refreshing" : "새로고침 중") : en ? "Refresh" : "새로고침"}
            </button>
            <span className="rounded-full bg-[#F0FDFA] px-3 py-1 text-xs font-semibold text-[#0F766E]">{en ? (role === "director" ? "Owner" : "Front desk") : roleLabel(role)}</span>
            <button
              type="button"
              onClick={() => {
                void fetch("/api/admin-auth", { method: "DELETE" }).finally(() => setRole(null));
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {en ? "Log out" : "로그아웃"}
            </button>
            <button
              type="button"
              disabled={!csvAllowed}
              onClick={() => {
                if (!canDownloadCsv(role)) return;
                downloadCsv(
                  `온다름_상담내역_${fileStamp()}.csv`,
                  tableToCsv(
                    en ? ["Received", "Customer", "Phone", "Summary", "Requested time", "Status", "Visits", "Memo"] : ["접수 시간", "보호자/반려동물명", "연락처", "문의 내용 요약", "희망 예약일", "상태", "방문횟수", "메모"],
                    visible.map((item) => [formatDateTime(item.createdAt), formatParty(item), item.phone, item.inquirySummary, item.preferredDate, item.status, item.visitCount == null ? "" : String(item.visitCount), item.memo]),
                  ),
                );
              }}
              title={csvAllowed ? (en ? "Downloads the current tab and search results" : "현재 탭과 검색 결과만 받습니다") : en ? "Owner only" : DIRECTOR_ONLY_LABEL}
              className="rounded-xl bg-[#0D9488] px-3 py-2 text-sm font-semibold text-white hover:bg-[#0F766E] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
            >
              {en ? "Download CSV" : "엑셀(CSV) 다운로드"}
            </button>
            {csvAllowed ? null : <span className="text-xs font-medium text-slate-500">{en ? "Owner only" : DIRECTOR_ONLY_LABEL}</span>}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-4 lg:px-6 lg:py-6">
        <BriefingCard items={list} lang={lang} />
        <GoldenBoard items={list} biz={presetKey} lang={lang} />
        <QuickEntryBar lang={lang}
          onSaved={(message) => {
            setToast({ tone: "ok", text: message });
            void load();
          }}
        />
        <section className="grid grid-cols-2 overflow-hidden rounded-2xl bg-white shadow-[0_8px_30px_rgba(15,23,42,0.06)] lg:grid-cols-4">
          <StatusCell label={en ? "All requests" : "전체 상담"} value={rows === null ? "…" : String(list.length)} />
          <StatusCell label={en ? "Waiting" : "대기"} value={rows === null ? "…" : String(waiting)} />
          <StatusCell label={en ? "Confirmed" : "예약확정"} value={rows === null ? "…" : String(confirmed)} />
          <StatusCell label={en ? "AI reply rate today" : "오늘의 AI 응답률"} value="100%" accent />
        </section>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["전체", list.length],
                ["대기", waiting],
                ["상담중", consulting],
                ["예약확정", confirmed],
                ["방문완료", visited],
              ] as const
            ).map(([label, count]) => (
              <button
                key={label}
                type="button"
                onClick={() => setTab(label)}
                className={`min-h-11 rounded-full px-4 text-sm font-semibold ${tab === label ? "bg-[#0F172A] text-white" : "bg-white text-slate-600 shadow-[0_8px_30px_rgba(15,23,42,0.06)]"}`}
              >
                {en ? ({ 전체: "All", 대기: "Waiting", 상담중: "In progress", 예약확정: "Confirmed", 방문완료: "Visited" }[label] ?? label) : label} {count}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setTab("도우미")}
              className={`min-h-11 rounded-full px-4 text-sm font-semibold ${tab === "도우미" ? "bg-[#0F172A] text-white" : "bg-white text-slate-600 shadow-[0_8px_30px_rgba(15,23,42,0.06)]"}`}
            >
              {en ? "Review replies and promo" : "AI 리뷰 답글 & 홍보글 도우미"}
            </button>
            <button
              type="button"
              onClick={() => setTab("문자")}
              className={`min-h-11 rounded-full px-4 text-sm font-semibold ${tab === "문자" ? "bg-[#0F172A] text-white" : "bg-white text-slate-600 shadow-[0_8px_30px_rgba(15,23,42,0.06)]"}`}
            >
              {en ? "Reminder texts" : "리마인드·케어 문자"}
            </button>
            <button
              type="button"
              onClick={() => setTab("매뉴얼")}
              className={`min-h-11 rounded-full px-4 text-sm font-semibold ${tab === "매뉴얼" ? "bg-[#0F172A] text-white" : "bg-white text-slate-600 shadow-[0_8px_30px_rgba(15,23,42,0.06)]"}`}
            >
              {en ? "Staff manual" : "직원 매뉴얼 도우미"}
            </button>
          </div>
          {showingAssistant || showingReminders || showingManual ? null : (
            <label className="block text-sm text-slate-500">
              <span className="sr-only">{en ? "Search by name" : "보호자 이름 검색"}</span>
              <input
                value={query}
                maxLength={40}
                onChange={(event) => setQuery(event.target.value.slice(0, 40))}
                placeholder={en ? "Search by name" : "보호자 이름 검색"}
                className="min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-[#0F172A] outline-none ring-[#0D9488] focus:ring-2 lg:w-64"
              />
            </label>
          )}
        </div>
        {showingAssistant ? (
          <ReviewAssistant lang={lang} />
        ) : showingReminders ? (
          <ReminderBoard items={list} lang={lang} />
        ) : showingManual ? (
          <ManualAssistant role={role} biz={presetKey} sheetManuals={sheetManuals} lang={lang} />
        ) : (
          <>
            <p className="text-sm text-slate-500">{en ? "The list refreshes every 30 seconds. CSV includes only the rows on screen." : "목록은 30초마다 다시 불러옵니다. 엑셀은 지금 보이는 목록만 받습니다."}</p>
            {error ? <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{en ? "Could not load the booking list." : error}</p> : null}
            {rows === null ? (
              <p className="rounded-2xl bg-white px-5 py-10 text-sm text-slate-500 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">{en ? "Loading bookings." : "시트 데이터를 불러오는 중입니다."}</p>
            ) : (
              <ConsultationWorkspace items={visible} lang={lang} onStatus={(id, status) => void saveToSheet(id, { status })} onMemo={(id, memo) => void saveToSheet(id, { memo })} />
            )}
          </>
        )}
      </main>
      {toast ? (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 max-w-xs rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-lg ${toast.tone === "ok" ? "bg-[#0D9488]" : "bg-rose-600"}`}
        >
          {toast.text}
        </div>
      ) : null}

      <QrPosterModal open={qrOpen} onClose={() => setQrOpen(false)} />
      {settingsOpen ? (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-[#0F172A]/40 p-4">
          <div className="my-8 w-full max-w-2xl">
            <div className="mb-3 flex justify-end">
              <button type="button" onClick={() => setSettingsOpen(false)} className="rounded-xl bg-white px-3 py-2 text-sm font-medium text-[#0F172A] shadow">
                {en ? "Close" : "닫기"}
              </button>
            </div>
            <HospitalForm lang={lang} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function StatusCell({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="border-b border-r border-slate-100 px-5 py-4 last:border-r-0 lg:border-b-0">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${accent ? "text-[#0D9488]" : "text-[#0F172A]"}`}>{value}</p>
    </div>
  );
}
