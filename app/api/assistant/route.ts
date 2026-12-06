import {
  ASSISTANT_ERROR_REPLY,
  ASSISTANT_RATE_LIMIT,
  ASSISTANT_RATE_REPLY,
  ASSISTANT_RATE_WINDOW_MS,
  ASSISTANT_SYSTEM_PROMPT,
  assistantUserPrompt,
  parseAssistantResult,
  prepareAssistantInput,
} from "@/lib/assistant";
import { clientIpFrom } from "@/lib/client-ip";
import { generateGeminiReply } from "@/lib/gemini";
import { takeRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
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
  try {
    const generated = await generateGeminiReply(ASSISTANT_SYSTEM_PROMPT, assistantUserPrompt(prepared.text), true);
    const parsed = parseAssistantResult(generated);
    if (!parsed) return Response.json({ error: ASSISTANT_ERROR_REPLY }, { status: 502 });
    return Response.json(parsed);
  } catch {
    return Response.json({ error: ASSISTANT_ERROR_REPLY }, { status: 502 });
  }
}
