import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { DELETE, GET as authGet, POST as authPost } from "../app/api/admin-auth/route.ts";
import { POST as adminAssistant } from "../app/api/admin-assistant/route.ts";
import { POST as assistantPost } from "../app/api/assistant/route.ts";
import { POST as chatPost } from "../app/api/chat/route.ts";
import { GET as sheetGet, POST as sheetPost } from "../app/api/sheet/route.ts";
import { DEMO_LOGIN_HINT, demoLoginHint } from "../lib/admin-hint.ts";
import { canDownloadCsv, consoleSubtitle, DIRECTOR_ONLY_LABEL, roleLabel } from "../lib/admin-role.ts";
import { resetAdminLockout, signSession } from "../lib/admin-session.ts";
import { clinicStructuredData } from "../lib/clinic-info.ts";
import { classifyInquiry } from "../lib/inquiry.ts";
import { parseQuickEntry } from "../lib/quick-entry.ts";
import { resetRateLimit } from "../lib/rate-limit.ts";
import { RECOMMENDATION_CLOSING } from "../lib/slots.ts";
import { buildSmartChatReply } from "../lib/smart-fallback.ts";

const NOW = new Date("2026-12-10T01:00:00.000Z");

function cookie(role: "director" | "staff"): string {
  return `ondareum_admin=${encodeURIComponent(signSession(role))}`;
}

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : path.endsWith(".ts") || path.endsWith(".tsx") ? [path] : [];
  });
}

