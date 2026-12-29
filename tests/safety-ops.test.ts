import assert from "node:assert/strict";
import test from "node:test";
import { POST as chatPost } from "../app/api/chat/route.ts";
import { POST as photoPost } from "../app/api/photo-intake/route.ts";
import { POST as sheetPost } from "../app/api/sheet/route.ts";
import { signSession } from "../lib/admin-session.ts";
import { detectsEmergency, emergencyReply, enforceEmergencyReply, historyHasEmergency } from "../lib/emergency.ts";
import { goldenRevisitTargets } from "../lib/golden.ts";
import { fallbackPhotoSummary, validatePhotos } from "../lib/photo-intake.ts";
import { resetRateLimit } from "../lib/rate-limit.ts";
import { buildVetReservationPayload } from "../lib/sheet.ts";
import { createEmptyConsultation } from "../lib/chatbot.ts";

const NOW = new Date("2026-12-10T01:00:00.000Z");

function cookie(role: "director" | "staff"): string {
  return `ondareum_admin=${encodeURIComponent(signSession(role))}`;
}

test("emergency keywords lock vet and clinic, and pushback cannot withdraw the visit advice", async () => {
  assert.equal(detectsEmergency("강아지가 숨을 못 쉬어요"), true);
  assert.equal(detectsEmergency("can't breathe and seizure"), true);
  assert.equal(detectsEmergency("呼吸困難があります"), true);
  assert.equal(detectsEmergency("진료시간 알려 주세요"), false);
  assert.equal(historyHasEmergency([{ role: "user", content: "호흡곤란이 있어요" }], "vet"), true);
  assert.equal(historyHasEmergency([{ role: "user", content: "호흡곤란이 있어요" }], "beauty"), false);

  const softened = enforceEmergencyReply("집에서 지켜봐도 되고 내일 가도 됩니다.", "vet", "집에서 지켜봐도 되나요?");
  assert.equal(softened, emergencyReply("vet", "ko"));
  assert.match(softened, /119/);
  assert.match(softened, /정확한 진단과 처방은 원장님 진료 후 안내해 드립니다/);
  assert.equal(softened.includes("내일 가도 됩니다"), false);

  resetRateLimit();
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const original = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify({ status: "ok", rows: [] }), { status: 200 })) as typeof fetch;
  try {
    const locked = await chatPost(new Request("http://local/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.110" },
      body: JSON.stringify({
        biz: "vet",
        messages: [
          { role: "user", content: "강아지가 숨을 못 쉬어요" },
          { role: "assistant", content: "지금 바로 오세요" },
          { role: "user", content: "집에서 지켜봐도 되나요?" },
        ],
      }),
    }));
    assert.equal(locked.status, 200);
    const body = (await locked.json()) as { reply: string; emergency: boolean };
    assert.equal(body.emergency, true);
    assert.match(body.reply, /지금 바로/);
    assert.match(body.reply, /119/);
    assert.equal(body.reply.includes("지켜봐도 됩니다"), false);

    const cleared = await chatPost(new Request("http://local/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.111" },
      body: JSON.stringify({ biz: "vet", messages: [{ role: "user", content: "집에서 지켜봐도 되나요?" }] }),
    }));
    const clearedBody = (await cleared.json()) as { emergency?: boolean; reply: string };
    assert.equal(clearedBody.emergency, false);
  } finally {
    globalThis.fetch = original;
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }
});

test("golden revisit math uses the latest visit and the industry cycle", () => {
  const rows = [
    { id: "1", name: "김민수", phone: "010-1111-2222", hopeDate: "2026-11-10 10:00", status: "방문완료" },
    { id: "2", name: "김민수", phone: "010-1111-2222", hopeDate: "2026-10-01 10:00", status: "방문완료" },
    { id: "3", name: "이서연", phone: "010-3333-4444", hopeDate: "2026-12-01 10:00", status: "방문완료" },
    { id: "4", name: "박지훈", phone: "010-5555-6666", hopeDate: "2026-11-10 10:00", status: "예약확정" },
  ];
  const vet = goldenRevisitTargets(rows, "vet", NOW);
  assert.equal(vet.length, 1);
  assert.equal(vet[0]?.name, "김민수");
  assert.equal(vet[0]?.visitDay, "2026-11-10");
  assert.equal(vet[0]?.daysSinceVisit, 30);
  assert.equal(vet[0]?.daysOverdue, 0);

  const beauty = goldenRevisitTargets(rows, "beauty", NOW);
  assert.equal(beauty.some((item) => item.name === "김민수"), true);
  assert.equal(beauty.find((item) => item.name === "김민수")?.daysOverdue, 9);

  const clinic = goldenRevisitTargets(rows, "clinic", NOW);
  assert.equal(clinic.find((item) => item.name === "김민수")?.daysOverdue, 16);
  assert.equal(goldenRevisitTargets(rows, "vet", new Date("2026-11-20T01:00:00.000Z")).length, 0);
});

