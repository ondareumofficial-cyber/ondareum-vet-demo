import { dateKey, seoulParts } from "./slots";

export const INQUIRY_TAGS = ["[긴급확인]", "[신규예약]", "[가격·진료문의]", "[일반안내]"] as const;
export type InquiryTag = (typeof INQUIRY_TAGS)[number];

export function classifyInquiry(text: string, hopeDate = ""): InquiryTag {
  const blob = `${text} ${hopeDate}`;
  if (/응급|긴급|호흡곤란|경련|출혈|혈변|중독|쓰러|의식/.test(blob)) return "[긴급확인]";
  if (/예약|접수|내원/.test(blob) || /20\d{2}-\d{2}-\d{2}/.test(hopeDate)) return "[신규예약]";
  if (/가격|비용|얼마|수가|백신|예방접종|중성화|검진|노령|스케일링|진료\s*문의|문의/.test(blob)) return "[가격·진료문의]";
  return "[일반안내]";
}

export function tagClass(tag: InquiryTag): string {
  if (tag === "[긴급확인]") return "bg-rose-100 text-rose-800";
  if (tag === "[신규예약]") return "bg-[#CCFBF1] text-[#0F766E]";
  if (tag === "[가격·진료문의]") return "bg-amber-100 text-amber-900";
  return "bg-slate-100 text-slate-600";
}

function seoulDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = seoulParts(date);
  return dateKey(parts.year, parts.month, parts.day);
}

export interface Briefing {
  todayCount: number;
  waiting: number;
  confirmed: number;
  urgent: number;
  tags: Record<InquiryTag, number>;
  summary: string;
}

export function buildBriefing(items: Array<{ createdAt: string; status: string; inquirySummary: string; memo?: string; preferredDate?: string }>, now: Date): Briefing {
  const today = dateKey(seoulParts(now).year, seoulParts(now).month, seoulParts(now).day);
  const todays = items.filter((item) => seoulDay(item.createdAt) === today);
  const scope = todays.length > 0 ? todays : items;
  const tags = Object.fromEntries(INQUIRY_TAGS.map((tag) => [tag, 0])) as Record<InquiryTag, number>;
  for (const item of scope) tags[classifyInquiry(`${item.inquirySummary} ${item.memo ?? ""}`, item.preferredDate ?? "")] += 1;
  const waiting = scope.filter((item) => item.status === "대기").length;
  const confirmed = scope.filter((item) => item.status === "예약확정" || item.status === "예약완료").length;
  const urgent = tags["[긴급확인]"];
  const label = todays.length > 0 ? "오늘" : "최근";
  const summary = urgent > 0
    ? `${label} 긴급 확인 ${urgent}건이 있습니다. 대기 ${waiting}건을 먼저 살펴 주세요.`
    : `${label} 접수 ${scope.length}건입니다. 대기 ${waiting}건, 예약확정 ${confirmed}건입니다.`;
  return { todayCount: todays.length, waiting, confirmed, urgent, tags, summary };
}
