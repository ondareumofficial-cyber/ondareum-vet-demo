"use client";

import { useState } from "react";
import { LIMITS } from "@/lib/constants";
import { formatDateTime, formatParty } from "@/lib/format";
import { classifyInquiry, tagClass } from "@/lib/inquiry";
import { cycleSheetStatus, phoneCallHref, visitBadgeLabel, type AdminRecord } from "@/lib/sheet";

function statusClass(status: string): string {
  if (status === "예약확정" || status === "예약완료") return "bg-[#0D9488] text-white";
  if (status === "방문완료") return "bg-slate-700 text-white";
  if (status === "상담중") return "bg-[#0F172A] text-white";
  if (status === "대기" || status === "신규문의") return "bg-amber-100 text-amber-900";
  return "bg-slate-200 text-slate-700";
}

export function ConsultationWorkspace({
  items,
  onStatus,
  onMemo,
  lang = "ko",
}: {
  items: AdminRecord[];
  onStatus: (id: string, status: string) => void;
  onMemo: (id: string, memo: string) => void;
  lang?: "ko" | "en";
}) {
  const en = lang === "en";
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = items.find((item) => item.id === selectedId) ?? items[0] ?? null;

  function cycle(id: string) {
    const current = items.find((item) => item.id === id);
    if (!current) return;
    setSelectedId(id);
    onStatus(id, cycleSheetStatus(current.status));
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,13fr)_minmax(0,7fr)]">
      <section className="rounded-2xl bg-white shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
        <div className="flex items-baseline justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-[#0F172A]">{en ? "Live bookings" : "실시간 상담·예약 리스트"}</h2>
          <p className="text-xs text-slate-500">{en ? `${items.length} rows` : `${items.length}건`}</p>
        </div>
        {items.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-slate-500">{en ? "No bookings loaded from the sheet." : "시트에서 불러온 매장 접수가 없습니다."}</p>
        ) : (
          <ul className="max-h-[70vh] divide-y divide-slate-100 overflow-y-auto lg:max-h-[calc(100dvh-16rem)]">
            {items.map((item) => {
              const active = selected?.id === item.id;
              const tag = classifyInquiry(`${item.inquirySummary} ${item.memo}`, item.preferredDate);
              return (
                <li key={item.id}>
                  <div
                    className={`flex w-full gap-3 px-4 py-3 text-left transition ${active ? "bg-[#F0FDFA] shadow-[inset_3px_0_0_#0D9488]" : "hover:bg-slate-50"}`}
                  >
                    <button type="button" onClick={() => setSelectedId(item.id)} className="min-w-0 flex-1 text-left">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[#0F172A]">
                          {formatParty(item)}
                          <VisitBadge count={item.visitCount} />
                        </span>
                        <span className="shrink-0 text-[11px] text-slate-400">{formatDateTime(item.createdAt)}</span>
                      </span>
                      <span className="mt-1 flex items-center gap-2">
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${tagClass(tag)}`}>{tag}</span>
                        <span className="truncate text-sm text-slate-600">{item.inquirySummary}</span>
                      </span>
                      <span className="mt-1 block text-xs text-slate-400">{en ? "Requested" : "희망일"} {item.preferredDate}</span>
                    </button>
                    <CallButton phone={item.phone} summary={item.inquirySummary} lang={lang} />
                    <button
                      type="button"
                      onClick={() => cycle(item.id)}
                      className={`mt-0.5 h-fit shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(item.status)}`}
                      aria-label={`상태 변경, 현재 ${item.status}. 다음 상태는 ${cycleSheetStatus(item.status)}`}
                    >
                      {en ? ({ 대기: "Waiting", 상담중: "In progress", 예약확정: "Confirmed", 예약완료: "Confirmed", 방문완료: "Visited" }[item.status] ?? item.status) : item.status}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <DetailPanel
        item={selected}
        lang={lang}
        onMemo={onMemo}
        onCycle={() => {
          if (selected) cycle(selected.id);
        }}
      />
    </div>
  );
}

function DetailPanel({
  item,
  onCycle,
  onMemo,
  lang = "ko",
}: {
  item: AdminRecord | null;
  onCycle: () => void;
  onMemo: (id: string, memo: string) => void;
  lang?: "ko" | "en";
}) {
  const en = lang === "en";
  const [draft, setDraft] = useState("");
  const [draftFor, setDraftFor] = useState<string | null>(null);

  if (item && draftFor !== item.id) {
    setDraftFor(item.id);
    setDraft(item.memo);
  }

  if (!item) {
    return (
      <aside className="rounded-2xl bg-white px-5 py-12 text-center text-sm text-slate-500 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
        {lang === "en" ? "Select a booking to see the conversation and memo." : "상담을 선택하면 대화와 메모가 여기에 표시됩니다."}
      </aside>
    );
  }

  return (
    <aside className="rounded-2xl bg-white shadow-[0_8px_30px_rgba(15,23,42,0.06)] lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7.5rem)] lg:overflow-y-auto">
      <div className="border-b border-slate-100 px-5 py-4">
        <p className="text-xs font-medium text-[#0D9488]">{en ? "Selected booking" : "선택한 상담"}</p>
        <div className="mt-1 flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#0F172A] [overflow-wrap:anywhere]">
            {formatParty(item)}
            <VisitBadge count={item.visitCount} />
          </h2>
          <button
            type="button"
            onClick={onCycle}
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(item.status)}`}
            aria-label={`상태 변경, 현재 ${item.status}. 다음 상태는 ${cycleSheetStatus(item.status)}`}
          >
            {en ? ({ 대기: "Waiting", 상담중: "In progress", 예약확정: "Confirmed", 예약완료: "Confirmed", 방문완료: "Visited" }[item.status] ?? item.status) : item.status}
          </button>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500">
          <div>
            <dt>{en ? "Received" : "접수 시간"}</dt>
            <dd className="mt-0.5 font-medium text-[#0F172A]">{formatDateTime(item.createdAt)}</dd>
          </div>
          <div>
            <dt>{en ? "Requested time" : "희망 예약일"}</dt>
            <dd className="mt-0.5 font-medium text-[#0F172A]">{item.preferredDate}</dd>
          </div>
          <div>
            <dt>{en ? "Phone" : "연락처"}</dt>
            <dd className="mt-0.5 font-medium text-[#0F172A]">{item.phone}</dd>
          </div>
        </dl>
        <CallButton phone={item.phone} summary={item.inquirySummary} prominent lang={lang} />
      </div>

      <div className="space-y-4 px-5 py-4">
        <section>
          <h3 className="text-xs font-semibold tracking-wide text-slate-400">{en ? "Summary" : "문의 요약"}</h3>
          <p className="mt-1 text-sm leading-6 text-[#0F172A] [overflow-wrap:anywhere]">{item.inquirySummary}</p>
        </section>

        <section>
          <h3 className="text-xs font-semibold tracking-wide text-slate-400">{en ? "Chat" : "AI 상담 내용"}</h3>
          {item.messages.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">{en ? "No saved conversation." : "저장된 대화가 없습니다."}</p>
          ) : (
            <div className="mt-2 space-y-2">
              {item.messages.map((message) => (
                <div key={message.id} className={message.role === "user" ? "flex justify-end" : "flex justify-start"}>
                  <div
                    className={
                      message.role === "user"
                        ? "max-w-[92%] whitespace-pre-wrap rounded-2xl bg-[#0F172A] px-3 py-2 text-sm leading-6 text-white [overflow-wrap:anywhere]"
                        : "max-w-[92%] whitespace-pre-wrap rounded-2xl bg-[#F0FDFA] px-3 py-2 text-sm leading-6 text-[#0F172A] [overflow-wrap:anywhere]"
                    }
                  >
                    <p className="mb-1 text-[11px] font-medium opacity-70">{message.role === "user" ? (en ? "Customer" : "보호자") : en ? "Assistant" : "AI 실장"}</p>
                    {message.content}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <label htmlFor="consultation-memo" className="text-xs font-semibold tracking-wide text-slate-400">
            {en ? "Memo" : "빠른 메모"}
          </label>
          <textarea
            id="consultation-memo"
            value={draft}
            maxLength={LIMITS.memo}
            rows={4}
            onChange={(event) => setDraft(event.target.value.slice(0, LIMITS.memo))}
            placeholder={en ? "Internal note" : "원내 확인 사항을 적어 두세요"}
            className="mt-2 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm leading-6 text-[#0F172A] outline-none ring-[#0D9488] focus:bg-white focus:ring-2"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-[11px] text-slate-400">
              {draft.length}/{LIMITS.memo}
            </p>
            <button
              type="button"
              disabled={draft === item.memo}
              onClick={() => onMemo(item.id, draft)}
              className="min-h-11 rounded-xl bg-[#0F172A] px-4 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {en ? "Save memo" : "메모 저장"}
            </button>
          </div>
        </section>
      </div>
    </aside>
  );
}

function VisitBadge({ count }: { count: number | null }) {
  const label = visitBadgeLabel(count);
  if (!label) return null;
  const regular = count != null && count >= 2;
  return (
    <span className={`ml-2 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${regular ? "bg-[#F6C445] text-[#6B4A00] ring-1 ring-[#E0AE2A]" : "bg-slate-100 text-slate-600"}`}>
      {label}
    </span>
  );
}

function CallButton({ phone, summary, prominent = false, lang = "ko" }: { phone: string; summary: string; prominent?: boolean; lang?: "ko" | "en" }) {
  const href = phoneCallHref(phone, summary);
  if (!href) return null;
  return (
    <a
      href={href}
      className={
        prominent
          ? "mt-3 inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#0D9488] px-4 text-sm font-semibold text-white"
          : "inline-flex min-h-11 shrink-0 items-center justify-center self-center rounded-xl bg-[#0D9488] px-3 text-xs font-semibold text-white"
      }
    >
      {lang === "en" ? "Call" : "전화 걸기"}
    </a>
  );
}
