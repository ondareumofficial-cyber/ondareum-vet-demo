import { dateKey, seoulInstant, seoulParts } from "./slots";

export interface ReminderSource {
  id: string;
  name: string;
  phone: string;
  hopeDate: string;
  status: string;
  visitCount?: number | null;
}

export function seoulDayKey(now: Date): string {
  const parts = seoulParts(now);
  return dateKey(parts.year, parts.month, parts.day);
}

export function shiftSeoulDay(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const parts = seoulParts(seoulInstant(year, month, day + days, 12, 0));
  return dateKey(parts.year, parts.month, parts.day);
}

export function parseHopeDay(value: string, now: Date): string | null {
  const iso = value.match(/(20\d{2})[-.](\d{1,2})[-.](\d{1,2})/);
  if (iso) return dateKey(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const korean = value.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  if (!korean) return null;
  const month = Number(korean[1]);
  const day = Number(korean[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return dateKey(seoulParts(now).year, month, day);
}

export function isImminentReservation(row: ReminderSource, now: Date): boolean {
  if (row.status !== "예약확정") return false;
  const day = parseHopeDay(row.hopeDate, now);
  if (!day) return false;
  const today = seoulDayKey(now);
  return day === today || day === shiftSeoulDay(today, 1);
}

export function isRevisitTarget(row: ReminderSource): boolean {
  return row.status === "방문완료";
}

export function splitReminderRows<T extends ReminderSource>(rows: T[], now: Date): { imminent: T[]; revisit: T[] } {
  return {
    imminent: rows.filter((row) => isImminentReservation(row, now)),
    revisit: rows.filter((row) => isRevisitTarget(row)),
  };
}

export function smsDraft(kind: "noshow" | "revisit", row: Pick<ReminderSource, "name" | "hopeDate">): string {
  const name = row.name.trim() || "보호자";
  if (kind === "noshow") {
    return `안녕하세요, 온다름 동물병원입니다. ${name} 보호자님, ${row.hopeDate} 예약이 다가왔습니다. 편하신 시간에 방문해 주시면 정성껏 맞이하겠습니다.`;
  }
  return `안녕하세요, 온다름 동물병원입니다. ${name} 보호자님, 지난 진료 이후에도 아이와 함께 편안하셨는지 여쭙습니다. 편하신 날 다시 들러 주시면 살펴 드리겠습니다.`;
}

export function smsHref(phone: string, body: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (!/^01[016789]\d{7,8}$/.test(digits)) return null;
  return `sms:${digits}?body=${encodeURIComponent(body)}`;
}
