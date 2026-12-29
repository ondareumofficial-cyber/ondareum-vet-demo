import { resolveBizPreset } from "@/lib/biz-presets";
import { historyHasEmergency, lockedEmergencyReply, type EmergencyTurn } from "@/lib/emergency";
import { generateGeminiVision } from "@/lib/gemini";
import {
  fallbackPhotoSummary,
  PHOTO_RATE_LIMIT,
  PHOTO_RATE_WINDOW_MS,
  PHOTO_SYSTEM_PROMPT,
  scrubPhotoSummary,
  sniffPhotoType,
  validatePhotos,
  type PhotoBytes,
} from "@/lib/photo-intake";
import { clientIpFrom } from "@/lib/client-ip";
import { takeRateLimit } from "@/lib/rate-limit";
import { containsSensitiveData, SENSITIVE_WARNING } from "@/lib/sensitive";
import { LIMITS } from "@/lib/constants";

function readHistory(raw: string): EmergencyTurn[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is EmergencyTurn => Boolean(item) && typeof item === "object" && ((item as EmergencyTurn).role === "user" || (item as EmergencyTurn).role === "assistant") && typeof (item as EmergencyTurn).content === "string")
      .slice(-40)
      .map((item) => ({ role: item.role, content: item.content.slice(0, LIMITS.message) }));
  } catch {
    return [];
  }
}

export async function POST(request: Request) {
  const limit = takeRateLimit("photo-intake", clientIpFrom(request), Date.now(), PHOTO_RATE_LIMIT, PHOTO_RATE_WINDOW_MS);
  if (!limit.allowed) {
    return Response.json({ error: "사진 문의가 잠시 많습니다. 1분 정도 뒤에 다시 보내 주세요." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "사진을 다시 첨부해 주세요." }, { status: 400 });
  }
  const biz = resolveBizPreset(form.get("biz")).key;
  const text = String(form.get("text") ?? "").trim().slice(0, LIMITS.message);
  if (containsSensitiveData(text)) return Response.json({ error: SENSITIVE_WARNING }, { status: 400 });
  const history = readHistory(String(form.get("messages") ?? "[]"));
  const withLatest = text ? [...history, { role: "user" as const, content: text }] : history;
  const files = form.getAll("photos").filter((item): item is File => item instanceof File);
  const photos: PhotoBytes[] = [];
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    photos.push({ type: file.type, bytes });
  }
  const valid = validatePhotos(photos);
  if (!valid.ok) return Response.json({ error: valid.message }, { status: 400 });

  const locked = lockedEmergencyReply(withLatest, biz, text || "사진");
  if (locked || historyHasEmergency(withLatest, biz)) {
    return Response.json({
      summary: locked ?? lockedEmergencyReply(withLatest, biz, text || "응급") ?? "",
      emergency: true,
      photoCount: photos.length,
    });
  }

  const fallback = fallbackPhotoSummary(text, photos.length);
  if (!process.env.GEMINI_API_KEY) {
    return Response.json({ summary: fallback, emergency: false, photoCount: photos.length });
  }
  try {
    const images = photos.map((photo) => ({
      mime: sniffPhotoType(photo.bytes) ?? "image/jpeg",
      data: Buffer.from(photo.bytes).toString("base64"),
    }));
    const generated = await generateGeminiVision(PHOTO_SYSTEM_PROMPT, text ? `고객이 적은 내용: ${text}` : "고객이 사진만 보냈습니다.", images);
    return Response.json({ summary: scrubPhotoSummary(generated, photos.length, text), emergency: false, photoCount: photos.length });
  } catch {
    return Response.json({ summary: fallback, emergency: false, photoCount: photos.length });
  }
}
