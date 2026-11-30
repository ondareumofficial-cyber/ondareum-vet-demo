import { addDays, formatPreferredDay, isValidDateParts, startOfDay } from "./format";

const BREEDS = [
  "코리안숏헤어",
  "골든리트리버",
  "래브라도리트리버",
  "웰시코기",
  "스코티시폴드",
  "러시안블루",
  "포메라니안",
  "토이푸들",
  "미니어처푸들",
  "비숑프리제",
  "말티즈",
  "치와와",
  "푸들",
  "진돗개",
  "페르시안",
  "닥스훈트",
  "비글",
  "스피츠",
  "믹스견",
  "리트리버",
  "시츄",
  "시추",
  "코기",
  "샴",
  "믹스",
].sort((a, b) => b.length - a.length);

const GUARDIAN_STOP = new Set([
  "안녕하세요",
  "안녕",
  "감사합니다",
  "고마워요",
  "알겠습니다",
  "네",
  "예",
  "응",
  "문의",
  "예약",
  "상담",
  "진료",
  "예방접종",
  "중성화",
]);

export interface ExtractOptions {
  now?: Date;
  eager?: boolean;
}

function normalizeText(text: string): string {
  return text.replace(/이번주/g, "이번 주").replace(/다음주/g, "다음 주").replace(/\s+/g, " ").trim();
}

function looksLikeQuestion(text: string): boolean {
  return /진료|예약|접종|백신|중성화|어디|비용|가격|응급|시간|문의|상담|병원|주차|주소|검진|어떻게|뭐예요|알려/.test(
    text,
  );
}

function stripCopula(token: string): string {
  if (token.endsWith("입니다")) return token.slice(0, -3);
  if (token.endsWith("이에요")) return token.slice(0, -3);
  if (token.endsWith("예요")) return token.slice(0, -2);
  if (token.endsWith("이요") && token.length > 3) return token.slice(0, -2);
  if (token.endsWith("요") && token.length > 2) return token.slice(0, -1);
  return token;
}

function withoutCopula(text: string): string {
  return text.replace(/[.!?~]+$/g, "").replace(/입니다|이에요|예요|이요/g, " ").replace(/\s+/g, " ").trim();
}

function acceptGuardian(name: string): string | null {
  if (!/^[가-힣]{2,5}$/.test(name) || GUARDIAN_STOP.has(name) || BREEDS.includes(name)) return null;
  return name;
}

