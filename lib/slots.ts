export const RECOMMENDATION_CLOSING =
  "추천해 드린 시간 외에 환자(보호자)님께서 개인적으로 원하시는 다른 날짜나 시간대가 있으시면 편하게 다시 말씀해 주세요!";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

/** 관공서 공휴일과 대체공휴일. 임시공휴일은 포함하지 않습니다. */
export const CLOSED_DAYS = new Set([
  "2026-01-01",
  "2026-02-16",
  "2026-02-17",
  "2026-02-18",
  "2026-03-01",
  "2026-03-02",
  "2026-05-01",
  "2026-05-05",
  "2026-05-24",
  "2026-05-25",
  "2026-06-03",
  "2026-06-06",
  "2026-07-17",
  "2026-08-15",
  "2026-08-17",
  "2026-09-24",
  "2026-09-25",
  "2026-09-26",
  "2026-10-03",
  "2026-10-05",
  "2026-10-09",
  "2026-12-25",
  "2027-01-01",
  "2027-02-06",
  "2027-02-07",
  "2027-02-08",
  "2027-02-09",
  "2027-03-01",
  "2027-05-01",
  "2027-05-03",
  "2027-05-05",
  "2027-05-13",
  "2027-06-06",
  "2027-07-17",
  "2027-07-19",
  "2027-08-15",
  "2027-08-16",
  "2027-09-14",
  "2027-09-15",
  "2027-09-16",
  "2027-10-03",
  "2027-10-04",
  "2027-10-09",
  "2027-10-11",
  "2027-12-25",
  "2027-12-27",
]);

export interface SeoulDateTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number;
}

export function seoulParts(date: Date): SeoulDateTime {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(date);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    year: Number(pick("year")),
    month: Number(pick("month")),
    day: Number(pick("day")),
    hour: Number(pick("hour")),
    minute: Number(pick("minute")),
    weekday: weekdayMap[pick("weekday")] ?? 0,
  };
}

export function dateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function seoulInstant(year: number, month: number, day: number, hour: number, minute: number): Date {
  return new Date(Date.UTC(year, month - 1, day, hour - 9, minute, 0));
}

function weekdayOf(year: number, month: number, day: number): number {
  return seoulParts(seoulInstant(year, month, day, 12, 0)).weekday;
}

export interface SlotHours {
  openHour: number;
  openMinute: number;
  weekdayEnd: number;
  saturdayEnd: number;
  sundayEnd: number;
  saturdayOpenHour?: number;
  saturdayOpenMinute?: number;
  sundayOpenHour?: number;
  sundayOpenMinute?: number;
  mondayEnd?: number;
  closedWeekdays?: number[];
  lunch: boolean;
  lunchStartHour?: number;
  holidays: boolean;
}

export const VET_SLOT_HOURS: SlotHours = {
  openHour: 9,
  openMinute: 30,
  weekdayEnd: 19,
  saturdayEnd: 16,
  sundayEnd: 0,
  lunch: true,
  holidays: true,
};

function isClosedDay(year: number, month: number, day: number, hours: SlotHours = VET_SLOT_HOURS): boolean {
  const weekday = weekdayOf(year, month, day);
  if (hours.closedWeekdays?.includes(weekday)) return true;
  if (weekday === 0 && hours.sundayEnd <= 0) return true;
  if (weekday === 1 && hours.mondayEnd === 0) return true;
  if (weekday === 6 && hours.saturdayEnd <= 0) return true;
  if (hours.holidays && CLOSED_DAYS.has(dateKey(year, month, day))) return true;
  return false;
}

function slotTimes(weekday: number, hours: SlotHours = VET_SLOT_HOURS): Array<[number, number]> {
  const endHour = weekday === 0 ? hours.sundayEnd : weekday === 1 && hours.mondayEnd != null ? hours.mondayEnd : weekday === 6 ? hours.saturdayEnd : hours.weekdayEnd;
  if (endHour <= 0) return [];
  const openHour = weekday === 0 && hours.sundayOpenHour != null ? hours.sundayOpenHour : weekday === 6 && hours.saturdayOpenHour != null ? hours.saturdayOpenHour : hours.openHour;
  const openMinute = weekday === 0 && hours.sundayOpenMinute != null ? hours.sundayOpenMinute : weekday === 6 && hours.saturdayOpenMinute != null ? hours.saturdayOpenMinute : hours.openMinute;
  const lunchStart = hours.lunchStartHour ?? 13;
  const slots: Array<[number, number]> = [];
  let hour = openHour;
  let minute = openMinute;
  while (hour < endHour || (hour === endHour && minute === 0)) {
    const nextMinute = minute + 30;
    const nextHour = hour + Math.floor(nextMinute / 60);
    const normalizedMinute = nextMinute % 60;
    if (nextHour > endHour || (nextHour === endHour && normalizedMinute > 0)) break;
    const duringLunch = hours.lunch && ((hour === lunchStart && minute === 0) || (hour === lunchStart && minute === 30));
    if (!duringLunch) slots.push([hour, minute]);
    hour = nextHour;
    minute = normalizedMinute;
  }
  return slots;
}

