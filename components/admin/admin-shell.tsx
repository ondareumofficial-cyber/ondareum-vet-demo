"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ConsultationHistory } from "@/components/admin/consultation-history";
import { ConsultationTable } from "@/components/admin/consultation-table";
import { HospitalForm } from "@/components/admin/hospital-form";
import { PasswordGate } from "@/components/admin/password-gate";
import { SummaryCards } from "@/components/admin/summary-cards";
import { useAdminAuthed, useClientReady, useConsultations } from "@/components/use-store";
import { consultationsToCsv, downloadCsv } from "@/lib/csv";
import { cycleStatus, fileStamp, isBookingRecord, sortByNewest } from "@/lib/format";
import { updateConsultationStatus, writeAdminAuthed } from "@/lib/storage";
import type { AdminView } from "@/lib/types";

const MENUS: { id: AdminView; label: string }[] = [
  { id: "dashboard", label: "대시보드 홈" },
  { id: "bookings", label: "예약 관리" },
  { id: "history", label: "AI 상담 내역" },
  { id: "settings", label: "병원 정보 설정" },
];

const TITLES: Record<AdminView, string> = {
  dashboard: "대시보드 홈",
  bookings: "예약 관리",
  history: "AI 상담 내역",
  settings: "병원 정보 설정",
};

function viewFromHash(hash: string): AdminView {
  const value = hash.replace("#", "");
  if (value === "bookings" || value === "history" || value === "settings" || value === "dashboard") return value;
  return "dashboard";
}

function subscribeHash(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

function getHashView(): AdminView {
  return viewFromHash(window.location.hash);
}

export function AdminShell() {
  const mounted = useClientReady();
  const authed = useAdminAuthed();
  const items = useConsultations();
  const view = useSyncExternalStore(subscribeHash, getHashView, () => "dashboard" as const);
  const [menuOpen, setMenuOpen] = useState(false);

  function selectView(next: AdminView) {
    window.history.replaceState(null, "", `#${next}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    setMenuOpen(false);
  }

  function cycle(id: string) {
    const current = items.find((item) => item.id === id);
    if (!current) return;
    updateConsultationStatus(id, cycleStatus(current.status));
  }

  if (!mounted) {
    return (
      <div className="min-h-dvh bg-slate-50">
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

  const rows = sortByNewest(items);
  const bookingRows = rows.filter(isBookingRecord);

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 md:flex">
      {menuOpen ? (
        <button type="button" className="fixed inset-0 z-30 bg-slate-900/30 md:hidden" aria-label="메뉴 닫기" onClick={() => setMenuOpen(false)} />
      ) : null}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white transition md:static md:translate-x-0 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="border-b border-slate-100 px-5 py-5">
          <p className="text-xs font-medium text-emerald-700">B2B 상담 운영</p>
          <p className="mt-1 text-lg font-semibold">온다름 동물병원</p>
          <p className="text-xs text-slate-500">AI 상담 실장 관리</p>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-3">
          {MENUS.map((menu) => {
            const active = view === menu.id;
            return (
              <button
                key={menu.id}
                type="button"
                onClick={() => selectView(menu.id)}
                className={`rounded-xl px-3 py-2.5 text-left text-sm font-medium ${active ? "bg-emerald-50 text-emerald-800" : "text-slate-600 hover:bg-slate-50"}`}
                aria-current={active ? "page" : undefined}
              >
                {menu.label}
              </button>
            );
          })}
        </nav>
        <div className="space-y-2 border-t border-slate-100 p-4">
          <Link href="/" className="block text-sm font-medium text-emerald-700 hover:underline">
            고객 상담 화면
          </Link>
          <button
            type="button"
            onClick={() => {
              writeAdminAuthed(false);
              setMenuOpen(false);
            }}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            로그아웃
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
          <button
            type="button"
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm md:hidden"
            aria-label="메뉴 열기"
            onClick={() => setMenuOpen(true)}
          >
            메뉴
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold">{TITLES[view]}</h1>
            <p className="truncate text-xs text-slate-500">온다름 동물병원 · 원장 관리</p>
          </div>
          <button
            type="button"
            onClick={() => downloadCsv(`온다름동물병원_상담내역_${fileStamp()}.csv`, consultationsToCsv(rows))}
            className="rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            엑셀(CSV) 다운로드
          </button>
        </header>
        <main className="space-y-4 p-4 md:p-6">
          {view === "dashboard" ? (
            <>
              <SummaryCards items={rows} />
              <ConsultationTable items={rows} onCycle={cycle} emptyText="표시할 상담이 없습니다." />
            </>
          ) : null}
          {view === "bookings" ? (
            <>
              <p className="text-sm text-slate-500">희망 예약일이 있거나 대기·예약완료 상태인 상담만 모았습니다.</p>
              <ConsultationTable items={bookingRows} onCycle={cycle} emptyText="예약으로 분류된 상담이 없습니다." />
            </>
          ) : null}
          {view === "history" ? <ConsultationHistory items={rows} onCycle={cycle} /> : null}
          {view === "settings" ? <HospitalForm /> : null}
        </main>
      </div>
    </div>
  );
}
