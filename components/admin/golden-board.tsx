"use client";

import { useEffect, useState } from "react";
import { resolveBizPreset } from "@/lib/biz-presets";
import { goldenRevisitTargets, goldenSmsDraft, REVISIT_CYCLE_DAYS } from "@/lib/golden";
import { smsHref } from "@/lib/reminders";
import type { AdminRecord } from "@/lib/sheet";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return (
    <button
      type="button"
      onClick={() => {
        const done = () => setCopied(true);
        if (navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(text).then(done).catch(() => undefined);
          return;
        }
        done();
      }}
      className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A]"
    >
      {copied ? "Copied" : "Copy revisit text"}
    </button>
  );
}

export function GoldenBoard({ items, biz, lang = "ko" }: { items: AdminRecord[]; biz: string; lang?: "ko" | "en" }) {
  const preset = resolveBizPreset(biz);
  const en = lang === "en";
  const targets = goldenRevisitTargets(
    items.map((item) => ({ id: item.id, name: item.guardianName, phone: item.phone, hopeDate: item.preferredDate, status: item.status })),
    preset.key,
    new Date(),
  );
  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
      <h2 className="text-base font-semibold text-[#0F172A]">{en ? "Today's revisit list" : "오늘의 골든타임 재방문 대상"}</h2>
      <p className="mt-1 text-sm text-slate-500">
        {en
          ? `The revisit cycle is ${REVISIT_CYCLE_DAYS[preset.key]} days. This list shows completed visits that are due today or up to 30 days overdue. The server does not send texts. Copy the message or open the phone's SMS app.`
          : `${preset.name} 재방문 주기는 ${REVISIT_CYCLE_DAYS[preset.key]}일입니다. 오늘이 예정일이거나, 예정일이 지난 지 30일 안인 방문완료 고객만 보여 줍니다. 문자는 서버가 보내지 않고, 복사하거나 휴대폰 문자 앱에서 직접 보냅니다.`}
      </p>
      {targets.length === 0 ? <p className="mt-3 text-sm text-slate-500">{en ? "No revisit reminders are due today." : "오늘은 재방문 안내 대상이 없습니다."}</p> : null}
      <ul className="mt-3 space-y-3">
        {targets.map((item) => {
          const draft = en
            ? `Hello, this is ${preset.name}. ${item.name || "there"}, it is time to schedule your next visit. Reply with a day that works and we will help you book.`
            : goldenSmsDraft(item.name, preset.name);
          const href = smsHref(item.phone, draft);
          return (
            <li key={`${item.id}-${item.visitDay}`} className="rounded-2xl border border-slate-100 px-4 py-3">
              <p className="text-sm font-semibold text-[#0F172A]">{item.name}</p>
              <p className="mt-1 text-xs text-slate-500">
                {en ? `Last visit ${item.visitDay} · ${item.daysSinceVisit} days ago · ${item.phone || "No phone"}` : `최근 방문 ${item.visitDay} · ${item.daysSinceVisit}일 지남 · ${item.phone || "연락처 없음"}`}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <CopyButton text={draft} />
                {href ? (
                  <a href={href} className="rounded-full bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white">
                    {en ? "Open SMS app" : "문자 앱으로 보내기"}
                  </a>
                ) : (
                  <span className="text-xs font-medium text-slate-500">{en ? "No phone number, so the SMS app cannot open." : "연락처가 없어 문자 앱을 열 수 없습니다."}</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
