"use client";

import Link from "next/link";
import { useState } from "react";
import { ConsultationWorkspace } from "@/components/admin/consultation-workspace";
import { HospitalForm } from "@/components/admin/hospital-form";
import { PasswordGate } from "@/components/admin/password-gate";
import { useAdminAuthed, useClientReady, useConsultations } from "@/components/use-store";
import { consultationsToCsv, downloadCsv } from "@/lib/csv";
import { fileStamp, sortByNewest, summarizeConsultations } from "@/lib/format";
import { writeAdminAuthed } from "@/lib/storage";

export function AdminShell() {
  const mounted = useClientReady();
  const authed = useAdminAuthed();
  const items = useConsultations();
  const [settingsOpen, setSettingsOpen] = useState(false);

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

  const rows = sortByNewest(items);
  const stats = summarizeConsultations(rows);

  return (
    <div className="min-h-dvh bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-3 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0F172A] text-sm font-bold text-white">
              온
            </span>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold">온다름 AI 실장</p>
              <p className="truncate text-xs text-slate-500">클리닉 운영 콘솔</p>
            </div>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Link href="/" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
              고객 상담
            </Link>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              병원 정보
            </button>
            <button
              type="button"
              onClick={() => writeAdminAuthed(false)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              로그아웃
            </button>
            <button
              type="button"
              onClick={() => downloadCsv(`온다름동물병원_상담내역_${fileStamp()}.csv`, consultationsToCsv(rows))}
              className="rounded-xl bg-[#0D9488] px-3 py-2 text-sm font-semibold text-white hover:bg-[#0F766E]"
            >
              엑셀(CSV) 다운로드
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-4 lg:px-6 lg:py-6">
        <section className="grid grid-cols-2 overflow-hidden rounded-2xl bg-white shadow-[0_8px_30px_rgba(15,23,42,0.06)] lg:grid-cols-4">
          <StatusCell label="전체 상담" value={String(stats.total)} />
          <StatusCell label="예약 대기" value={String(stats.waiting)} />
          <StatusCell label="예약 확정" value={String(stats.confirmed)} />
          <StatusCell label="오늘의 AI 응답률" value="100%" accent />
        </section>
        <ConsultationWorkspace items={rows} />
      </main>

      {settingsOpen ? (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-[#0F172A]/40 p-4">
          <div className="my-8 w-full max-w-2xl">
            <div className="mb-3 flex justify-end">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-xl bg-white px-3 py-2 text-sm font-medium text-[#0F172A] shadow"
              >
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