test("admin auth separates director and staff and keeps passwords off the client", async () => {
  resetAdminLockout();
  const previousDemo = process.env.NEXT_PUBLIC_DEMO_MODE;
  delete process.env.NEXT_PUBLIC_DEMO_MODE;
  try {
    const director = await authPost(new Request("http://local/api/admin-auth", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.50" }, body: JSON.stringify({ password: "1234" }) }));
    assert.equal(director.status, 200);
    const directorCookie = director.headers.get("set-cookie") ?? "";
    assert.match(directorCookie, /HttpOnly/);
    assert.match(directorCookie, /SameSite=Lax/);
    assert.match(directorCookie, /Path=\//);
    assert.equal(((await director.json()) as { role: string }).role, "director");

    const staff = await authPost(new Request("http://local/api/admin-auth", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.51" }, body: JSON.stringify({ password: "0000" }) }));
    assert.equal(((await staff.json()) as { role: string }).role, "staff");

    const wrong = await authPost(new Request("http://local/api/admin-auth", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.52" }, body: JSON.stringify({ password: "nope" }) }));
    assert.equal(wrong.status, 401);
    assert.equal(wrong.headers.get("set-cookie"), null);

    const session = await authGet(new Request("http://local/api/admin-auth", { headers: { cookie: directorCookie.split(";")[0] } }));
    const sessionBody = (await session.json()) as { authenticated: boolean; role: string; hint: string };
    assert.equal(sessionBody.authenticated, true);
    assert.equal(sessionBody.role, "director");
    assert.equal(sessionBody.hint, DEMO_LOGIN_HINT);

    process.env.NEXT_PUBLIC_DEMO_MODE = "false";
    assert.equal(demoLoginHint(), null);
    const hidden = await authGet(new Request("http://local/api/admin-auth"));
    assert.equal(((await hidden.json()) as { hint: string | null }).hint, null);

    const loggedOut = await DELETE(new Request("http://local/api/admin-auth", { method: "DELETE" }));
    assert.match(loggedOut.headers.get("set-cookie") ?? "", /Max-Age=0/);

    const source = files("components").map((path) => readFileSync(path, "utf8")).join("\n");
    assert.equal(source.includes("1234"), false);
    assert.equal(source.includes("0000"), false);
    assert.equal(source.includes("ADMIN_PASSWORD"), false);
    assert.equal(canDownloadCsv("director"), true);
    assert.equal(canDownloadCsv("staff"), false);
    assert.equal(DEMO_LOGIN_HINT, "대표님·원장님: 1234 / 직원: 0000");
    assert.equal(consoleSubtitle("director"), "매장 통합 운영 콘솔 · 대표님/원장님");
    assert.equal(consoleSubtitle("staff"), "매장 통합 운영 콘솔 · 데스크 직원");
    assert.equal(roleLabel("director"), "대표님/원장님");
    assert.equal(DIRECTOR_ONLY_LABEL, "대표님·원장님 전용");
  } finally {
    if (previousDemo === undefined) delete process.env.NEXT_PUBLIC_DEMO_MODE;
    else process.env.NEXT_PUBLIC_DEMO_MODE = previousDemo;
    resetAdminLockout();
  }
});

test("sheet reads and status updates require a session, public booking does not", async () => {
  const original = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = (async (_url, init?: RequestInit) => {
    calls.push(init?.method ?? "GET");
    return new Response(JSON.stringify({ status: "ok", rows: [] }), { status: 200 });
  }) as typeof fetch;
  try {
    assert.equal((await sheetGet(new Request("http://local/api/sheet"))).status, 401);
    assert.equal((await sheetGet(new Request("http://local/api/sheet", { headers: { cookie: cookie("staff") } }))).status, 200);
    const update = await sheetPost(new Request("http://local/api/sheet", { method: "POST", body: JSON.stringify({ action: "update", id: "1", status: "대기" }) }));
    assert.equal(update.status, 401);
    const staffUpdate = await sheetPost(new Request("http://local/api/sheet", { method: "POST", headers: { cookie: cookie("staff") }, body: JSON.stringify({ action: "update", id: "1", status: "상담중" }) }));
    assert.equal(staffUpdate.status, 200);
    const booking = await sheetPost(new Request("http://local/api/sheet", { method: "POST", body: JSON.stringify({ type: "vet_reservation", name: "보호자", summary: "예약", hopeDate: "2026-12-12 10:00", status: "대기" }) }));
    assert.equal(booking.status, 200);
    assert.equal(calls.includes("POST"), true);
  } finally {
    globalThis.fetch = original;
  }
});

test("quick entry fallback parses relative time and review fallback needs no Gemini key", async () => {
  resetRateLimit();
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const parsed = parseQuickEntry("내일 오후 3시 김민수 님 스케일링 예약 추가하고 메모에 노령견 주의 적어줘", NOW);
  assert.equal(parsed.name, "김민수");
  assert.equal(parsed.phone, "전화/방문접수");
  assert.equal(parsed.hopeDate, "2026-12-11 15:00");
  assert.equal(parsed.memo, "노령견 주의");
  assert.match(parsed.summary, /스케일링/);

  const original = globalThis.fetch;
  const bodies: Array<Record<string, unknown>> = [];
  globalThis.fetch = (async (_url, init?: RequestInit) => {
    if (init?.method === "POST") bodies.push(JSON.parse(String(init.body)) as Record<string, unknown>);
    return new Response(JSON.stringify({ status: "saved", id: 8 }), { status: 200 });
  }) as typeof fetch;
  try {
    const saved = await adminAssistant(new Request("http://local/api/admin-assistant", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookie("staff"), "x-real-ip": "203.0.113.70" },
      body: JSON.stringify({ mode: "quick-entry", text: "내일 오후 3시 김민수 님 스케일링 예약 추가하고 메모에 노령견 주의 적어줘" }),
    }));
    assert.equal(saved.status, 200);
    const savedBody = (await saved.json()) as { record: { name: string; hopeDate: string; phone: string } };
    assert.equal(savedBody.record.name, "김민수");
    assert.equal(savedBody.record.phone, "전화/방문접수");
    assert.match(savedBody.record.hopeDate, /15:00/);
    assert.equal(bodies[0]?.status, "대기");
    assert.equal(bodies.some((body) => body.action === "update" && body.memo === "노령견 주의"), true);

    const review = await assistantPost(new Request("http://local/api/assistant", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookie("director"), "x-real-ip": "203.0.113.71" },
      body: JSON.stringify({ text: "진료가 친절하고 설명이 자세했어요" }),
    }));
    assert.equal(review.status, 200);
    const copy = (await review.json()) as { replies: string[]; promo: string };
    assert.equal(copy.replies.length, 2);
    assert.notEqual(copy.replies[0], copy.replies[1]);
    assert.match(copy.promo, /#온다름동물병원/);
    assert.equal(JSON.stringify(copy).includes("진단"), false);
  } finally {
    globalThis.fetch = original;
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }
});

test("chat fallback covers hours and recommends real slots", async () => {
  resetRateLimit();
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const hours = buildSmartChatReply("진료시간이랑 점심, 주차 알려 주세요", NOW, []);
  assert.match(hours, /09:30/);
  assert.match(hours, /13:00/);
  assert.match(hours, /주차/);
  assert.equal(hours.includes("지금은 AI 상담 연결이 원활하지 않습니다"), false);
  const slots = buildSmartChatReply("12월 12일~18일 중 가고 싶어요", NOW, ["2026-12-12 10:00"]);
  assert.match(slots, /1\. /);
  assert.match(slots, /2\. /);
  assert.match(slots, /3\. /);
  assert.equal(slots.includes(RECOMMENDATION_CLOSING), true);
  assert.equal(slots.includes("2026-12-13"), false);
  assert.equal(slots.includes("2026-12-12 (토) 10:00"), false);
  const saturday = buildSmartChatReply("이번 주 토요일 오후", NOW, []);
  assert.match(saturday, /2026-12-12/);
  assert.equal(saturday.includes(RECOMMENDATION_CLOSING), true);

  const original = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify({ status: "ok", rows: [] }), { status: 200 })) as typeof fetch;
  try {
    const response = await chatPost(new Request("http://local/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.80" },
      body: JSON.stringify({ messages: [{ role: "user", content: "진료시간 알려 주세요" }] }),
    }));
    assert.equal(response.status, 200);
    const body = (await response.json()) as { reply: string };
    assert.match(body.reply, /09:30/);
    assert.equal(body.reply.includes("지금은 AI 상담 연결이 원활하지 않습니다"), false);
  } finally {
    globalThis.fetch = original;
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }
});

test("inquiry tags and info schema", () => {
  assert.equal(classifyInquiry("내일 예약하고 싶어요", "2026-12-11 15:00"), "[신규예약]");
  assert.equal(classifyInquiry("스케일링 비용이 얼마인가요"), "[가격·진료문의]");
  assert.equal(classifyInquiry("응급으로 쓰러졌어요"), "[긴급확인]");
  assert.equal(classifyInquiry("주차가 되나요"), "[일반안내]");
  const data = clinicStructuredData();
  const graph = data["@graph"] as Array<{ "@type": string | string[] }>;
  assert.equal(graph.some((node) => Array.isArray(node["@type"]) && node["@type"].includes("VeterinaryCare") && node["@type"].includes("LocalBusiness")), true);
  assert.equal(graph.some((node) => node["@type"] === "FAQPage"), true);
  const page = readFileSync("app/info/page.tsx", "utf8");
  assert.match(page, /application\/ld\+json/);
  assert.match(page, /24시간 AI 실장 실시간 상담 및 빈 시간 예약하기/);
});
