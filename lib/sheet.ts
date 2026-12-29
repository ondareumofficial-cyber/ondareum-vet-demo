import { resolveBizPreset } from "./biz-presets";
import { sheetLangTag, type ReplyLang } from "./reply-lang";
import { EMPTY_FIELD } from "./constants";
import type { ChatMessage, Consultation } from "./types";

export const SHEET_ENDPOINT =
  "https://script.google.com/macros/s/AKfycbza2-TpfllTOSjsGCmmLjxs4NqtPH95k5nyWxtyr2Npxerv3xhkqfsrtNMaad9XkwC9/exec";

export const VET_TYPE = "vet_reservation";
export const REQUEST_LIMIT = 300;
export const SUBMIT_THROTTLE_MS = 10_000;

export interface SheetRow {
  id: string;
  type: string;
  time: string;
  name: string;
  phone: string;
  summary: string;
  hopeDate: string;
  status: string;
  memo: string;
  visitCount: number | null;
}

export interface SheetUpdatePayload {
  action: "update";
  id: string;
  status?: string;
  memo?: string;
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
  visitCount: number | null;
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

function countOf(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.floor(value));
  if (typeof value === "string" && /^\d{1,4}$/.test(value.trim())) return Number(value.trim());
  return null;
}

function textOf(value: unknown, max: number): string {
  if (Array.isArray(value)) return "";
  return clip(value, max);
}

function rowCells(row: Record<string, unknown>): unknown[] | null {
  for (const key of ["time", "name", "summary", "hopeDate", "status", "memo", "phone"]) {
    const value = row[key];
    if (Array.isArray(value)) return value;
  }
  if (Array.isArray(row.cells)) return row.cells;
  return null;
}

function fromCells(id: string, cells: unknown[], type = ""): SheetRow {
  return {
    id,
    type: clip(type, 40),
    time: clip(cells[0], 40),
    name: clip(cells[1], 80),
    phone: "",
    summary: clip(cells[2], 500),
    hopeDate: clip(cells[3], 80),
    status: clip(cells[4], 40),
    memo: clip(cells[5], 300),
    visitCount: null,
  };
}

function fromRecord(record: Record<string, unknown>, fallbackId = ""): SheetRow | null {
  const cells = rowCells(record);
  const id = textOf(record.id ?? record.row ?? fallbackId, 40);
  if (cells) {
    const safeId = /^\d{1,10}$/.test(id) ? id : "";
    if (!safeId) return null;
    const row = fromCells(safeId, cells, textOf(record.type, 40));
    const phone = textOf(record.phone, 20);
    if (phone) row.phone = phone;
    return row;
  }
  if (!id) return null;
  return {
    id: id.slice(0, 40),
    type: textOf(record.type, 40),
    time: textOf(record.time ?? record.createdAt, 40),
    name: textOf(record.name ?? record.guardianName, 80),
    phone: textOf(record.phone, 20),
    summary: textOf(record.summary ?? record.request, 500),
    hopeDate: textOf(record.hopeDate ?? record.preferredDate, 80),
    status: textOf(record.status, 40),
    memo: textOf(record.memo, 300),
    visitCount: countOf(record.visitCount),
  };
}

export function parseSheetRows(payload: unknown): SheetRow[] {
  if (!payload || typeof payload !== "object") return [];
  const body = payload as { rows?: unknown; headers?: unknown };
  const rows = body.rows;
  if (!Array.isArray(rows)) return [];
  const headers = Array.isArray(body.headers) ? body.headers.map((header) => clip(header, 40)) : [];
  const parsed: SheetRow[] = [];
  for (const item of rows.slice(0, 500)) {
    if (Array.isArray(item)) {
      const record: Record<string, unknown> = {};
      headers.forEach((header, index) => {
        if (header) record[header] = item[index];
      });
      if (record.id === undefined && item.length > 0) record.id = item[0];
      const row = fromRecord(record);
      if (row) parsed.push(row);
      continue;
    }
    if (!item || typeof item !== "object") continue;
    const row = fromRecord(item as Record<string, unknown>);
    if (row) parsed.push(row);
  }
  return parsed;
}

export function isVetReservation(row: SheetRow): boolean {
  if (row.type === "agency_inquiry") return false;
  if (row.name.includes("[홈페이지문의]") || row.summary.includes("[홈페이지문의]")) return false;
  if (row.type === VET_TYPE || row.summary.includes(`[${VET_TYPE}]`) || row.name.includes(`[${VET_TYPE}]`)) return true;
  return row.type === "" || row.type === VET_TYPE;
}

