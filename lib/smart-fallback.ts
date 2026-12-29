import { resolveBizPreset, type BizPreset } from "./biz-presets";
import { localizePreset } from "./en-presets";
import type { UiLang } from "./ui-lang";
import {
  asksMedicalAdvice,
  clinicDisclaimer,
  detectForeignIntents,
  detectReplyLang,
  foreignPart,
  foreignWhen,
  localizedFacts,
  type ReplyLang,
} from "./reply-lang";
import { dateKey, detectDateRange, formatSlotReply, listFreeSlots, pickRelaxedSlots, seoulInstant, seoulParts, type DateRange } from "./slots";

const WEEKDAY: Record<string, number> = { 일: 0, 월: 1, 화: 2, 수: 3, 목: 4, 금: 5, 토: 6 };

function shiftKey(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const parts = seoulParts(seoulInstant(year, month, day + days, 12, 0));
  return dateKey(parts.year, parts.month, parts.day);
}

function weekdayOf(key: string): number {
  const [year, month, day] = key.split("-").map(Number);
  return seoulParts(seoulInstant(year, month, day, 12, 0)).weekday;
}

export function mentionedRange(text: string, now: Date): { range: DateRange; part: "any" | "am" | "pm" } | null {
  const part = /오후|저녁/.test(text) && !/오전|아침/.test(text) ? "pm" : /오전|아침/.test(text) && !/오후|저녁/.test(text) ? "am" : "any";
  const explicit = detectDateRange(text, now);
  if (explicit) return { range: explicit, part };
  const seoul = seoulParts(now);
  const today = dateKey(seoul.year, seoul.month, seoul.day);
  const week = text.match(/이번\s*주\s*([일월화수목금토])/);
  if (week) {
    const target = WEEKDAY[week[1]];
    for (let offset = 0; offset < 7; offset += 1) {
      const key = shiftKey(today, offset);
      if (weekdayOf(key) === target) return { range: { startKey: key, endKey: key }, part };
    }
  }
  if (/내일/.test(text)) {
    const key = shiftKey(today, 1);
    return { range: { startKey: key, endKey: key }, part };
  }
  if (/모레/.test(text)) {
    const key = shiftKey(today, 2);
    return { range: { startKey: key, endKey: key }, part };
  }
  if (/오늘/.test(text) && /예약|오전|오후|시|가고\s*싶/.test(text)) return { range: { startKey: today, endKey: today }, part };
  if (/예약|내원|가고\s*싶|빈\s*시간|시간\s*추천/.test(text)) {
    return { range: { startKey: today, endKey: shiftKey(today, 6) }, part };
  }
  return null;
}

function filterPart(slots: string[], part: "any" | "am" | "pm"): string[] {
  if (part === "any") return slots;
  return slots.filter((slot) => {
    const hour = Number(slot.slice(-5, -3));
    return part === "am" ? hour < 13 : hour >= 14;
  });
}

function topicLines(text: string, preset: BizPreset): string[] {
  const lines: string[] = [];
  if (/운영\s*시간|진료\s*시간|영업|점심|휴무|휴진|몇\s*시|문\s*여/.test(text)) lines.push(`${preset.name} 운영시간은 ${preset.hoursText}입니다.`);
  if (/위치|주소|오시는|길\s*찾|둔산|도안|관저|서구|중구/.test(text)) lines.push(`${preset.name}은 ${preset.area}에 있습니다.`);
  if (/주차/.test(text)) lines.push(preset.parking);
  if (/가격|비용|얼마|수가|요금/.test(text)) lines.push(preset.pricingText);
  for (const topic of preset.topics) {
    if (topic.test.test(text)) lines.push(topic.answer);
  }
  return lines;
}

function upcomingWeekRange(now: Date): DateRange {
  const seoul = seoulParts(now);
  const today = dateKey(seoul.year, seoul.month, seoul.day);
  return { startKey: today, endKey: shiftKey(today, 6) };
}

function rangeFromForeign(text: string, now: Date): { range: DateRange; part: "any" | "am" | "pm" } | null {
  const when = foreignWhen(text);
  if (!when) return null;
  const seoul = seoulParts(now);
  const today = dateKey(seoul.year, seoul.month, seoul.day);
  const part = foreignPart(text);
  if (when === "today") return { range: { startKey: today, endKey: today }, part };
  if (when === "tomorrow") {
    const key = shiftKey(today, 1);
    return { range: { startKey: key, endKey: key }, part };
  }
  if (when === "saturday") {
    for (let offset = 0; offset < 7; offset += 1) {
      const key = shiftKey(today, offset);
      if (weekdayOf(key) === 6) return { range: { startKey: key, endKey: key }, part };
    }
  }
  return { range: upcomingWeekRange(now), part };
}

