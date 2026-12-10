import { dateKey, detectDateRange, seoulInstant, seoulParts } from "./slots";

export interface QuickEntry {
  name: string;
  phone: string;
  summary: string;
  hopeDate: string;
  memo: string;
}

const WEEKDAY: Record<string, number> = { 일: 0, 월: 1, 화: 2, 수: 3, 목: 4, 금: 5, 토: 6 };

function shiftKey(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const parts = seoulParts(seoulInstant(year, month, day + days, 12, 0));
  return dateKey(parts.year, parts.month, parts.day);
}

function weekdayOf(key: string): number {
  const [year, month, day] = key.split("-").map(Number);
  return seoulParts(seoulInstant(year, month, day, 12, 0)).weekday;
}

function clockOf(text: string): { hour: string; minute: string } | null {
  const match = text.match(/(오전|오후|저녁|아침)?\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/);
  if (!match) return null;
  let hour = Number(match[2]);
  const minute = match[3] ? Number(match[3]) : 0;
  const meridiem = match[1] ?? "";
  if ((meridiem === "오후" || meridiem === "저녁") && hour < 12) hour += 12;
  if ((meridiem === "오전" || meridiem === "아침") && hour === 12) hour = 0;
  if (!meridiem && hour > 0 && hour < 8) hour += 12;
  if (hour > 23 || minute > 59) return null;
  return { hour: String(hour).padStart(2, "0"), minute: String(minute).padStart(2, "0") };
}

function dayKey(text: string, now: Date): string | null {
  const iso = text.match(/(20\d{2})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const ranged = detectDateRange(text, now);
  if (ranged) return ranged.startKey;
  const seoul = seoulParts(now);
  const today = dateKey(seoul.year, seoul.month, seoul.day);
  const week = text.match(/이번\s*주\s*([일월화수목금토])/);
  if (week) {
    const target = WEEKDAY[week[1]];
    for (let offset = 0; offset < 7; offset += 1) {
      const key = shiftKey(today, offset);
      if (weekdayOf(key) === target) return key;
    }
  }
  if (/모레/.test(text)) return shiftKey(today, 2);
  if (/내일/.test(text)) return shiftKey(today, 1);
  if (/오늘/.test(text)) return today;
  return null;
}

export function parseQuickEntry(text: string, now: Date): QuickEntry {
  const phoneMatch = text.match(/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/);
  const phone = phoneMatch?.[0] ?? "전화/방문접수";
  const nameMatch = text.match(/([가-힣A-Za-z]{2,20})\s*(?:보호자님|보호자|님)/);
  const name = nameMatch?.[1] ?? "미입력";
  const memoMatch = text.match(/메모(?:에)?\s*[:：]?\s*(.+?)(?:을\s*)?(?:적어\s*주|적어줘|써\s*주|써줘|남겨\s*주|남겨줘|해\s*주|해주세요)?\s*$/);
  const memo = (memoMatch?.[1] ?? "").replace(/[.。\s]+$/g, "").trim().slice(0, 300);
  const key = dayKey(text, now);
  const clock = clockOf(text);
  const hopeDate = key ? `${key}${clock ? ` ${clock.hour}:${clock.minute}` : ""}` : "상담 후 확정";
  const summary = text
    .replace(phoneMatch?.[0] ?? "\u0000", "")
    .replace(/메모(?:에)?[\s\S]*$/, "")
    .replace(/[가-힣A-Za-z]{2,20}\s*(?:보호자님|보호자|님)/, "")
    .replace(/20\d{2}-\d{2}-\d{2}/g, "")
    .replace(/\d{1,2}\s*월\s*\d{1,2}\s*일/g, "")
    .replace(/이번\s*주\s*[일월화수목금토](?:요일)?/g, "")
    .replace(/오늘|내일|모레|오전|오후|저녁|아침/g, "")
    .replace(/\d{1,2}\s*시(?:\s*\d{1,2}\s*분)?/g, "")
    .replace(/예약\s*(?:추가|넣어|잡아)?(?:하고|해\s*줘|해주세요|해줘)?/g, "")
    .replace(/추가하고|적어\s*줘|해주세요/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return { name, phone, summary: summary || "예약 문의", hopeDate, memo };
}
