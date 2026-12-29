"use client";

import { useEffect, useState, type ReactNode } from "react";
import { smsDraft, smsHref, splitReminderRows } from "@/lib/reminders";
import { visitBadgeLabel, type AdminRecord } from "@/lib/sheet";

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
        const fallback = () => {
          const area = document.createElement("textarea");
          area.value = text;
          area.setAttribute("readonly", "true");
          area.style.position = "fixed";
          area.style.left = "-9999px";
          document.body.appendChild(area);
          area.select();
          const ok = document.execCommand("copy");
          area.remove();
          if (ok) done();
        };
        if (navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(text).then(done).catch(fallback);
          return;
        }
        fallback();
      }}
      className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A]"
    >
      {copied ? "복사됨" : "문구 복사"}
    </button>
  );
}

function ReminderCard({ item, kind }: { item: AdminRecord; kind: "noshow" | "revisit" }) {
  const [draft, setDraft] = useState(() => smsDraft(kind, { name: item.guardianName, hopeDate: item.preferredDate }));
  const href = smsHref(item.phone, draft);
  const badge = visitBadgeLabel(item.visitCount);
  return (
    <article className="rounded-2xl border border-slate-100 bg-[#F8FAFC] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold text-[#0F172A]">{item.guardianName}</h3>
        {badge ? <span className="rounded-full bg-[#F6C445] px-2 py-0.5 text-[11px] font-semibold text-[#6B4A00]">{badge}</span> : null}
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {item.preferredDate} · {item.phone}
      </p>
      <label className="mt-3 block text-xs font-medium text-slate-600" htmlFor={`sms-${item.id}`}>
        문자 초안
      </label>
      <textarea
        id={`sms-${item.id}`}
        value={draft}
        rows={4}
        maxLength={300}
        onChange={(event) => setDraft(event.target.value.slice(0, 300))}
        className="mt-1 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-[#0F172A] outline-none ring-[#0D9488] focus:ring-2"
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {href ? (
          <a href={href} className="rounded-full bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white">
            문자 바로 보내기
          </a>
        ) : (
          <button type="button" disabled className="cursor-not-allowed rounded-full border-2 border-[#0F172A] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A]">
            문자 바로 보내기
          </button>
        )}
        <CopyButton text={draft} />
        {href ? null : <span className="text-xs font-medium text-slate-500">연락처 없음</span>}
      </div>
    </article>
  );
}

export function ReminderBoard({ items, lang = "ko" }: { items: AdminRecord[]; lang?: "ko" | "en" }) {
  const en = lang === "en";
  const now = new Date();
  const groups = splitReminderRows(
    items.map((item) => ({
      id: item.id,
      name: item.guardianName,
      phone: item.phone,
      hopeDate: item.preferredDate,
      status: item.status,
      visitCount: item.visitCount,
      source: item,
    })),
    now,
  );

  return (
    <div className="space-y-4">
      <Section title={en ? "Appointments today or tomorrow" : "내일/임박 예약 노쇼 방지"} count={groups.imminent.length} empty={en ? "No confirmed appointments today or tomorrow." : "오늘이나 내일로 확정된 예약이 없습니다."}>
        {groups.imminent.map((row) => (
          <ReminderCard key={row.id} item={row.source} kind="noshow" />
        ))}
      </Section>
      <Section title={en ? "Completed visits to follow up" : "단골 재방문 케어 대상"} count={groups.revisit.length} empty={en ? "No completed visits to follow up." : "방문완료로 표시된 케어 대상이 없습니다."}>
        {groups.revisit.map((row) => (
          <ReminderCard key={row.id} item={row.source} kind="revisit" />
        ))}
      </Section>
    </div>
  );
}

function Section({ title, count, empty, children }: { title: string; count: number; empty: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
      <h2 className="text-base font-semibold text-[#0F172A]">
        [{title}] <span className="text-sm font-medium text-slate-500">{count}건</span>
      </h2>
      {count === 0 ? <p className="mt-3 text-sm text-slate-500">{empty}</p> : <div className="mt-4 grid gap-3 lg:grid-cols-2">{children}</div>}
    </section>
  );
}
