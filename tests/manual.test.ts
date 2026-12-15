import assert from "node:assert/strict";
import test from "node:test";
import { POST as editManual } from "../app/api/manual/route.ts";
import { POST as askManual } from "../app/api/manual-assistant/route.ts";
import { signSession } from "../lib/admin-session.ts";
import { MANUAL_NO_MATCH, answerFromManual, defaultManuals } from "../lib/manual.ts";
import { resetRateLimit } from "../lib/rate-limit.ts";
import { SENSITIVE_WARNING } from "../lib/sensitive.ts";

function cookie(role: "director" | "staff"): string {
  return `ondareum_admin=${encodeURIComponent(signSession(role))}`;
}

test("manual fallback cites parking hours, cancellation, and the open checklist", () => {
  const entries = defaultManuals("vet");
  const parking = answerFromManual("주차 지원 몇 시간까지야?", entries);
  assert.equal(parking.matched, true);
  assert.equal(parking.titles[0], "주차 2시간 무료 지원");
  assert.match(parking.answer, /2시간/);
  assert.match(parking.answer, /출처: 주차 2시간 무료 지원/);

  const synonym = answerFromManual("파킹은 몇 시간까지 무료야?", entries);
  assert.equal(synonym.titles[0], "주차 2시간 무료 지원");

  const cancel = answerFromManual("당일 예약 취소 규정 알려줘", entries);
  assert.equal(cancel.titles[0], "당일 예약 취소 규정");
  assert.match(cancel.answer, /2시간 전/);
  assert.match(cancel.answer, /위약금이 없습니다/);

  const checklist = answerFromManual("오픈 마감 체크리스트 알려줘", entries);
  assert.equal(checklist.titles[0], "오픈·마감 체크리스트");
  assert.match(checklist.answer, /조명/);
  assert.match(checklist.answer, /문단속/);

  const missing = answerFromManual("직원 식대는 얼마야?", entries);
  assert.equal(missing.matched, false);
  assert.deepEqual(missing.titles, []);
  assert.equal(missing.answer, MANUAL_NO_MATCH);

  const onlyCustom = answerFromManual("주차 지원 몇 시간까지야?", [
    { id: "custom-note", category: "기타", title: "간식 보관", body: "간식은 서랍에 둡니다." },
  ]);
  assert.equal(onlyCustom.answer, MANUAL_NO_MATCH);
  assert.equal(defaultManuals("beauty").some((item) => item.body.includes("3대")), true);
});

test("staff cannot edit manuals and the assistant validates questions", async () => {
  resetRateLimit();
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const original = globalThis.fetch;
  let fetches = 0;
  globalThis.fetch = (async () => {
    fetches += 1;
    throw new Error("manual edit must not call the network");
  }) as typeof fetch;
  try {
    const staff = await editManual(new Request("http://local/api/manual", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookie("staff"), "x-real-ip": "203.0.113.90" },
      body: JSON.stringify({ action: "create", entry: { category: "기타", title: "몰래 추가", body: "직원은 저장할 수 없습니다." } }),
    }));
    assert.equal(staff.status, 403);
    assert.equal(fetches, 0);

    const outsider = await editManual(new Request("http://local/api/manual", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": "203.0.113.91" },
      body: JSON.stringify({ action: "delete", entry: { id: "vet-parking" } }),
    }));
    assert.equal(outsider.status, 401);

    const created = await editManual(new Request("http://local/api/manual", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookie("director"), "x-real-ip": "203.0.113.92" },
      body: JSON.stringify({ action: "create", entry: { category: "기타", title: " 우산 보관 ", body: "우산은 입구 통에 둡니다." } }),
    }));
    assert.equal(created.status, 200);
    const createdBody = (await created.json()) as { entry: { id: string; title: string; category: string } };
    assert.equal(createdBody.entry.title, "우산 보관");
    assert.equal(createdBody.entry.category, "기타");
    assert.match(createdBody.entry.id, /^manual-/);
    assert.equal(fetches, 0);

    const removed = await editManual(new Request("http://local/api/manual", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookie("director"), "x-real-ip": "203.0.113.92" },
      body: JSON.stringify({ action: "delete", entry: { id: "vet-parking" } }),
    }));
    assert.equal(removed.status, 200);

    const empty = await askManual(new Request("http://local/api/manual-assistant", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookie("staff"), "x-real-ip": "203.0.113.93" },
      body: JSON.stringify({ question: "   ", biz: "vet" }),
    }));
    assert.equal(empty.status, 400);

    const tooLong = await askManual(new Request("http://local/api/manual-assistant", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookie("staff"), "x-real-ip": "203.0.113.93" },
      body: JSON.stringify({ question: "주".repeat(501), biz: "vet" }),
    }));
    assert.equal(tooLong.status, 400);

    const sensitive = await askManual(new Request("http://local/api/manual-assistant", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookie("staff"), "x-real-ip": "203.0.113.93" },
      body: JSON.stringify({ question: "주민번호 900101-1234567 주차", biz: "vet" }),
    }));
    assert.equal(sensitive.status, 400);
    assert.equal(((await sensitive.json()) as { error: string }).error, SENSITIVE_WARNING);

    const guest = await askManual(new Request("http://local/api/manual-assistant", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": "203.0.113.94" },
      body: JSON.stringify({ question: "주차 지원 몇 시간까지야?" }),
    }));
    assert.equal(guest.status, 401);

    const answer = await askManual(new Request("http://local/api/manual-assistant", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookie("staff"), "x-real-ip": "203.0.113.95" },
      body: JSON.stringify({ question: "주차 지원 몇 시간까지야?", biz: "vet" }),
    }));
    assert.equal(answer.status, 200);
    const body = (await answer.json()) as { answer: string; titles: string[]; matched: boolean };
    assert.equal(body.matched, true);
    assert.equal(body.titles[0], "주차 2시간 무료 지원");
    assert.match(body.answer, /2시간/);
    assert.equal(fetches, 0);
  } finally {
    globalThis.fetch = original;
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }
});

test("a Gemini failure falls back to the manual and the 16th question is limited", async () => {
  resetRateLimit();
  const previous = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-key";
  const original = globalThis.fetch;
  globalThis.fetch = (async () => new Response("upstream", { status: 503 })) as typeof fetch;
  try {
    const answer = await askManual(new Request("http://local/api/manual-assistant", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookie("director"), "x-real-ip": "203.0.113.96" },
      body: JSON.stringify({ question: "당일 예약 취소 규정 알려줘", biz: "vet" }),
    }));
    assert.equal(answer.status, 200);
    const body = (await answer.json()) as { titles: string[]; answer: string };
    assert.equal(body.titles[0], "당일 예약 취소 규정");
    assert.match(body.answer, /위약금/);

    for (let count = 0; count < 15; count += 1) {
      const ok = await askManual(new Request("http://local/api/manual-assistant", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookie("staff"), "x-real-ip": "203.0.113.97" },
        body: JSON.stringify({ question: "오픈 마감 체크리스트", biz: "vet" }),
      }));
      assert.equal(ok.status, 200);
    }
    const limited = await askManual(new Request("http://local/api/manual-assistant", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookie("staff"), "x-real-ip": "203.0.113.97" },
      body: JSON.stringify({ question: "오픈 마감 체크리스트", biz: "vet" }),
    }));
    assert.equal(limited.status, 429);
  } finally {
    globalThis.fetch = original;
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }
});