test("photo intake validates files, falls back without a key, and staff cannot save manuals", async () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0x00]);
  assert.equal(validatePhotos([{ type: "image/jpeg", bytes: jpeg }]).ok, true);
  assert.equal(validatePhotos([{ type: "image/gif", bytes: new Uint8Array([0x47, 0x49, 0x46]) }]).ok, false);
  assert.match(fallbackPhotoSummary("귀가 빨개요", 2), /사진 2장/);

  resetRateLimit();
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const form = new FormData();
  form.set("biz", "vet");
  form.set("text", "귀 사진입니다");
  form.set("messages", "[]");
  form.append("photos", new File([jpeg], "ear.jpg", { type: "image/jpeg" }));
  const photo = await photoPost(new Request("http://local/api/photo-intake", { method: "POST", body: form, headers: { "x-forwarded-for": "203.0.113.120" } }));
  assert.equal(photo.status, 200);
  const photoBody = (await photo.json()) as { summary: string; emergency: boolean };
  assert.equal(photoBody.emergency, false);
  assert.match(photoBody.summary, /사진 1장/);

  const emergencyForm = new FormData();
  emergencyForm.set("biz", "clinic");
  emergencyForm.set("text", "숨을 못 쉬어요");
  emergencyForm.set("messages", "[]");
  emergencyForm.append("photos", new File([jpeg], "ear.jpg", { type: "image/jpeg" }));
  const urgent = await photoPost(new Request("http://local/api/photo-intake", { method: "POST", body: emergencyForm, headers: { "x-forwarded-for": "203.0.113.121" } }));
  const urgentBody = (await urgent.json()) as { emergency: boolean; summary: string };
  assert.equal(urgentBody.emergency, true);
  assert.match(urgentBody.summary, /119/);

  const item = createEmptyConsultation(NOW, "vet");
  item.photoCount = 1;
  item.photoSummary = "사진 1장을 사전 문진 참고로 받았습니다.";
  item.inquirySummary = "귀 사진";
  item.preferredDate = "2026-12-11 10:00";
  const payload = buildVetReservationPayload(item, "vet");
  assert.match(payload.summary, /\[사진첨부 확인\]/);
  assert.match(payload.summary, /사전 문진 참고/);
  assert.equal(payload.summary.includes("base64"), false);

  const original = globalThis.fetch;
  let forwarded = 0;
  globalThis.fetch = (async () => {
    forwarded += 1;
    return new Response(JSON.stringify({ status: "saved" }), { status: 200 });
  }) as typeof fetch;
  try {
    const staff = await sheetPost(new Request("http://local/api/sheet", {
      method: "POST",
      headers: { cookie: cookie("staff"), "content-type": "text/plain" },
      body: JSON.stringify({ action: "save_manuals", manuals: [{ id: "vet-parking", biz: "vet", category: "주차 안내", title: "주차", body: "2시간" }] }),
    }));
    assert.equal(staff.status, 403);
    assert.equal(forwarded, 0);
    const director = await sheetPost(new Request("http://local/api/sheet", {
      method: "POST",
      headers: { cookie: cookie("director"), "content-type": "text/plain" },
      body: JSON.stringify({ action: "save_manuals", manuals: [{ id: "vet-parking", biz: "vet", category: "주차 안내", title: "주차", body: "2시간" }] }),
    }));
    assert.equal(director.status, 200);
    assert.equal(forwarded, 1);
  } finally {
    globalThis.fetch = original;
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }
});
