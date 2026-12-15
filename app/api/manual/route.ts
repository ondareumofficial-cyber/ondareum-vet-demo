import { readRequestSession } from "@/lib/admin-session";
import { clientIpFrom } from "@/lib/client-ip";
import {
  MANUAL_DIRECTOR_ONLY,
  MANUAL_LOGIN,
  MANUAL_RATE_LIMIT,
  MANUAL_RATE_REPLY,
  MANUAL_RATE_WINDOW_MS,
  mintManualId,
  sanitizeManualEntry,
  sanitizeManualList,
} from "@/lib/manual";
import { takeRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const session = readRequestSession(request);
  if (!session) return Response.json({ error: MANUAL_LOGIN }, { status: 401 });
  if (session.role !== "director") return Response.json({ error: MANUAL_DIRECTOR_ONLY }, { status: 403 });
  const limit = takeRateLimit("manual-edit", clientIpFrom(request), Date.now(), MANUAL_RATE_LIMIT, MANUAL_RATE_WINDOW_MS);
  if (!limit.allowed) {
    return Response.json({ error: MANUAL_RATE_REPLY }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }
  let body: { action?: unknown; entry?: unknown; entries?: unknown };
  try {
    body = (await request.json()) as { action?: unknown; entry?: unknown; entries?: unknown };
  } catch {
    return Response.json({ error: "매뉴얼 내용을 다시 입력해 주세요." }, { status: 400 });
  }
  if (body.action === "import") {
    return Response.json({ ok: true, entries: sanitizeManualList(body.entries) });
  }
  if (body.action === "delete") {
    const id = sanitizeManualEntry({ ...(typeof body.entry === "object" && body.entry ? body.entry : {}), category: "기타", title: "삭제", body: "삭제" })?.id;
    const requested = body.entry && typeof body.entry === "object" ? (body.entry as { id?: unknown }).id : "";
    const clean = typeof requested === "string" ? requested.trim().toLowerCase() : "";
    if (!id || id !== clean) return Response.json({ error: "삭제할 항목을 확인해 주세요." }, { status: 400 });
    return Response.json({ ok: true, id: clean });
  }
  if (body.action !== "create" && body.action !== "update") {
    return Response.json({ error: "요청을 처리할 수 없습니다." }, { status: 400 });
  }
  const fallbackId = body.action === "create" ? mintManualId() : undefined;
  const entry = sanitizeManualEntry(body.entry, fallbackId);
  if (!entry) return Response.json({ error: "분류, 제목, 내용을 확인해 주세요." }, { status: 400 });
  return Response.json({ ok: true, entry });
}
