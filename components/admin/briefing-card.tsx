"use client";

import { buildBriefing, INQUIRY_TAGS, tagClass } from "@/lib/inquiry";
import type { AdminRecord } from "@/lib/sheet";

export function BriefingCard({ items, lang = "ko" }: { items: AdminRecord[]; lang?: "ko" | "en" }) {
  const briefing = buildBriefing(items, new Date());
  const en = lang === "en";
  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
      <p className="text-xs font-medium text-[#0D9488]">{en ? "Today's desk briefing" : "오늘의 AI 실장 브리핑"}</p>
      <p className="mt-2 text-base font-semibold text-[#0F172A]">{en ? `${briefing.todayCount} requests today. ${briefing.waiting} waiting, ${briefing.confirmed} confirmed.` : briefing.summary}</p>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">{en ? `Today ${briefing.todayCount}` : `오늘 ${briefing.todayCount}건`}</span>
        <span className="rounded-full bg-amber-100 px-2.5 py-1 font-medium text-amber-900">{en ? `Waiting ${briefing.waiting}` : `대기 ${briefing.waiting}`}</span>
        <span className="rounded-full bg-[#CCFBF1] px-2.5 py-1 font-medium text-[#0F766E]">{en ? `Confirmed ${briefing.confirmed}` : `예약확정 ${briefing.confirmed}`}</span>
        {INQUIRY_TAGS.map((tag) => (
          <span key={tag} className={`rounded-full px-2.5 py-1 font-medium ${tagClass(tag)}`}>
            {en ? ({ "[긴급확인]": "Urgent", "[신규예약]": "New booking", "[가격·진료문의]": "Price or visit", "[일반안내]": "General" }[tag] ?? tag) : tag} {briefing.tags[tag]}
          </span>
        ))}
      </div>
    </section>
  );
}
