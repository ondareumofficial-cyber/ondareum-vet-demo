import { resolveBizPreset, type BizKey } from "./biz-presets";
import { parseHopeDay, seoulDayKey, shiftSeoulDay } from "./reminders";

export const REVISIT_CYCLE_DAYS: Record<BizKey, number> = {
  vet: 30,
  beauty: 21,
  nail: 21,
  hair: 21,
  pilates: 14,
  clinic: 14,
  class: 30,
  consult: 30,
};

export const REVISIT_OVERDUE_WINDOW_DAYS = 30;

export interface GoldenSource {
  id: string;
  name: string;
  phone: string;
  hopeDate: string;
  status: string;
}

export interface GoldenTarget extends GoldenSource {
  visitDay: string;
  dueDay: string;
  daysSinceVisit: number;
  daysOverdue: number;
}

function dayDiff(from: string, to: string): number {
  const start = Date.parse(`${from}T00:00:00+09:00`);
  const end = Date.parse(`${to}T00:00:00+09:00`);
  return Math.round((end - start) / 86_400_000);
}

function customerKey(row: GoldenSource): string {
  const digits = row.phone.replace(/\D/g, "");
  if (/^01[016789]\d{7,8}$/.test(digits)) return `phone:${digits}`;
  return `name:${row.name.trim() || row.id}`;
}

export function goldenRevisitTargets(rows: GoldenSource[], biz: string | undefined, now: Date): GoldenTarget[] {
  const cycle = REVISIT_CYCLE_DAYS[resolveBizPreset(biz).key];
  const today = seoulDayKey(now);
  const latest = new Map<string, { row: GoldenSource; visitDay: string }>();
  for (const row of rows) {
    if (row.status !== "방문완료") continue;
    const visitDay = parseHopeDay(row.hopeDate, now);
    if (!visitDay) continue;
    const key = customerKey(row);
    const previous = latest.get(key);
    if (!previous || visitDay > previous.visitDay) latest.set(key, { row, visitDay });
  }
  const targets: GoldenTarget[] = [];
  for (const item of latest.values()) {
    const dueDay = shiftSeoulDay(item.visitDay, cycle);
    const daysOverdue = dayDiff(dueDay, today);
    if (daysOverdue < 0 || daysOverdue > REVISIT_OVERDUE_WINDOW_DAYS) continue;
    targets.push({
      ...item.row,
      visitDay: item.visitDay,
      dueDay,
      daysSinceVisit: dayDiff(item.visitDay, today),
      daysOverdue,
    });
  }
  return targets.sort((left, right) => right.daysOverdue - left.daysOverdue || left.name.localeCompare(right.name, "ko"));
}

export function goldenSmsDraft(name: string, bizName: string): string {
  const who = name.trim() || "고객";
  return `안녕하세요, ${bizName}입니다. ${who}님, 지난 방문 이후 다시 뵐 시기가 되었습니다. 편하신 날 연락 주시면 예약을 도와드리겠습니다.`;
}