function localizedReply(preset: BizPreset, text: string, now: Date, bookedHopeDates: string[], lang: Exclude<ReplyLang, "ko">): string {
  if (preset.key !== "beauty" && preset.key !== "clinic") return "";
  const facts = localizedFacts(preset.key, lang);
  const intents = detectForeignIntents(text);
  const mentioned = mentionedRange(text, now) ?? rangeFromForeign(text, now);
  const parts: string[] = [];
  if (asksMedicalAdvice(text)) parts.push(preset.key === "clinic" ? clinicDisclaimer(lang) : facts.noMedical);
  if (intents.greeting && !intents.hours && !intents.location && !intents.price && !intents.booking && !mentioned) parts.push(facts.greeting);
  if (intents.hours) parts.push(facts.hours);
  if (intents.location) parts.push(facts.location);
  if (intents.price) parts.push(facts.price);
  if (mentioned || intents.booking) {
    const chosen = mentioned ?? { range: upcomingWeekRange(now), part: foreignPart(text) };
    const slots = filterPart(listFreeSlots(chosen.range, now, bookedHopeDates, preset.slot), chosen.part);
    const picked = pickRelaxedSlots(slots);
    parts.push(picked.length === 0 ? `${facts.slotEmpty}\n${facts.slotClosing}` : `${facts.slotIntro}\n${picked.map((slot, index) => `${index + 1}. ${slot}`).join("\n")}\n\n${facts.slotClosing}`);
  }
  if (parts.length === 0) parts.push(facts.unknown);
  if (preset.key === "clinic" && !parts.some((part) => part.includes("정확한 진단과 처방은 원장님 진료 후 안내해 드립니다"))) {
    parts.push(clinicDisclaimer(lang));
  }
  return parts.join("\n\n");
}

export function buildSmartChatReply(text: string, now: Date, bookedHopeDates: string[], biz?: string, uiLang: UiLang = "ko"): string {
  const preset = localizePreset(resolveBizPreset(biz), uiLang);
  if (uiLang === "en") {
    const topics = topicLines(text, preset);
    const mentioned = mentionedRange(text, now) ?? rangeFromForeign(text, now);
    const parts: string[] = [];
    if (topics.length > 0) parts.push(`${preset.name}\n${topics.join("\n")}`);
    if (/hour|open|close/i.test(text)) parts.push(`${preset.name} hours: ${preset.hoursText}`);
    if (/where|address|location|parking/i.test(text)) parts.push(`${preset.name} is in ${preset.area}. ${preset.parking}`);
    if (/price|cost|how much|fee/i.test(text)) parts.push(preset.pricingText);
    if (mentioned) {
      const slots = filterPart(listFreeSlots(mentioned.range, now, bookedHopeDates, preset.slot, "en"), mentioned.part);
      parts.push(`Open times at ${preset.name}:\n${formatSlotReply(slots, preset.closing, "en")}`);
    }
    if (parts.length === 0) {
      parts.push(`${preset.name}. Hours: ${preset.hoursText} Services: ${preset.servicesText} ${preset.pricingText} ${preset.parking} Tell us a day that works and we will look up open times.`);
    } else if (!mentioned) {
      parts.push("Tell us a day that works and we will look up open times.");
    }
    if (preset.medical) parts.push("Our doctor will provide an accurate diagnosis and treatment plan after the exam.");
    return parts.join("\n\n");
  }
  const lang = preset.multilingual ? detectReplyLang(text) : "ko";
  if (lang !== "ko" && (preset.key === "beauty" || preset.key === "clinic")) {
    return localizedReply(preset, text, now, bookedHopeDates, lang);
  }
  const topics = topicLines(text, preset);
  const mentioned = mentionedRange(text, now);
  const parts: string[] = [];
  if (topics.length > 0) parts.push(`${preset.name}입니다.\n${topics.join("\n")}`);
  if (mentioned) {
    const slots = filterPart(listFreeSlots(mentioned.range, now, bookedHopeDates, preset.slot), mentioned.part);
    parts.push(`${preset.name} 기준으로 비어 있는 시간입니다.\n${formatSlotReply(slots, preset.closing)}`);
  }
  if (parts.length === 0) {
    parts.push(`${preset.name}입니다. ${preset.hoursText}. 주요 안내는 ${preset.servicesText}이며, ${preset.pricingText} ${preset.parking} 편하신 날짜를 말씀해 주시면 빈 시간을 찾아 예약을 도와드리겠습니다.`);
  } else if (!mentioned) {
    parts.push("편하신 날짜를 말씀해 주시면 빈 시간을 찾아 예약을 도와드리겠습니다.");
  }
  return parts.join("\n\n");
}
