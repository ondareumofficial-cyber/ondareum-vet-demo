import { EMPTY_FIELD } from "./constants";
import type { ChatMessage, Consultation } from "./types";

export const SHEET_ENDPOINT =
  "https://script.google.com/macros/s/AKfycbxU5lLimgT29TudXhRYYYtUvy0Mz01H2vdSpvssjMaOOLNlYQno2vCNv6AdRx5k0qB2/exec";

export const VET_TYPE = "vet_reservation";
export const REQUEST_LIMIT = 300;
export const SUBMIT_THROTTLE_MS = 10_000;

export interface SheetRow {
  id: string;
  time: string;
  name: string;
  summary: string;
  hopeDate: string;
  status: string;
  memo: string;
}

export interface VetReservationPayload {
  type: typeof VET_TYPE;
  id: string;
  name: string;
  phone: string;
  pet: string;
  request: string;
  summary: string;
  hopeDate: string;
  preferredDate: string;
  status: string;
  createdAt: string;
}

export interface AdminRecord {
  id: string;
  createdAt: string;
  guardianName: string;
  petName: string;
  petBreed: string;
  phone: string;
  inquirySummary: string;
  preferredDate: string;
  status: string;
  memo: string;
  messages: ChatMessage[];
}

const PHONE_PATTERN = /01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/;

function clip(value: unknown, max: number): string {
  if (typeof value !== "string" && typeof value !== "number") return "";
  return String(value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "")
    .trim()
    .slice(0, max);
}

function rowCells(row: Record<string, unknown>): unknown[] | null {
  for (const key of ["time", "name", "summary", "hopeDate", "status", "memo"]) {
    const value = row[key];
    if (Array.isArray(value)) return value;
  }
  if (Array.isArray(row.cells)) return row.cells;
  return null;
}

export function parseSheetRows(payload: unknown): SheetRow[] {
  if (!payload || typeof payload !== "object") return [];
  const rows = (payload as { rows?: unknown }).rows;
  if (!Array.isArray(rows)) return [];
  const parsed: SheetRow[] = [];
  for (const item of rows.slice(0, 500)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const id = clip(record.id, 20);
    if (!/^\d{1,10}$/.test(id)) continue;
    const cells = rowCells(record);
    if (!cells) continue;
    parsed.push({
      id,
      time: clip(cells[0], 40),
      name: clip(cells[1], 80),
      summary: clip(cells[2], 500),
      hopeDate: clip(cells[3], 80),
      status: clip(cells[4], 40),
      memo: clip(cells[5], 300),
    });
  }
  return parsed;
}

export function isVetReservation(row: SheetRow): boolean {
  return row.summary.includes(`[${VET_TYPE}]`) || row.name.includes(`[${VET_TYPE}]`);
}

export function findPhone(item: Pick<Consultation, "messages">): string {
  for (const message of item.messages) {
    if (message.role !== "user") continue;
    const found = message.content.match(PHONE_PATTERN);
    if (found) return found[0].slice(0, 20);
  }
  return "";
}

export function shouldSubmitConsultation(item: Consultation): boolean {
  if (!item.inquirySummary || item.inquirySummary === EMPTY_FIELD) return false;
  return item.preferredDate !== EMPTY_FIELD;
}

export function buildVetReservationPayload(item: Consultation): VetReservationPayload {
  const phone = findPhone(item) || "미입력";
  const petName = item.petName !== EMPTY_FIELD ? item.petName : "미입력";
  const breed = item.petBreed !== EMPTY_FIELD ? item.petBreed : "";
  const pet = `${petName}${breed ? `(${breed})` : ""}`.slice(0, 80);
  const request = item.inquirySummary.replace(/\s+/g, " ").slice(0, REQUEST_LIMIT);
  const name = (item.guardianName === EMPTY_FIELD ? "미입력" : item.guardianName).slice(0, 40);
  const hopeDate = (item.preferredDate === EMPTY_FIELD ? "상담 후 확정" : item.preferredDate).slice(0, 40);
  const summary = `[${VET_TYPE}][${item.id}] 전화 ${phone} / ${pet} / ${request}`.slice(0, 500);
  return {
    type: VET_TYPE,
    id: item.id.slice(0, 80),
    name,
    phone,
    pet,
    request,
    summary,
    hopeDate,
    preferredDate: hopeDate,
    status: item.status,
    createdAt: item.createdAt,
  };
}

function splitSummary(summary: string): { phone: string; pet: string; request: string } {
  const body = summary.replace(`[${VET_TYPE}]`, "").trim();
  const phone = body.match(/전화\s*(01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}|미입력)/)?.[1] ?? "미입력";
  const petMatch = body.match(/\/\s*([^/]+?)\s*\//);
  const pet = petMatch?.[1]?.trim() || "미입력";
  const request = body.split("/").slice(2).join("/").trim() || body;
  return { phone: phone.slice(0, 20), pet: pet.slice(0, 80), request: request.slice(0, 300) };
}

export function toAdminRecord(row: SheetRow, override?: { status?: string; memo?: string }, localMessages?: ChatMessage[]): AdminRecord {
  const parts = splitSummary(row.summary);
  const petMatch = parts.pet.match(/^(.*?)(?:\(([^)]+)\))?$/);
  const petName = (petMatch?.[1] || parts.pet || "미입력").trim().slice(0, 30) || "미입력";
  const petBreed = (petMatch?.[2] || "미입력").trim().slice(0, 30) || "미입력";
  const status = clip(override?.status || row.status || "상담중", 40) || "상담중";
  const memo = override && override.memo !== undefined ? clip(override.memo, 300) : row.memo;
  const createdAt = Number.isNaN(new Date(row.time).getTime()) ? new Date(0).toISOString() : new Date(row.time).toISOString();
  const messages =
    localMessages && localMessages.length > 0
      ? localMessages.slice(-40)
      : [
          {
            id: `sheet-${row.id}-user`,
            role: "user" as const,
            content: parts.request || row.summary || "문의",
            createdAt,
          },
          {
            id: `sheet-${row.id}-bot`,
            role: "assistant" as const,
            content: "시트에 접수된 상담입니다. 상세 대화가 이 브라우저에 있으면 그 내용을 함께 보여 드립니다.",
            createdAt,
          },
        ];
  return {
    id: row.id,
    createdAt,
    guardianName: row.name || "미입력",
    petName,
    petBreed,
    phone: parts.phone,
    inquirySummary: parts.request || row.summary,
    preferredDate: row.hopeDate || "미입력",
    status,
    memo,
    messages,
  };
}

export function cycleSheetStatus(status: string): string {
  const order = ["대기", "상담중", "예약완료"];
  const index = order.indexOf(status);
  if (index === -1) return "대기";
  return order[(index + 1) % order.length];
}
