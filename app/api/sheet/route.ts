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

export async function GET() {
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
  try {
    return await forward("POST", text);
  } catch {
    return Response.json({ status: "error" }, { status: 502 });
  }
}
