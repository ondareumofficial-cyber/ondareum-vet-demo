"use client";

import { cycleStatus, formatDateTime, formatParty } from "@/lib/format";
import type { Consultation, ConsultationStatus } from "@/lib/types";

const STATUS_STYLE: Record<ConsultationStatus, string> = {
  예약완료: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  상담중: "bg-sky-50 text-sky-800 ring-sky-200",
  대기: "bg-amber-50 text-amber-900 ring-amber-200",
};

export function ConsultationTable({
  items,
  onCycle,
  emptyText,
}: {
  items: Consultation[];
  onCycle: (id: string) => void;
  emptyText: string;
}) {
  if (items.length === 0) {
    return <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">{emptyText}</p>;
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="min-w-[760px] w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">접수 시간</th>
              <th className="px-4 py-3 font-medium">보호자/반려동물명</th>
              <th className="px-4 py-3 font-medium">문의 내용 요약</th>
              <th className="px-4 py-3 font-medium">희망 예약일</th>
              <th className="px-4 py-3 font-medium">상태</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t border-slate-100 align-top">
                <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDateTime(item.createdAt)}</td>
                <td className="px-4 py-3 font-medium text-slate-900 [overflow-wrap:anywhere]">{formatParty(item)}</td>
                <td className="max-w-xs px-4 py-3 text-slate-700 [overflow-wrap:anywhere]" title={item.inquirySummary}>
                  {item.inquirySummary}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-700">{item.preferredDate}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onCycle(item.id)}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${STATUS_STYLE[item.status]}`}
                    aria-label={`상태 변경, 현재 ${item.status}. 다음 상태는 ${cycleStatus(item.status)}`}
                  >
                    {item.status}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">상태 배지를 누르면 대기, 상담중, 예약완료 순서로 바뀌고 바로 저장됩니다.</p>
    </div>
  );
}
