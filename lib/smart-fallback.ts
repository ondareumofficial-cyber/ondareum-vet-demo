import { CLINIC_HOURS, CLINIC_NAME, CLINIC_PARKING, CLINIC_SERVICES } from "./clinic-info";
import { dateKey, detectDateRange, formatSlotReply, listFreeSlots, seoulInstant, seoulParts, type DateRange } from "./slots";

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

function topicLines(text: string): string[] {
  const lines: string[] = [];
  if (/진료\s*시간|영업|점심|휴무|휴진|몇\s*시/.test(text)) lines.push(`${CLINIC_NAME} 진료시간은 ${CLINIC_HOURS}입니다.`);
  if (/위치|주소|둔산|오시는|길\s*찾/.test(text)) lines.push(`${CLINIC_NAME}은 ${"대전광역시 서구 둔산"}에 있습니다.`);
  if (/주차/.test(text)) lines.push(CLINIC_PARKING);
  if (/백신|예방접종/.test(text)) lines.push("강아지·고양이 종합백신은 나이와 접종 수첩을 보고 원장님이 차수를 정합니다. 원하시는 날짜를 말씀해 주시면 예약을 도와드리겠습니다.");
  if (/중성화/.test(text)) lines.push("중성화 수술은 사전 예약으로 안내합니다. 아이 나이와 컨디션은 진료에서 확인합니다.");
  if (/건강검진|검진/.test(text)) lines.push("건강검진은 연령과 생활에 맞춰 항목을 정합니다. 희망 날짜를 남겨 주시면 일정을 잡아 드리겠습니다.");
  if (/노령/.test(text)) lines.push("노령견 케어는 혈액검사와 관절, 치아 상태를 진료에서 함께 봅니다. 편하신 시간을 알려 주세요.");
  if (/스케일링|치과|치석/.test(text)) lines.push("치과 스케일링은 예약 진료로 진행합니다. 마취 여부는 원장님 진료 후 결정합니다.");
  if (/가격|비용|얼마|수가/.test(text)) lines.push("비용은 몸무게와 항목에 따라 달라서, 채팅에서 확정 금액을 안내하지 않습니다. 예약 후 진료에서 설명해 드립니다.");
  return lines;
}

export function buildSmartChatReply(text: string, now: Date, bookedHopeDates: string[]): string {
  const topics = topicLines(text);
  const mentioned = mentionedRange(text, now);
  const parts: string[] = [];
  if (topics.length > 0) parts.push(topics.join("\n"));
  if (mentioned) {
    const slots = filterPart(listFreeSlots(mentioned.range, now, bookedHopeDates), mentioned.part);
    parts.push(formatSlotReply(slots));
  }
  if (parts.length === 0) {
    parts.push(`${CLINIC_NAME}입니다. ${CLINIC_HOURS}. 주요 안내는 ${CLINIC_SERVICES}이며, ${CLINIC_PARKING} 편하신 날짜를 말씀해 주시면 빈 시간을 찾아 예약을 도와드리겠습니다.`);
  } else if (!mentioned) {
    parts.push("편하신 날짜를 말씀해 주시면 빈 시간을 찾아 예약을 도와드리겠습니다.");
  }
  return parts.join("\n\n");
}
