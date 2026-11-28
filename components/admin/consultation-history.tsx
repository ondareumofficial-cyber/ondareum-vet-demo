"use client";

import { formatDateTime, formatParty } from "@/lib/format";
import type { Consultation, ConsultationStatus } from "@/lib/types";

const STATUS_STYLE: Record<ConsultationStatus, string> = {
  예약완료: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  상담중: "bg-sky-50 text-sky-800 ring-sky-200",
  대기: "bg-amber-50 text-amber-900 ring-amber-200",
};

export function ConsultationHistory({
  items,
  onCycle,
}: {
  items: Consultation[];
  onCycle: (id: string) => void;
}) {
  if (items.length === 0) {
    return <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">저장된 상담 내역이 없습니다.</p>;
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <details key={item.id} className="rounded-2xl border border-slate-200 bg-white">
          <summary className="cursor-pointer list-none px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-900">{formatParty(item)}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {formatDateTime(item.createdAt)} · 희망일 {item.preferredDate}
                </p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${STATUS_STYLE[item.status]}`}>{item.status}</span>
            </div>
            <p className="mt-2 text-sm text-slate-700 [overflow-wrap:anywhere]">{item.inquirySummary}</p>
          </summary>
          <div className="space-y-2 border-t border-slate-100 px-4 py-3">
            {item.messages.length === 0 ? <p className="text-sm text-slate-500">저장된 대화가 없습니다.</p> : null}
            {item.messages.map((message) => (
              <div key={message.id} className={message.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={
                    message.role === "user"
                      ? "max-w-[90%] whitespace-pre-wrap rounded-2xl bg-emerald-600 px-3 py-2 text-sm text-white [overflow-wrap:anywhere]"
                      : "max-w-[90%] whitespace-pre-wrap rounded-2xl bg-slate-50 px-3 py-2 text-sm text-slate-800 ring-1 ring-slate-200 [overflow-wrap:anywhere]"
                  }
                >
                  <p className="mb-1 text-[11px] font-medium opacity-70">{message.role === "user" ? "보호자" : "AI 실장"}</p>
                  {message.content}
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => onCycle(item.id)}
              className="mt-2 text-xs font-medium text-emerald-700 underline-offset-2 hover:underline"
            >
              상태를 {item.status}에서 변경
            </button>
          </div>
        </details>
      ))}
    </div>
  );
}
