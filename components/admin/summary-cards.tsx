"use client";

import { summarizeConsultations } from "@/lib/format";
import type { Consultation } from "@/lib/types";

const CARDS = [
  { key: "today", label: "오늘 AI 상담", caption: "오늘 접수된 상담", tone: "border-emerald-200 bg-emerald-50 text-emerald-900" },
  { key: "waiting", label: "예약 대기", caption: "상태가 대기인 상담", tone: "border-amber-200 bg-amber-50 text-amber-950" },
  { key: "confirmed", label: "예약 확정", caption: "상태가 예약완료인 상담", tone: "border-sky-200 bg-sky-50 text-sky-950" },
] as const;

export function SummaryCards({ items }: { items: Consultation[] }) {
  const stats = summarizeConsultations(items);
  return (
    <section className="grid gap-3 sm:grid-cols-3">
      {CARDS.map((card) => (
        <article key={card.key} className={`rounded-2xl border px-4 py-4 ${card.tone}`}>
          <p className="text-sm font-medium">{card.label}</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums">{stats[card.key]}</p>
          <p className="mt-1 text-xs opacity-80">{card.caption}</p>
        </article>
      ))}
    </section>
  );
}
