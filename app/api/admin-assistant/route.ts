import { readRequestSession } from "@/lib/admin-session";
import { ASSISTANT_RATE_LIMIT, ASSISTANT_RATE_REPLY, ASSISTANT_RATE_WINDOW_MS, prepareAssistantInput } from "@/lib/assistant";
import { clientIpFrom } from "@/lib/client-ip";
import { generateGeminiReply } from "@/lib/gemini";
import { parseQuickEntry, type QuickEntry } from "@/lib/quick-entry";
import { takeRateLimit } from "@/lib/rate-limit";
import { generateReviewCopy } from "@/lib/review-fallback";
import { saveQuickEntry } from "@/lib/sheet-write";

async function resolveEntry(text: string): Promise<QuickEntry> {
  if (process.env.GEMINI_API_KEY) {
    try {
      const raw = await generateGeminiReply(
        "예약 문장에서 name, phone, summary, hopeDate, memo만 JSON으로 추출하세요. 전화번호가 없으면 phone은 전화/방문접수입니다. hopeDate는 Asia/Seoul 기준 YYYY-MM-DD HH:mm 입니다. 진단이나 처방을 쓰지 마세요.",
        text,
        true,
      );
      const payload = JSON.parse(raw) as Partial<QuickEntry>;
      if (typeof payload.name === "string" && typeof payload.summary === "string" && typeof payload.hopeDate === "string") {
        return {
          name: payload.name.slice(0, 40),
          phone: (typeof payload.phone === "string" && payload.phone.trim() ? payload.phone : "전화/방문접수").slice(0, 20),
          summary: payload.summary.slice(0, 120),
          hopeDate: payload.hopeDate.slice(0, 40),
          memo: (typeof payload.memo === "string" ? payload.memo : "").slice(0, 300),
        };
      }
    } catch {
      // 키 오류나 응답 실패는 규칙 파서로 이어 갑니다.
    }
  }
  return parseQuickEntry(text, new Date());
}

export async function POST(request: Request) {
  const session = readRequestSession(request);
  if (!session) return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const limit = takeRateLimit("admin-assistant", clientIpFrom(request), Date.now(), ASSISTANT_RATE_LIMIT, ASSISTANT_RATE_WINDOW_MS);
  if (!limit.allowed) {
    return Response.json({ error: ASSISTANT_RATE_REPLY }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }
  let body: { mode?: unknown; text?: unknown };
  try {
    body = (await request.json()) as { mode?: unknown; text?: unknown };
  } catch {
    return Response.json({ error: "요청 내용을 다시 입력해 주세요." }, { status: 400 });
  }
  const prepared = prepareAssistantInput(body.text);
  if (!prepared.ok) return Response.json({ error: prepared.message }, { status: prepared.status });
  if (body.mode === "review") return Response.json(await generateReviewCopy(prepared.text));
  const entry = await resolveEntry(prepared.text);
  const saved = await saveQuickEntry(entry);
  if (!saved) return Response.json({ error: "시트에 저장하지 못했습니다. 잠시 후 다시 시도해 주세요." }, { status: 502 });
  return Response.json({
    ok: true,
    record: { ...entry, status: "대기" },
    message: `${entry.name} 님 예약이 시트에 등록되었습니다. ${entry.hopeDate}`,
  });
}