export function isSheetWriteOk(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") return false;
  const status = (payload as { status?: unknown }).status;
  return status === "saved" || status === "updated" || status === "ok";
}

export function buildSheetUpdatePayload(id: string, patch: { status?: string; memo?: string }): SheetUpdatePayload {
  const payload: SheetUpdatePayload = { action: "update", id: id.slice(0, 40) };
  if (patch.status !== undefined) payload.status = patch.status.trim().slice(0, 40);
  if (patch.memo !== undefined) payload.memo = patch.memo.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, 300);
  return payload;
}

export function phoneCallHref(...values: string[]): string | null {
  const source = values.join(" ");
  const found = source.match(PHONE_PATTERN);
  if (!found) return null;
  const digits = found[0].replace(/\D/g, "");
  if (!/^01[016789]\d{7,8}$/.test(digits)) return null;
  return `tel:${digits}`;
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

export function buildVetReservationPayload(item: Consultation, biz?: string, lang?: ReplyLang | "en"): VetReservationPayload {
  const phone = findPhone(item) || "미입력";
  const petName = item.petName !== EMPTY_FIELD ? item.petName : "미입력";
  const breed = item.petBreed !== EMPTY_FIELD ? item.petBreed : "";
  const pet = `${petName}${breed ? `(${breed})` : ""}`.slice(0, 80);
  const request = item.inquirySummary.replace(/\s+/g, " ").slice(0, REQUEST_LIMIT);
  const name = (item.guardianName === EMPTY_FIELD ? "미입력" : item.guardianName).slice(0, 40);
  const hopeDate = (item.preferredDate === EMPTY_FIELD ? "상담 후 확정" : item.preferredDate).slice(0, 40);
  const bizKey = resolveBizPreset(biz).key;
  const langTag = lang ? sheetLangTag(lang) : null;
  const photoNote =
    item.photoCount && item.photoSummary
      ? ` [사진첨부 확인] ${item.photoSummary.replace(/\s+/g, " ").slice(0, 180)}`
      : item.photoCount
        ? " [사진첨부 확인]"
        : "";
  const summary = `[${VET_TYPE}][${item.id}][biz:${bizKey}]${langTag ? `[lang:${langTag}]` : ""}${photoNote} 전화 ${phone} / ${pet} / ${request}`.slice(0, 500);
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
  const phone = body.match(/전화\s*(01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}|미입력|방문접수)/)?.[1] ?? "미입력";
  const petMatch = body.match(/\/\s*([^/]+?)\s*\//);
  const pet = petMatch?.[1]?.trim() || "미입력";
  const request = body.split("/").slice(2).join("/").trim() || body;
  return { phone: phone.slice(0, 20), pet: pet.slice(0, 80), request: request.slice(0, 300) };
}

export function toAdminRecord(row: SheetRow, localMessages?: ChatMessage[]): AdminRecord {
  const parts = splitSummary(row.summary);
  const petMatch = parts.pet.match(/^(.*?)(?:\(([^)]+)\))?$/);
  const petName = (petMatch?.[1] || parts.pet || "미입력").trim().slice(0, 30) || "미입력";
  const petBreed = (petMatch?.[2] || "미입력").trim().slice(0, 30) || "미입력";
  const phone = row.phone || parts.phone || "미입력";
  const rawStatus = clip(row.status || "상담중", 40) || "상담중";
  const status = rawStatus === "예약완료" ? "예약확정" : rawStatus;
  const memo = clip(row.memo, 300);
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
    phone,
    inquirySummary: parts.request || row.summary,
    preferredDate: row.hopeDate || "미입력",
    status,
    memo,
    visitCount: row.visitCount,
    messages,
  };
}

export function visitBadgeLabel(count: number | null | undefined): string | null {
  if (count == null || Number.isNaN(count)) return null;
  if (count >= 2) return `단골 (${count}회)`;
  if (count === 1) return "신규방문";
  return null;
}

export function cycleSheetStatus(status: string): string {
  const normalized = status === "예약완료" ? "예약확정" : status;
  const order = ["대기", "상담중", "예약확정", "방문완료"];
  const index = order.indexOf(normalized);
  if (index === -1) return "대기";
  return order[(index + 1) % order.length];
}
