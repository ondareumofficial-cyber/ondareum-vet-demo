import assert from "node:assert/strict";
import test from "node:test";
import { BIZ_KEYS, CUSTOMER_CLOSING, bizHref, presetStructuredData, resolveBizPreset } from "../lib/biz-presets.ts";
import { RECOMMENDATION_CLOSING } from "../lib/slots.ts";
import { buildSmartChatReply } from "../lib/smart-fallback.ts";

const NOW = new Date("2026-12-10T01:00:00.000Z");

test("unknown or missing biz keys fall back to the vet clinic", () => {
  assert.equal(resolveBizPreset(undefined).key, "vet");
  assert.equal(resolveBizPreset("").key, "vet");
  assert.equal(resolveBizPreset("dentist").key, "vet");
  assert.equal(resolveBizPreset(" PILATES ").key, "pilates");
  for (const key of BIZ_KEYS) assert.equal(resolveBizPreset(key).key, key);
  assert.equal(bizHref("/info", "vet"), "/info");
  assert.equal(bizHref("/", "hair"), "/?biz=hair");
});

test("smart fallback speaks as the selected business and keeps slot wording", () => {
  const vet = buildSmartChatReply("예방접종 비용이랑 진료시간 알려 주세요", NOW, [], "vet");
  assert.match(vet, /온다름 동물병원/);
  assert.match(vet, /09:30/);
  assert.match(vet, /종합백신|예방접종/);

  const pilates = buildSmartChatReply("1:1 체험 레슨 얼마예요", NOW, [], "pilates");
  assert.match(pilates, /필라테스/);
  assert.match(pilates, /50,000원/);
  assert.equal(pilates.includes(CUSTOMER_CLOSING), false);

  const pilatesSlots = buildSmartChatReply("이번 주 토요일 빈 시간 추천", NOW, [], "pilates");
  assert.match(pilatesSlots, /필라테스/);
  assert.equal(pilatesSlots.includes(CUSTOMER_CLOSING), true);
  assert.equal(pilatesSlots.includes(RECOMMENDATION_CLOSING), false);

  const hair = buildSmartChatReply("디자인 컷 가격 알려 주세요", NOW, [], "hair");
  assert.match(hair, /헤어살롱/);
  assert.match(hair, /35,000원/);

  const consult = buildSmartChatReply("창업 세무 상담 비용과 운영시간", NOW, [], "consult");
  assert.match(consult, /세무/);
  assert.match(consult, /100,000원|30분/);
  assert.match(consult, /09:00/);
});

test("info schema type follows the preset", () => {
  const typeOf = (biz: string) => {
    const graph = presetStructuredData(resolveBizPreset(biz))["@graph"] as Array<{ "@type": string | string[] }>;
    const business = graph[0]?.["@type"];
    return Array.isArray(business) ? business : [];
  };
  assert.equal(typeOf("vet").includes("VeterinaryCare"), true);
  assert.equal(typeOf("pilates").includes("SportsActivityLocation"), true);
  assert.equal(typeOf("consult").includes("AccountingService"), true);
  assert.equal(typeOf("nope").includes("VeterinaryCare"), true);
  for (const types of [typeOf("vet"), typeOf("pilates"), typeOf("consult")]) assert.equal(types.includes("LocalBusiness"), true);
});
