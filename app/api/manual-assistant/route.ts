import { readRequestSession } from "@/lib/admin-session";
import { clientIpFrom } from "@/lib/client-ip";
import { generateGeminiReply } from "@/lib/gemini";
import {
  acceptManualModelAnswer,
  answerFromManual,
  defaultManuals,
  MANUAL_LOGIN,
  MANUAL_RATE_LIMIT,
  MANUAL_RATE_REPLY,
  MANUAL_RATE_WINDOW_MS,
  manualQuestionIsInjection,
  manualSystemPrompt,
  manualUserPrompt,
  prepareManualQuestion,
  sanitizeManualList,
  type ManualEntry,
} from "@/lib/manual";
import { takeRateLimit } from "@/lib/rate-limit";

function manualsFrom(body: { entries?: unknown; biz?: unknown }): ManualEntry[] {
  if (Array.isArray(body.entries)) return sanitizeManualList(body.entries);
  return defaultManuals(typeof body.biz === "string" ? body.biz : undefined);
}

export async function POST(request: Request) {
  const session = readRequestSession(request);
  if (!session) return Response.json({ error: MANUAL_LOGIN }, { status: 401 });
  const limit = takeRateLimit("manual-assistant", clientIpFrom(request), Date.now(), MANUAL_RATE_LIMIT, MANUAL_RATE_WINDOW_MS);
  if (!limit.allowed) {
    return Response.json({ error: MANUAL_RATE_REPLY }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }
  let body: { question?: unknown; biz?: unknown; entries?: unknown; lang?: unknown };
  try {
    body = (await request.json()) as { question?: unknown; biz?: unknown; entries?: unknown };
  } catch {
    return Response.json({ error: "질문 내용을 다시 입력해 주세요." }, { status: 400 });
  }
  const prepared = prepareManualQuestion(body.question);
  if (!prepared.ok) return Response.json({ error: prepared.message }, { status: prepared.status });
  const entries = manualsFrom(body);
  const fallback = answerFromManual(prepared.text, entries, body.lang === "en" ? "en" : "ko");
  if (!manualQuestionIsInjection(prepared.text) && process.env.GEMINI_API_KEY) {
    try {
      const raw = await generateGeminiReply(manualSystemPrompt(entries), manualUserPrompt(prepared.text), true);
      const accepted = acceptManualModelAnswer(raw, entries);
      if (accepted) return Response.json(accepted);
    } catch {
      // 키 오류나 응답 실패는 매뉴얼 검색으로 이어 갑니다.
    }
  }
  return Response.json(fallback);
}
