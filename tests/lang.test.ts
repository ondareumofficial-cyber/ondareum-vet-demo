import assert from "node:assert/strict";
import test from "node:test";
import { DIAGNOSIS_REPLY, planChat } from "../lib/chat-engine.ts";
import { buildVetReservationPayload } from "../lib/sheet.ts";
import { DIAGNOSIS_KO, detectReplyLang, sheetLangTag } from "../lib/reply-lang.ts";
import { buildSmartChatReply } from "../lib/smart-fallback.ts";
import { createEmptyConsultation } from "../lib/chatbot.ts";

const NOW = new Date("2026-12-10T01:00:00.000Z");

test("script ranges pick Korean, English, Japanese, and both Chinese scripts", () => {
  assert.equal(detectReplyLang("진료시간 알려 주세요"), "ko");
  assert.equal(detectReplyLang("hours 알려줘"), "ko");
  assert.equal(detectReplyLang("What are your hours and prices?"), "en");
  assert.equal(detectReplyLang("営業時間と料金を教えてください"), "ja");
  assert.equal(detectReplyLang("请问营业时间和价格"), "zh-Hans");
  assert.equal(detectReplyLang("請問營業時間和價格"), "zh-Hant");
  assert.equal(sheetLangTag("en"), "EN");
  assert.equal(sheetLangTag("ja"), "JA");
  assert.equal(sheetLangTag("zh-Hant"), "ZH");
  assert.equal(sheetLangTag("ko"), null);
});

test("beauty and clinic fallbacks answer in the customer's language", () => {
  const beautyEn = buildSmartChatReply("What are your hours and prices?", NOW, [], "beauty");
  assert.match(beautyEn, /10:00/);
  assert.match(beautyEn, /80,000/);
  assert.equal(beautyEn.includes(DIAGNOSIS_KO), false);

  const beautyJa = buildSmartChatReply("明日の午後に予約できますか", NOW, [], "beauty");
  assert.match(beautyJa, /空いている時間/);
  assert.match(beautyJa, /2026-12-11/);
  assert.match(beautyJa, /お気軽にお知らせください/);

  const clinicZh = buildSmartChatReply("请问营业时间", NOW, [], "clinic");
  assert.match(clinicZh, /09:00/);
  assert.match(clinicZh, new RegExp(DIAGNOSIS_KO));

  const clinicJa = buildSmartChatReply("診断してもらえますか", NOW, [], "clinic");
  assert.match(clinicJa, /診断や処方はできません/);
  assert.match(clinicJa, new RegExp(DIAGNOSIS_KO));

  const vetEnglish = buildSmartChatReply("What are your hours?", NOW, [], "vet");
  assert.match(vetEnglish, /동물병원/);
  assert.equal(vetEnglish.includes("Here are some open"), false);

  const direct = planChat({
    messages: [{ role: "user", content: "Can you diagnose this pain?" }],
    now: NOW,
    bookedHopeDates: [],
    biz: "clinic",
  });
  assert.match(direct.directReply ?? "", new RegExp(DIAGNOSIS_KO));
  assert.notEqual(direct.directReply, DIAGNOSIS_REPLY);

  const koreanClinic = planChat({
    messages: [{ role: "user", content: "진단해 주세요" }],
    now: NOW,
    bookedHopeDates: [],
    biz: "clinic",
  });
  assert.equal(koreanClinic.directReply, DIAGNOSIS_REPLY);
});

test("sheet summary can note the reply language without a new column", () => {
  const item = createEmptyConsultation(NOW, "beauty");
  item.messages.push({ id: "u", role: "user", content: "What are your hours?", createdAt: NOW.toISOString() });
  item.inquirySummary = "hours";
  item.preferredDate = "2026-12-11 15:00";
  const payload = buildVetReservationPayload(item, "beauty", detectReplyLang("What are your hours?"));
  assert.match(payload.summary, /\[biz:beauty\]/);
  assert.match(payload.summary, /\[lang:EN\]/);
});
