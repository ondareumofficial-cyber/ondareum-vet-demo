import { readRequestSession } from "@/lib/admin-session";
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

function isAdminMutation(text: string): boolean {
  try {
    const body = JSON.parse(text) as { action?: unknown };
    return body?.action === "update";
  } catch {
    return false;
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
  if (!text || text.length > 8_000) {
    return Response.json({ status: "error" }, { status: 400 });
  }
  if (isAdminMutation(text) && !readRequestSession(request)) {
    return Response.json({ status: "error", error: "로그인이 필요합니다." }, { status: 401 });
  }
  try {
    return await forward("POST", text);
  } catch {
    return Response.json({ status: "error" }, { status: 502 });
  }
}
