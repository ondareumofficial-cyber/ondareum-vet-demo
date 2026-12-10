import type { QuickEntry } from "./quick-entry";
import { SHEET_ENDPOINT, VET_TYPE, parseSheetRows } from "./sheet";

async function postSheet(body: unknown): Promise<unknown> {
  const response = await fetch(SHEET_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "text/plain;charset=utf-8" },
    body: JSON.stringify(body),
    redirect: "follow",
    cache: "no-store",
  });
  const text = await response.text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { status: "error" };
  }
}

function savedStatus(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const status = (payload as { status?: unknown }).status;
  return typeof status === "string" ? status : "";
}

export async function saveQuickEntry(entry: QuickEntry): Promise<boolean> {
  const phoneLabel = entry.phone === "전화/방문접수" ? "방문접수" : entry.phone;
  const summary = `[${VET_TYPE}][quick-entry] 전화 ${phoneLabel} / 미입력 / ${entry.summary}`.slice(0, 500);
  const created = await postSheet({
    type: VET_TYPE,
    name: entry.name.slice(0, 40),
    phone: entry.phone.slice(0, 20),
    summary,
    hopeDate: entry.hopeDate.slice(0, 40),
    status: "대기",
    memo: entry.memo.slice(0, 300),
  });
  if (savedStatus(created) !== "saved") return false;
  if (!entry.memo) return true;
  let id = "";
  const rawId = created && typeof created === "object" ? (created as { id?: unknown }).id : undefined;
  if (typeof rawId === "number" || typeof rawId === "string") id = String(rawId);
  if (!id) {
    const response = await fetch(SHEET_ENDPOINT, { cache: "no-store", redirect: "follow" });
    const text = await response.text();
    const payload: unknown = text.trim().startsWith("{") ? JSON.parse(text) : null;
    const match = [...parseSheetRows(payload)].reverse().find((row) => row.name === entry.name && row.hopeDate === entry.hopeDate);
    id = match?.id ?? "";
  }
  if (!id) return true;
  await postSheet({ action: "update", id, status: "대기", memo: entry.memo.slice(0, 300) });
  return true;
}
