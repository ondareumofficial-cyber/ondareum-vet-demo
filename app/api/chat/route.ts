import { ensureClosing, fallbackReply, planChat, type ChatTurn } from "@/lib/chat-engine";
import { generateGeminiReply } from "@/lib/gemini";
import { allowRequest } from "@/lib/rate-limit";
import { SHEET_ENDPOINT, parseSheetRows } from "@/lib/sheet";
import { bookedHopeDatesOnly } from "@/lib/slots";

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "local";
}

async function bookedHopeDates(): Promise<string[]> {
  const response = await fetch(SHEET_ENDPOINT, { cache: "no-store", redirect: "follow" });
  const text = await response.text();
  if (!text.trim().startsWith("{")) return [];
  const payload: unknown = JSON.parse(text);
  return bookedHopeDatesOnly(parseSheetRows(payload));
}

export async function POST(request: Request) {
  if (!allowRequest(clientIp(request), Date.now())) {
    return Response.json({ reply: "문의가 잠시 몰렸습니다. 10초 정도 뒤에 다시 보내 주세요.", acceptedSlot: null }, { status: 429 });
  }
  let body: { messages?: ChatTurn[] };
  try {
    body = (await request.json()) as { messages?: ChatTurn[] };
  } catch {
    return Response.json({ reply: "문의 내용을 다시 입력해 주세요.", acceptedSlot: null }, { status: 400 });
  }
  const messages = Array.isArray(body.messages) ? body.messages.slice(-8) : [];
  const parsed = messages.filter(
    (message) => message && (message.role === "user" || message.role === "assistant") && typeof message.content === "string",
  );
  const latestRaw = [...parsed].reverse().find((message) => message.role === "user");
  if (!latestRaw || latestRaw.content.trim().length === 0) {
    return Response.json({ reply: "문의 내용을 입력해 주세요.", acceptedSlot: null }, { status: 400 });
  }
  if (latestRaw.content.length > 500) {
    return Response.json({ reply: "문의는 500자 이내로 보내 주세요.", acceptedSlot: null }, { status: 400 });
  }
  const safeMessages = parsed.map((message) => ({ role: message.role, content: message.content.slice(0, 500) }));

  let booked: string[] = [];
  try {
    booked = await bookedHopeDates();
  } catch {
    booked = [];
  }
  const plan = planChat({ messages: safeMessages, now: new Date(), bookedHopeDates: booked });
  if (plan.directReply) {
    return Response.json({ reply: plan.directReply, acceptedSlot: plan.acceptedSlot ?? null, blocked: plan.blocked ?? false });
  }
  try {
    const generated = await generateGeminiReply(plan.system ?? "", plan.user ?? "");
    return Response.json({ reply: ensureClosing(generated, Boolean(plan.scheduling)), acceptedSlot: null, blocked: false });
  } catch {
    return Response.json({ reply: fallbackReply(plan), acceptedSlot: null, blocked: false });
  }
}
