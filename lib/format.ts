import { EMPTY_FIELD } from "./constants";
import type { Consultation, ConsultationStatus } from "./types";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

export function isValidDateParts(year: number, month: number, day: number): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 2000 || year > 2100) {
    return null;
  }
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

export function formatPreferredDay(date: Date, meridiem?: string): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const weekday = WEEKDAYS[date.getDay()];
  const base = `${year}-${month}-${day} (${weekday})`;
  return meridiem ? `${base} ${meridiem}` : base;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return EMPTY_FIELD;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

export function formatParty(
  item: Pick<Consultation, "guardianName" | "petName" | "petBreed">,
): string {
  const guardian = item.guardianName || EMPTY_FIELD;
  const pet = item.petName || EMPTY_FIELD;
  const breed = item.petBreed && item.petBreed !== EMPTY_FIELD ? ` (${item.petBreed})` : "";
  return `${guardian} / ${pet}${breed}`;
}

export function isSameLocalDay(iso: string, now = new Date()): boolean {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

export function summarizeConsultations(items: Consultation[], now = new Date()) {
  return {
    total: items.length,
    today: items.filter((item) => isSameLocalDay(item.createdAt, now)).length,
    waiting: items.filter((item) => item.status === "대기").length,
    confirmed: items.filter((item) => item.status === "예약완료").length,
  };
}

export function sortByNewest(items: Consultation[]): Consultation[] {
  return [...items].sort((a, b) => {
    if (a.createdAt === b.createdAt) return a.id < b.id ? 1 : -1;
    return a.createdAt < b.createdAt ? 1 : -1;
  });
}

const STATUS_CYCLE: ConsultationStatus[] = ["대기", "상담중", "예약완료"];

export function cycleStatus(status: ConsultationStatus): ConsultationStatus {
  const index = STATUS_CYCLE.indexOf(status);
  return STATUS_CYCLE[(index + 1) % STATUS_CYCLE.length];
}

export function isBookingRecord(item: Consultation): boolean {
  return item.status === "대기" || item.status === "예약완료" || item.preferredDate !== EMPTY_FIELD;
}

export function fileStamp(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}