export function extractGuardian(text: string, options?: { awaiting?: boolean }): string | null {
  const normalized = withoutCopula(normalizeText(text));
  if (!normalized) return null;

  const explicit = normalized.match(
    /(?:보호자|성함|제\s*이름은|저는)\s*[:은는]?\s*([가-힣]{2,5}?)(?:이고|이구요|요|[^가-힣]|$)/,
  );
  if (explicit) {
    const name = acceptGuardian(explicit[1]);
    if (name) return name;
  }

  if (looksLikeQuestion(normalized)) return null;

  if (/^[가-힣]{2,5}$/.test(normalized) && (options?.awaiting || text.trim() !== normalized)) {
    return acceptGuardian(normalized);
  }
  if (options?.awaiting && /^[가-힣]{2,5}$/.test(normalized)) return acceptGuardian(normalized);
  if (
    options?.awaiting &&
    !/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/.test(text) &&
    !extractPreferredDate(text, { eager: true }) &&
    /^[\p{L}\p{N}][\p{L}\p{N} .'_-]{1,39}$/u.test(normalized)
  ) {
    return normalized.slice(0, 40);
  }
  return null;
}

const PET_SKIP = new Set([
  "우리",
  "저희",
  "그리고",
  "오늘",
  "내일",
  "모레",
  "글피",
  "오전",
  "오후",
  "아침",
  "저녁",
  "낮",
  "보호자",
  "성함",
  "상담",
  "예약",
  "문의",
  "예방",
  "수술",
  "이름",
]);

export function extractPet(
  text: string,
  options?: { awaiting?: boolean; ignore?: string[] },
): { name: string; breed: string } | null {
  const normalized = normalizeText(text);
  if (!normalized) return null;
  const hinted = /(이름|아이|강아지|고양이|반려동물|품종|견종|묘종)/.test(normalized);
  const explicitName = /(이름|아이는|아이가)/.test(normalized);
  const breed = BREEDS.find((item) => normalized.includes(item)) ?? "";
  if (looksLikeQuestion(normalized) && !explicitName && !options?.awaiting) return null;
  if (!options?.awaiting && !hinted && !breed) return null;
  let rest = breed ? normalized.split(breed).join(" ") : normalized;
  const cue = rest.match(/(?:이름은|아이는|아이가|강아지는|고양이는|반려동물은|반려동물|강아지|고양이|이름|아이)/);
  if (cue && cue.index !== undefined) rest = rest.slice(cue.index + cue[0].length);
  const ignored = new Set(options?.ignore ?? []);
  const tokens = rest
    .split(/[\s,./]+/)
    .map((token) => stripParticle(stripCopula(token)))
    .filter((token) => /^[가-힣A-Za-z]{1,10}$/.test(token))
    .filter((token) => !GUARDIAN_STOP.has(token) && !PET_SKIP.has(token) && !BREEDS.includes(token))
    .filter((token) => !/(접종|문의|안내|수술|시간|예약|진료|예방)/.test(token))
    .filter((token) => !ignored.has(token));

  const name = tokens[0] ?? "";
  if (!name && !breed) return null;
  if (!name && !options?.awaiting && !hinted) return null;
  return { name, breed };
}

function stripParticle(token: string): string {
  return token.replace(/(은|는|가|을|를|와|과|의|도)$/u, "");
}

function meridiemOf(text: string): string | undefined {
  if (/(오전|아침)/.test(text)) return "오전";
  if (/(오후|저녁|낮)/.test(text)) return "오후";
  return undefined;
}

function weekdayDate(now: Date, target: number, scope: "this" | "next" | "any"): Date {
  const today = startOfDay(now);
  const day = today.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const thisMonday = addDays(today, mondayOffset);
  const weeksAhead = scope === "next" ? 1 : 0;
  const weekStart = addDays(thisMonday, weeksAhead * 7);
  const offset = target === 0 ? 6 : target - 1;
  let date = addDays(weekStart, offset);
  if (scope !== "next" && date < today) date = addDays(date, 7);
  return date;
}

export function extractPreferredDate(text: string, options?: ExtractOptions): string | null {
  const normalized = normalizeText(text);
  if (!normalized) return null;
  const now = options?.now ?? new Date();
  const eager = options?.eager ?? false;
  const bookingContext = eager || /예약|희망|날짜|내원|방문|갈게|갈께|부탁/.test(normalized);
  const meridiem = meridiemOf(normalized);

  const ymd = normalized.match(/(20\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/);
  if (ymd) {
    const date = isValidDateParts(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));
    return date ? formatPreferredDay(date, meridiem) : null;
  }

  const monthDay = normalized.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  if (monthDay) {
    let date = isValidDateParts(now.getFullYear(), Number(monthDay[1]), Number(monthDay[2]));
    if (!date) return null;
    if (date < startOfDay(now)) {
      date = isValidDateParts(now.getFullYear() + 1, Number(monthDay[1]), Number(monthDay[2]));
    }
    return date ? formatPreferredDay(date, meridiem) : null;
  }

  const slash = normalized.match(/(?:^|\s)(\d{1,2})[/.](\d{1,2})(?:일)?(?=$|\s)/);
  if (slash) {
    let date = isValidDateParts(now.getFullYear(), Number(slash[1]), Number(slash[2]));
    if (!date) return null;
    if (date < startOfDay(now)) {
      date = isValidDateParts(now.getFullYear() + 1, Number(slash[1]), Number(slash[2]));
    }
    return date ? formatPreferredDay(date, meridiem) : null;
  }

  if (normalized.includes("글피")) return formatPreferredDay(addDays(startOfDay(now), 3), meridiem);
  if (normalized.includes("모레")) return formatPreferredDay(addDays(startOfDay(now), 2), meridiem);
  if (normalized.includes("내일")) return formatPreferredDay(addDays(startOfDay(now), 1), meridiem);

  const weekday = normalized.match(/(이번\s*주|다음\s*주)?\s*([월화수목금토일])요일/);
  if (weekday) {
    const labels = ["일", "월", "화", "수", "목", "금", "토"];
    const target = labels.indexOf(weekday[2]);
    const scope = weekday[1]?.includes("다음") ? "next" : weekday[1]?.includes("이번") ? "this" : "any";
    return formatPreferredDay(weekdayDate(now, target, scope), meridiem);
  }

  if (normalized.includes("오늘") && bookingContext) {
    return formatPreferredDay(startOfDay(now), meridiem);
  }

  return null;
}
