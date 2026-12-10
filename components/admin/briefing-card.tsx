"use client";

import { buildBriefing, INQUIRY_TAGS, tagClass } from "@/lib/inquiry";
import type { AdminRecord } from "@/lib/sheet";

export function BriefingCard({ items }: { items: AdminRecord[] }) {
  const briefing = buildBriefing(items, new Date());
  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
      <p className="text-xs font-medium text-[#0D9488]">오늘의 AI 실장 브리핑</p>
      <p className="mt-2 text-base font-semibold text-[#0F172A]">{briefing.summary}</p>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">오늘 {briefing.todayCount}건</span>
        <span className="rounded-full bg-amber-100 px-2.5 py-1 font-medium text-amber-900">대기 {briefing.waiting}</span>
        <span className="rounded-full bg-[#CCFBF1] px-2.5 py-1 font-medium text-[#0F766E]">예약확정 {briefing.confirmed}</span>
        {INQUIRY_TAGS.map((tag) => (
          <span key={tag} className={`rounded-full px-2.5 py-1 font-medium ${tagClass(tag)}`}>
            {tag} {briefing.tags[tag]}
          </span>
        ))}
      </div>
    </section>
  );
}
