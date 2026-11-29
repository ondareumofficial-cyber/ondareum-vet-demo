"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ConsultationWorkspace } from "@/components/admin/consultation-workspace";
import { HospitalForm } from "@/components/admin/hospital-form";
import { PasswordGate } from "@/components/admin/password-gate";
import { useAdminAuthed, useClientReady } from "@/components/use-store";
import { downloadCsv, tableToCsv } from "@/lib/csv";
import { fileStamp, formatDateTime, formatParty } from "@/lib/format";
import { isVetReservation, parseSheetRows, toAdminRecord, type AdminRecord } from "@/lib/sheet";
import { loadSheetOverrides, saveSheetOverride, type SheetOverride } from "@/lib/sheet-store";
import { loadConsultations, writeAdminAuthed } from "@/lib/storage";

export function AdminShell() {
  const mounted = useClientReady();
  const authed = useAdminAuthed();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rows, setRows] = useState<AdminRecord[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const response = await fetch("/api/sheet", { cache: "no-store" });
      const payload: unknown = await response.json();
      if (!response.ok) throw new Error("sheet");
      const overrides = loadSheetOverrides();
      const local = loadConsultations();
      const vet = parseSheetRows(payload).filter(isVetReservation);
      const next = vet.map((row) => {
        const localChat = local.find((item) => row.summary.includes(item.id));
        return toAdminRecord(row, overrides[row.id], localChat?.messages);
      });
      setRows(next);
      setError("");
    } catch {
      setError("시트 데이터를 불러오지 못했습니다.");
      setRows((current) => current ?? []);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!authed) return;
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
  }, [authed, load]);

  function patch(id: string, override: SheetOverride, apply: (row: AdminRecord) => AdminRecord) {
    saveSheetOverride(id, override);
    setRows((current) => (current ? current.map((row) => (row.id === id ? apply(row) : row)) : current));
  }

  if (!mounted) {
    return (
      <div className="min-h-dvh bg-[#F8FAFC]">
        <p className="px-4 py-8 text-sm text-slate-500">관리 화면을 준비하고 있습니다.</p>
      </div>
    );
  }

  if (!authed) {
    return (
      <PasswordGate
        onSuccess={() => {
          writeAdminAuthed(true);
        }}
      />
    );
  }

  const list = rows ?? [];
  const waiting = list.filter((item) => item.status === "대기").length;
  const confirmed = list.filter((item) => item.status === "예약완료").length;

  return (
    <div className="min-h-dvh bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-3 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0F172A] text-sm font-bold text-white">온</span>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold">온다름 AI 실장</p>
              <p className="truncate text-xs text-slate-500">클리닉 운영 콘솔</p>
            </div>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Link href="/" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
              고객 상담
            </Link>
            <button type="button" onClick={() => setSettingsOpen(true)} className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
              병원 정보
            </button>
            <button
              type="button"
              onClick={() => void load()}
              disabled={refreshing}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {refreshing ? "새로고침 중" : "새로고침"}
            </button>
            <button type="button" onClick={() => writeAdminAuthed(false)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              로그아웃
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  `온다름동물병원_상담내역_${fileStamp()}.csv`,
                  tableToCsv(
                    ["접수 시간", "보호자/반려동물명", "연락처", "문의 내용 요약", "희망 예약일", "상태", "메모"],
                    list.map((item) => [formatDateTime(item.createdAt), formatParty(item), item.phone, item.inquirySummary, item.preferredDate, item.status, item.memo]),
                  ),
                )
              }
              className="rounded-xl bg-[#0D9488] px-3 py-2 text-sm font-semibold text-white hover:bg-[#0F766E]"
            >
              엑셀(CSV) 다운로드
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-4 lg:px-6 lg:py-6">
        <section className="grid grid-cols-2 overflow-hidden rounded-2xl bg-white shadow-[0_8px_30px_rgba(15,23,42,0.06)] lg:grid-cols-4">
          <StatusCell label="전체 상담" value={rows === null ? "…" : String(list.length)} />
          <StatusCell label="예약 대기" value={rows === null ? "…" : String(waiting)} />
          <StatusCell label="예약 확정" value={rows === null ? "…" : String(confirmed)} />
          <StatusCell label="오늘의 AI 응답률" value="100%" accent />
        </section>
        <p className="text-sm text-slate-500">
          상태와 메모는 이 브라우저에만 저장됩니다. 연결된 시트는 새 접수 추가만 지원하고, 기존 행의 상태·메모 수정은 반영되지 않습니다. 목록은 30초마다 다시 불러옵니다.
        </p>
        {error ? <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
        {rows === null ? (
          <p className="rounded-2xl bg-white px-5 py-10 text-sm text-slate-500 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">시트 데이터를 불러오는 중입니다.</p>
        ) : (
          <ConsultationWorkspace
            items={list}
            onStatus={(id, status) => patch(id, { status }, (row) => ({ ...row, status }))}
            onMemo={(id, memo) => patch(id, { memo }, (row) => ({ ...row, memo }))}
          />
        )}
      </main>

      {settingsOpen ? (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-[#0F172A]/40 p-4">
          <div className="my-8 w-full max-w-2xl">
            <div className="mb-3 flex justify-end">
              <button type="button" onClick={() => setSettingsOpen(false)} className="rounded-xl bg-white px-3 py-2 text-sm font-medium text-[#0F172A] shadow">
                닫기
              </button>
            </div>
            <HospitalForm />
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
