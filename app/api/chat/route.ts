import { resolveBizPreset } from "@/lib/biz-presets";
import { localizePreset } from "@/lib/en-presets";
import { resolveUiLang } from "@/lib/ui-lang";
import { enforceEmergencyReply, historyHasEmergency, lockedEmergencyReply } from "@/lib/emergency";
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
  let body: { messages?: ChatTurn[]; biz?: unknown; lang?: unknown };
  try {
    body = (await request.json()) as { messages?: ChatTurn[]; biz?: unknown };
  } catch {
    return Response.json({ reply: "문의 내용을 다시 입력해 주세요.", acceptedSlot: null }, { status: 400 });
  }
  const uiLang = resolveUiLang(body.lang);
  const preset = localizePreset(resolveBizPreset(body.biz), uiLang);
  const messages = Array.isArray(body.messages) ? body.messages.slice(-40) : [];
  const parsed = messages.filter(
    (message) => message && (message.role === "user" || message.role === "assistant") && typeof message.content === "string",
  );
  const latestRaw = [...parsed].reverse().find((message) => message.role === "user");
  if (!latestRaw || latestRaw.content.trim().length === 0) {
    return Response.json({ reply: uiLang === "en" ? "Please enter your question." : "문의 내용을 입력해 주세요.", acceptedSlot: null }, { status: 400 });
  }
  if (latestRaw.content.length > LIMITS.message) {
    return Response.json({ reply: uiLang === "en" ? "Please keep your message to 300 characters or fewer." : CHAT_TOO_LONG_REPLY, acceptedSlot: null }, { status: 400 });
  }
  const safeMessages = parsed.map((message) => ({ role: message.role, content: message.content.slice(0, LIMITS.message) }));

  let booked: string[] = [];
  try {
    booked = await bookedHopeDates();
  } catch {
    booked = [];
  }
  const plan = planChat({ messages: safeMessages.slice(-8), now: new Date(), bookedHopeDates: booked, biz: preset.key, lang: uiLang });
  if (plan.blocked) {
    return Response.json({ reply: plan.directReply, acceptedSlot: null, blocked: true, emergency: historyHasEmergency(safeMessages, preset.key) });
  }
  const locked = lockedEmergencyReply(safeMessages, preset.key, latestRaw.content, uiLang);
  if (locked) {
    try {
      const generated = await generateGeminiReply(
        uiLang === "en"
          ? `${preset.name} emergency desk. Do not diagnose. Tell the customer to get emergency care now and do not say it is fine to wait.`
          : `${preset.name} 응급 안내입니다. 진단을 하지 마세요. 지금 바로 내원하거나 119에 연락하라고만 안내하세요. 집에서 지켜보거나 내일 오라는 말은 하지 마세요.`,
        latestRaw.content.slice(0, LIMITS.message),
      );
      return Response.json({
        reply: enforceEmergencyReply(generated, preset.key, latestRaw.content, uiLang),
        acceptedSlot: null,
        blocked: false,
        emergency: true,
      });
    } catch {
      return Response.json({ reply: locked, acceptedSlot: null, blocked: false, emergency: true });
    }
  }
  if (plan.directReply) {
    return Response.json({ reply: plan.directReply, acceptedSlot: plan.acceptedSlot ?? null, blocked: plan.blocked ?? false, emergency: false });
  }
  try {
    const generated = await generateGeminiReply(plan.system ?? "", plan.user ?? "");
    const lang = uiLang === "en" ? "en" : preset.multilingual ? detectReplyLang(latestRaw.content) : "ko";
    const closing = lang !== "ko" && lang !== "en" && (preset.key === "beauty" || preset.key === "clinic") ? localizedFacts(preset.key, lang).slotClosing : preset.closing;
    return Response.json({ reply: ensureClosing(generated, Boolean(plan.scheduling), closing), acceptedSlot: null, blocked: false, emergency: false });
  } catch {
    return Response.json({ reply: buildSmartChatReply(latestRaw.content, new Date(), booked, preset.key, uiLang), acceptedSlot: null, blocked: false, emergency: false });
  }
}
