import { readRequestSession } from "@/lib/admin-session";
import { parseSheetManuals, sanitizeManualList } from "@/lib/manual";
import { SHEET_ENDPOINT } from "@/lib/sheet";

async function forward(method: "GET" | "POST", body?: string): Promise<Response> {
  const response = await fetch(SHEET_ENDPOINT, {
    method,
    headers: method === "POST" ? { "content-type": "text/plain;charset=utf-8" } : undefined,
    body,
    redirect: "follow",
    cache: "no-store",
  });
  const text = await response.text();
  const trimmed = text.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) {
    return Response.json({ status: "error" }, { status: 502, headers: { "cache-control": "no-store" } });
  }
  return new Response(trimmed, {
    status: response.ok ? 200 : 502,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function actionOf(text: string): string {
  try {
    const body = JSON.parse(text) as { action?: unknown };
    return typeof body?.action === "string" ? body.action : "";
  } catch {
    return "";
  }
}

export async function GET(request: Request) {
  if (!readRequestSession(request)) return Response.json({ status: "error", error: "로그인이 필요합니다." }, { status: 401 });
  try {
    return await forward("GET");
  } catch {
    return Response.json({ status: "error", rows: [] }, { status: 502 });
  }
}

export async function POST(request: Request) {
  const text = await request.text();
  const action = actionOf(text);
  const limit = action === "save_manuals" ? 200_000 : 8_000;
  if (!text || text.length > limit) {
    return Response.json({ status: "error" }, { status: 400 });
  }
  if (action === "update" && !readRequestSession(request)) {
    return Response.json({ status: "error", error: "로그인이 필요합니다." }, { status: 401 });
  }
  if (action === "save_manuals") {
    const session = readRequestSession(request);
    if (!session) return Response.json({ status: "error", error: "로그인이 필요합니다." }, { status: 401 });
    if (session.role !== "director") return Response.json({ status: "error", error: "대표님·원장님 전용입니다." }, { status: 403 });
    let parsed: { manuals?: unknown };
    try {
      parsed = JSON.parse(text) as { manuals?: unknown };
    } catch {
      return Response.json({ status: "error" }, { status: 400 });
    }
    const manuals = parseSheetManuals({ manuals: parsed.manuals }) ?? [];
    const cleaned = manuals.flatMap((item) => {
      const entry = sanitizeManualList([item])[0];
      return entry ? [{ ...entry, biz: item.biz }] : [];
    });
    try {
      return await forward("POST", JSON.stringify({ action: "save_manuals", manuals: cleaned }));
    } catch {
      return Response.json({ status: "error" }, { status: 502 });
    }
  }
  try {
    return await forward("POST", text);
  } catch {
    return Response.json({ status: "error" }, { status: 502 });
  }
}
