import { readRequestSession } from "@/lib/admin-session";
import { ASSISTANT_RATE_LIMIT, ASSISTANT_RATE_REPLY, ASSISTANT_RATE_WINDOW_MS, prepareAssistantInput } from "@/lib/assistant";
import { clientIpFrom } from "@/lib/client-ip";
import { takeRateLimit } from "@/lib/rate-limit";
import { generateReviewCopy } from "@/lib/review-fallback";

export async function POST(request: Request) {
  const session = readRequestSession(request);
  if (!session) return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const limit = takeRateLimit("assistant", clientIpFrom(request), Date.now(), ASSISTANT_RATE_LIMIT, ASSISTANT_RATE_WINDOW_MS);
  if (!limit.allowed) {
    return Response.json({ error: ASSISTANT_RATE_REPLY }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }
  let body: { text?: unknown };
  try {
    body = (await request.json()) as { text?: unknown };
  } catch {
    return Response.json({ error: "요청 내용을 다시 입력해 주세요." }, { status: 400 });
  }
  const prepared = prepareAssistantInput(body.text);
  if (!prepared.ok) return Response.json({ error: prepared.message }, { status: prepared.status });
  return Response.json(await generateReviewCopy(prepared.text));
}