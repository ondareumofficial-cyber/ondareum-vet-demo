import { resolveBizPreset } from "@/lib/biz-presets";
import { detectReplyLang, localizedFacts } from "@/lib/reply-lang";
import { ensureClosing, planChat, type ChatTurn } from "@/lib/chat-engine";
import { buildSmartChatReply } from "@/lib/smart-fallback";
import { CHAT_RATE_LIMIT, CHAT_RATE_LIMIT_REPLY, CHAT_RATE_WINDOW_MS, CHAT_TOO_LONG_REPLY } from "@/lib/chat-policy";
import { clientIpFrom } from "@/lib/client-ip";
import { LIMITS } from "@/lib/constants";
import { generateGeminiReply } from "@/lib/gemini";
import { takeRateLimit } from "@/lib/rate-limit";
import { SHEET_ENDPOINT, parseSheetRows } from "@/lib/sheet";
import { bookedHopeDatesOnly } from "@/lib/slots";

async function bookedHopeDates(): Promise<string[]> {
  const response = await fetch(SHEET_ENDPOINT, { cache: "no-store", redirect: "follow" });
  const text = await response.text();
  if (!text.trim().startsWith("{")) return [];
  const payload: unknown = JSON.parse(text);
  return bookedHopeDatesOnly(parseSheetRows(payload));
}

export async function POST(request: Request) {
  const limit = takeRateLimit("chat", clientIpFrom(request), Date.now(), CHAT_RATE_LIMIT, CHAT_RATE_WINDOW_MS);
  if (!limit.allowed) {
    return Response.json(
      { reply: CHAT_RATE_LIMIT_REPLY, acceptedSlot: null },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }
  let body: { messages?: ChatTurn[]; biz?: unknown };
  try {
    body = (await request.json()) as { messages?: ChatTurn[]; biz?: unknown };
  } catch {
    return Response.json({ reply: "문의 내용을 다시 입력해 주세요.", acceptedSlot: null }, { status: 400 });
  }
  const preset = resolveBizPreset(body.biz);
  const messages = Array.isArray(body.messages) ? body.messages.slice(-8) : [];
  const parsed = messages.filter(
    (message) => message && (message.role === "user" || message.role === "assistant") && typeof message.content === "string",
  );
  const latestRaw = [...parsed].reverse().find((message) => message.role === "user");
  if (!latestRaw || latestRaw.content.trim().length === 0) {
    return Response.json({ reply: "문의 내용을 입력해 주세요.", acceptedSlot: null }, { status: 400 });
  }
  if (latestRaw.content.length > LIMITS.message) {
    return Response.json({ reply: CHAT_TOO_LONG_REPLY, acceptedSlot: null }, { status: 400 });
  }
  const safeMessages = parsed.map((message) => ({ role: message.role, content: message.content.slice(0, LIMITS.message) }));

  let booked: string[] = [];
  try {
    booked = await bookedHopeDates();
  } catch {
    booked = [];
  }
  const plan = planChat({ messages: safeMessages, now: new Date(), bookedHopeDates: booked, biz: preset.key });
  if (plan.directReply) {
    return Response.json({ reply: plan.directReply, acceptedSlot: plan.acceptedSlot ?? null, blocked: plan.blocked ?? false });
  }
  try {
    const generated = await generateGeminiReply(plan.system ?? "", plan.user ?? "");
    const lang = preset.multilingual ? detectReplyLang(latestRaw.content) : "ko";
    const closing = lang !== "ko" && (preset.key === "beauty" || preset.key === "clinic") ? localizedFacts(preset.key, lang).slotClosing : preset.closing;
    return Response.json({ reply: ensureClosing(generated, Boolean(plan.scheduling), closing), acceptedSlot: null, blocked: false });
  } catch {
    return Response.json({ reply: buildSmartChatReply(latestRaw.content, new Date(), booked, preset.key), acceptedSlot: null, blocked: false });
  }
}
