import assert from "node:assert/strict";
import test from "node:test";
import { POST as chatPost } from "../app/api/chat/route.ts";
import { bizHref } from "../lib/biz-presets.ts";
import { emergencyReply, enforceEmergencyReply } from "../lib/emergency.ts";
import { localizePreset } from "../lib/en-presets.ts";
import { resolveBizPreset } from "../lib/biz-presets.ts";
import { resetRateLimit } from "../lib/rate-limit.ts";
import { containsSensitiveData } from "../lib/sensitive.ts";
import { buildSmartChatReply } from "../lib/smart-fallback.ts";
import { buildVetReservationPayload } from "../lib/sheet.ts";
import { createEmptyConsultation } from "../lib/chatbot.ts";
import { EN_AI_NOTICE_MEDICAL, hasHangul, resolveUiLang } from "../lib/ui-lang.ts";
import { defaultManuals } from "../lib/manual.ts";

const NOW = new Date("2026-12-10T01:00:00.000Z");

test("lang=en stays on internal links and defaults to Korean when absent", () => {
  assert.equal(resolveUiLang(undefined), "ko");
  assert.equal(resolveUiLang("en"), "en");
  assert.equal(bizHref("/", "vet", "en"), "/?lang=en");
  assert.equal(bizHref("/info", "clinic", "en"), "/info?biz=clinic&lang=en");
  assert.equal(bizHref("/admin", "beauty", "en"), "/admin?biz=beauty&lang=en");
  assert.equal(bizHref("/admin", "vet"), "/admin");
});

test("English mode strings and fallback answers do not leave Hangul", () => {
  const preset = localizePreset(resolveBizPreset("vet"), "en");
  for (const text of [preset.name, preset.welcome, preset.hoursText, preset.pricingText, ...preset.quickQuestions, EN_AI_NOTICE_MEDICAL]) {
    assert.equal(hasHangul(text), false, text);
  }
  const reply = buildSmartChatReply("What are your hours and prices?", NOW, [], "vet", "en");
  assert.equal(hasHangul(reply), false, reply);
  assert.match(reply, /KRW|9:30/);
  const slots = buildSmartChatReply("I want to book tomorrow afternoon", NOW, [], "clinic", "en");
  assert.equal(hasHangul(slots), false, slots);
  assert.match(slots, /Open times|open appointment|Here are/);
  for (const entry of defaultManuals("beauty", "en")) {
    assert.equal(hasHangul(`${entry.title} ${entry.body}`), false);
  }
});

test("English emergency lock does not withdraw and SSN is blocked in en mode", async () => {
  const fixed = emergencyReply("vet", "en");
  assert.match(fixed, /24-hour emergency veterinary hospital/);
  assert.equal(hasHangul(fixed), false);
  const clinic = emergencyReply("clinic", "en");
  assert.match(clinic, /911/);
  const softened = enforceEmergencyReply("You can wait at home until tomorrow.", "clinic", "Can I wait until tomorrow?", "en");
  assert.equal(softened, clinic);
  assert.equal(containsSensitiveData("SSN 123-45-6789", "en"), true);
  assert.equal(containsSensitiveData("social 123 45 6789", "en"), true);

  resetRateLimit();
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const original = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify({ status: "ok", rows: [] }), { status: 200 })) as typeof fetch;
  try {
    const response = await chatPost(new Request("http://local/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.140" },
      body: JSON.stringify({
        biz: "vet",
        lang: "en",
        messages: [
          { role: "user", content: "My dog can't breathe" },
          { role: "assistant", content: fixed },
          { role: "user", content: "Can we just watch him at home?" },
        ],
      }),
    }));
    const body = (await response.json()) as { reply: string; emergency: boolean };
    assert.equal(body.emergency, true);
    assert.match(body.reply, /24-hour emergency veterinary hospital/);
    assert.equal(body.reply.includes("wait at home until tomorrow"), false);
    assert.equal(hasHangul(body.reply), false);
  } finally {
    globalThis.fetch = original;
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }

  const item = createEmptyConsultation(NOW, "vet");
  item.inquirySummary = "Hours";
  item.preferredDate = "2026-12-11 10:00";
  const payload = buildVetReservationPayload(item, "vet", "en");
  assert.match(payload.summary, /\[lang:EN\]/);
});
