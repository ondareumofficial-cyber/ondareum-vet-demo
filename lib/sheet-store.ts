import { SUBMIT_THROTTLE_MS } from "./sheet";

const THROTTLE_KEY = "ondareum.sheet.throttle.v1";
const SENT_KEY = "ondareum.sheet.sent.v1";
const OVERRIDE_KEY = "ondareum.sheet.overrides.v1";
const LOCK_KEY = "ondareum.admin.lock.v1";

export interface SheetOverride {
  status?: string;
  memo?: string;
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    if (!raw || raw.length > 200_000) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export function submissionWaitMs(now = Date.now()): number {
  try {
    const last = Number(localStorage.getItem(THROTTLE_KEY) || 0);
    if (!Number.isFinite(last)) return 0;
    return Math.max(0, SUBMIT_THROTTLE_MS - (now - last));
  } catch {
    return 0;
  }
}

export function markSubmissionAttempt(now = Date.now()): void {
  try {
    localStorage.setItem(THROTTLE_KEY, String(now));
  } catch {
    // 저장 실패 시에도 이번 요청은 진행합니다.
  }
}

export function wasConsultationSent(id: string): boolean {
  const parsed = readJson(SENT_KEY);
  return Array.isArray(parsed) && parsed.includes(id);
}

export function markConsultationSent(id: string): void {
  const parsed = readJson(SENT_KEY);
  const ids = Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  if (!ids.includes(id)) ids.push(id);
  try {
    localStorage.setItem(SENT_KEY, JSON.stringify(ids.slice(-200)));
  } catch {
    // 표시만 실패해도 접수는 이미 전달된 상태일 수 있습니다.
  }
}

function cleanOverride(value: unknown): SheetOverride | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const next: SheetOverride = {};
  if (typeof record.status === "string") {
    const status = record.status.trim().slice(0, 40);
    if (status === "대기" || status === "상담중" || status === "예약완료" || status === "신규문의") next.status = status;
  }
  if (typeof record.memo === "string") next.memo = record.memo.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, 300);
  if (next.status === undefined && next.memo === undefined) return null;
  return next;
}

export function loadSheetOverrides(): Record<string, SheetOverride> {
  const parsed = readJson(OVERRIDE_KEY);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const result: Record<string, SheetOverride> = {};
  for (const [id, value] of Object.entries(parsed)) {
    if (!/^\d{1,10}$/.test(id)) continue;
    const clean = cleanOverride(value);
    if (clean) result[id] = clean;
  }
  return result;
}

export function saveSheetOverride(id: string, patch: SheetOverride): Record<string, SheetOverride> {
  const current = loadSheetOverrides();
  if (!/^\d{1,10}$/.test(id)) return current;
  const merged = cleanOverride({ ...current[id], ...patch }) ?? {};
  if (merged.status === undefined && merged.memo === undefined) delete current[id];
  else current[id] = merged;
  try {
    localStorage.setItem(OVERRIDE_KEY, JSON.stringify(current));
  } catch {
    // 용량 초과 시 화면 상태만 유지합니다.
  }
  return current;
}

export function readLockRaw(): unknown {
  return readJson(LOCK_KEY);
}

export function writeLockRaw(value: unknown): void {
  try {
    localStorage.setItem(LOCK_KEY, JSON.stringify(value));
  } catch {
    // 잠금 저장 실패 시 이번 화면에서만 유지합니다.
  }
}