const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function formatSlot(year: number, month: number, day: number, hour: number, minute: number, lang: "ko" | "en" = "ko"): string {
  const key = dateKey(year, month, day);
  const weekday = (lang === "en" ? WEEKDAYS_EN : WEEKDAYS)[weekdayOf(year, month, day)];
  return `${key} (${weekday}) ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export interface DateRange {
  startKey: string;
  endKey: string;
}

function resolveMonthDay(year: number, month: number, day: number, now: SeoulDateTime): { year: number; month: number; day: number } {
  let resolvedYear = year;
  if (!resolvedYear) {
    resolvedYear = now.year;
    const today = dateKey(now.year, now.month, now.day);
    if (dateKey(resolvedYear, month, day) < today) resolvedYear += 1;
  }
  return { year: resolvedYear, month, day };
}

export function detectDateRange(text: string, now: Date): DateRange | null {
  const seoul = seoulParts(now);
  const normalized = text.replace(/부터/g, "~").replace(/[～∼]/g, "~");
  const range = normalized.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*~\s*(?:(\d{1,2})\s*월\s*)?(\d{1,2})\s*일/);
  if (range) {
    const start = resolveMonthDay(0, Number(range[1]), Number(range[2]), seoul);
    const endMonth = range[3] ? Number(range[3]) : start.month;
    let end = resolveMonthDay(start.year, endMonth, Number(range[4]), seoul);
    if (dateKey(end.year, end.month, end.day) < dateKey(start.year, start.month, start.day)) {
      end = { ...end, year: end.year + 1 };
    }
    return { startKey: dateKey(start.year, start.month, start.day), endKey: dateKey(end.year, end.month, end.day) };
  }
  const one = normalized.match(/(\d{4})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{1,2})|(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  if (!one) return null;
  const year = one[1] ? Number(one[1]) : 0;
  const month = Number(one[2] || one[4]);
  const day = Number(one[3] || one[5]);
  const resolved = resolveMonthDay(year, month, day, seoul);
  const key = dateKey(resolved.year, resolved.month, resolved.day);
  return { startKey: key, endKey: key };
}

export function wantsSchedule(text: string): boolean {
  return detectDateRange(text, new Date()) !== null || /예약|내원|가고\s*싶|시간\s*(?:추천|가능|비어)|book|appointment|available|open time/i.test(text);
}

function addDaysKey(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const date = seoulInstant(year, month, day + days, 12, 0);
  const parts = seoulParts(date);
  return dateKey(parts.year, parts.month, parts.day);
}

export function listCandidateSlots(range: DateRange, now: Date, hours: SlotHours = VET_SLOT_HOURS, lang: "ko" | "en" = "ko"): string[] {
  const slots: string[] = [];
  let cursor = range.startKey;
  let guard = 0;
  while (cursor <= range.endKey && guard < 40) {
    const [year, month, day] = cursor.split("-").map(Number);
    if (!isClosedDay(year, month, day, hours)) {
      for (const [hour, minute] of slotTimes(weekdayOf(year, month, day), hours)) {
        const instant = seoulInstant(year, month, day, hour, minute);
        if (instant.getTime() > now.getTime()) slots.push(formatSlot(year, month, day, hour, minute, lang));
      }
    }
    cursor = addDaysKey(cursor, 1);
    guard += 1;
  }
  return slots;
}

export function blockedByBookings(slots: string[], hopeDates: string[]): Set<string> {
  const blocked = new Set<string>();
  for (const raw of hopeDates) {
    const text = raw.trim();
    if (!text || text === "미입력" || text === "-" || text === "상담 후 확정") continue;
    const day = text.match(/(20\d{2})-(\d{2})-(\d{2})/);
    const clock = text.match(/(\d{1,2}):(\d{2})/);
    const morning = /오전|아침/.test(text) && !clock;
    const afternoon = /오후|저녁/.test(text) && !clock;
    for (const slot of slots) {
      if (day && !slot.startsWith(`${day[1]}-${day[2]}-${day[3]}`)) continue;
      if (!day) continue;
      if (clock) {
        const label = `${String(Number(clock[1])).padStart(2, "0")}:${clock[2]}`;
        if (slot.endsWith(label)) blocked.add(slot);
        continue;
      }
      const hour = Number(slot.slice(-5, -3));
      if (morning && hour < 13) blocked.add(slot);
      else if (afternoon && hour >= 14) blocked.add(slot);
      else if (!morning && !afternoon) blocked.add(slot);
    }
  }
  return blocked;
}

export function listFreeSlots(range: DateRange, now: Date, hopeDates: string[], hours: SlotHours = VET_SLOT_HOURS, lang: "ko" | "en" = "ko"): string[] {
  const candidates = listCandidateSlots(range, now, hours, lang);
  const blocked = blockedByBookings(candidates, hopeDates);
  return candidates.filter((slot) => !blocked.has(slot));
}

export function pickRelaxedSlots(slots: string[], count = 3): string[] {
  if (slots.length <= count) return [...slots];
  const byDay = new Map<string, string[]>();
  for (const slot of slots) {
    const day = slot.slice(0, 10);
    const list = byDay.get(day) ?? [];
    list.push(slot);
    byDay.set(day, list);
  }
  const days = [...byDay.keys()];
  const indexes = [0, Math.floor((days.length - 1) / 2), days.length - 1];
  const picked: string[] = [];
  for (const index of [...new Set(indexes)]) {
    const list = byDay.get(days[index]) ?? [];
    const preferred = list.find((slot) => /10:00|10:30|11:00/.test(slot)) ?? list[0];
    if (preferred) picked.push(preferred);
    if (picked.length >= count) break;
  }
  for (const slot of slots) {
    if (picked.length >= count) break;
    if (!picked.includes(slot)) picked.push(slot);
  }
  return picked.slice(0, count);
}

export function formatSlotReply(slots: string[], closing = RECOMMENDATION_CLOSING, lang: "ko" | "en" = "ko"): string {
  const picked = pickRelaxedSlots(slots);
  if (picked.length === 0) {
    return lang === "en"
      ? `There are no open appointment times in that window. ${closing}`
      : `말씀하신 기간에는 예약 가능한 시간이 없습니다. ${closing}`;
  }
  const lines = picked.map((slot, index) => `${index + 1}. ${slot}`);
  if (lang === "en") return `Here are a few openings that still have room:\n${lines.join("\n")}\n\n${closing}`;
  return `예약이 비교적 여유로운 시간으로 아래를 추천드립니다.\n${lines.join("\n")}\n\n${closing}`;
}

export function matchChosenSlot(text: string, freeSlots: string[]): { accepted: string | null; explicit: boolean } {
  const range = /[~～∼]|부터|사이|중\s/.test(text);
  const clock = text.match(/(\d{1,2})\s*(?::|시)\s*(\d{2})?/);
  const day = text.match(/(20\d{2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{1,2})|(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  if (!clock || !day || range) return { accepted: null, explicit: false };
  const month = Number(day[2] || day[4]);
  const date = Number(day[3] || day[5]);
  const hour = Number(clock[1]);
  const minute = clock[2] ? Number(clock[2]) : 0;
  const label = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  const matches = freeSlots.filter((slot) => slot.includes(`-${String(month).padStart(2, "0")}-${String(date).padStart(2, "0")}`) && slot.endsWith(label));
  return { accepted: matches[0] ?? null, explicit: true };
}

export function countsAsBooked(status: string): boolean {
  const normalized = status === "예약완료" ? "예약확정" : status;
  return normalized === "대기" || normalized === "예약확정";
}

export function bookedHopeDatesOnly(rows: Array<{ status?: string; hopeDate?: string; name?: string; phone?: string; summary?: string; memo?: string; id?: string }>): string[] {
  return rows.filter((row) => countsAsBooked(row.status ?? "")).map((row) => (row.hopeDate ?? "").trim()).filter((value) => value.length > 0);
}
