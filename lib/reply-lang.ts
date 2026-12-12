export type ReplyLang = "ko" | "en" | "zh-Hans" | "zh-Hant" | "ja";

export const DIAGNOSIS_KO = "정확한 진단과 처방은 원장님 진료 후 안내해 드립니다";

const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]/;
const KANA = /[\u3040-\u30FF\u31F0-\u31FF]/;
const HAN = /[\u4E00-\u9FFF]/;
const LATIN = /[A-Za-z]/;
const HANT = /[請營時間預約價週門車點線國學這為與後開關禮樂髮體醫東廣萬對應過還裡麼樣機電話聯絡護業問]/;
const HANS = /[请问营业时间预约价周门车点线国学这为与后开关礼乐发体医东广万对应过还里么样机电话联络护业]/;

export function detectReplyLang(text: string): ReplyLang {
  if (HANGUL.test(text)) return "ko";
  if (KANA.test(text)) return "ja";
  if (HAN.test(text)) {
    const traditional = text.match(HANT)?.length ?? 0;
    const simplified = text.match(HANS)?.length ?? 0;
    return traditional > simplified ? "zh-Hant" : "zh-Hans";
  }
  if (LATIN.test(text)) return "en";
  return "ko";
}

export function sheetLangTag(lang: ReplyLang): "EN" | "ZH" | "JA" | null {
  if (lang === "en") return "EN";
  if (lang === "ja") return "JA";
  if (lang === "zh-Hans" || lang === "zh-Hant") return "ZH";
  return null;
}

export function asksMedicalAdvice(text: string): boolean {
  return /diagnos|prescri|medication|药方|處方|处方|诊断|診斷|診断|処方|薬/.test(text);
}

export function clinicDisclaimer(lang: Exclude<ReplyLang, "ko">): string {
  const translated = {
    en: "We cannot diagnose or prescribe in this chat. A clinician will explain after an in-person visit.",
    "zh-Hans": "此对话不能做诊断或开药。请到院后由医师说明。",
    "zh-Hant": "此對話不能做診斷或開藥。請到院後由醫師說明。",
    ja: "このチャットでは診断や処方はできません。来院後に医師がご案内します。",
  }[lang];
  return `${translated}\n${DIAGNOSIS_KO}`;
}

export const LANG_QUICK = [
  { label: "EN", text: "What are your hours, location, and prices?" },
  { label: "中文", text: "请问营业时间、地址和价格。" },
  { label: "日本語", text: "営業時間と場所、料金を教えてください。" },
] as const;

export interface LocalizedFacts {
  greeting: string;
  hours: string;
  location: string;
  price: string;
  unknown: string;
  slotIntro: string;
  slotEmpty: string;
  slotClosing: string;
  noMedical: string;
}

const FACTS: Record<"beauty" | "clinic", Record<Exclude<ReplyLang, "ko">, LocalizedFacts>> = {
  beauty: {
    en: {
      greeting: "Hello, this is Ondareum Skin & Esthetics in Doan, Daejeon. I can help with hours, prices, and open appointment times.",
      hours: "Hours: weekdays 10:00–20:00, Saturday 10:00–18:00, lunch 13:00–14:00. Closed Sunday and public holidays.",
      location: "We are in Doan, Yuseong-gu, Daejeon (대전광역시 유성구 도안). Three spots in front of the shop, plus nearby public parking.",
      price: "Hydration calming care 80,000 KRW, focused problem-skin care from 120,000 KRW, contour care from 150,000 KRW. The plan is adjusted after we see your skin. We do not diagnose or prescribe here.",
      unknown: "I can help with hours, prices, parking, and open times. Please tell me a date you prefer, or visit during opening hours.",
      slotIntro: "Here are some open times at Ondareum Skin & Esthetics:",
      slotEmpty: "Those times are already taken or outside opening hours.",
      slotClosing: "If you would like a different date or time besides these suggestions, please let us know.",
      noMedical: "I cannot diagnose or prescribe. Please book a visit and we will explain in person.",
    },
    "zh-Hans": {
      greeting: "您好，这里是大田道安 Ondareum 皮肤·美容（대전 도안 온다름 피부·에스테틱）。我可以介绍营业时间、价格和可预约时间。",
      hours: "营业时间：平日 10:00–20:00，周六 10:00–18:00，午休 13:00–14:00。周日和公休日休息。",
      location: "地址在大田广域市儒城区道安（대전광역시 유성구 도안）。店前有 3 个车位，附近也有公共停车场。",
      price: "补水舒缓护理 80,000 韩元，问题性肌肤护理 120,000 韩元起，轮廓护理 150,000 韩元起。会按皮肤状态调整，此处不做诊断或开药。",
      unknown: "我可以介绍时间、价格、停车和空档。请告诉我希望的日期，或在营业时间来店。",
      slotIntro: "以下是可以预约的时间：",
      slotEmpty: "这些时间已满或不在营业时间内。",
      slotClosing: "如果您希望预约其他日期或时间，请随时告诉我。",
      noMedical: "这里不能做诊断或开药。请预约到店后再说明。",
    },
    "zh-Hant": {
      greeting: "您好，這裡是大田道安 Ondareum 皮膚·美容（대전 도안 온다름 피부·에스테틱）。我可以介紹營業時間、價格和可預約時間。",
      hours: "營業時間：平日 10:00–20:00，週六 10:00–18:00，午休 13:00–14:00。週日和公休日休息。",
      location: "地址在大田廣域市儒城區道安（대전광역시 유성구 도안）。店前有 3 個車位，附近也有公共停車場。",
      price: "補水舒緩護理 80,000 韓元，問題性肌膚護理 120,000 韓元起，輪廓護理 150,000 韓元起。會按皮膚狀態調整，此處不做診斷或開藥。",
      unknown: "我可以介紹時間、價格、停車和空檔。請告訴我希望的日期，或在營業時間來店。",
      slotIntro: "以下是可以預約的時間：",
      slotEmpty: "這些時間已滿或不在營業時間內。",
      slotClosing: "如果您希望預約其他日期或時間，請隨時告訴我。",
      noMedical: "這裡不能做診斷或開藥。請預約到店後再說明。",
    },
    ja: {
      greeting: "こんにちは。大田道安のオンダウム皮膚・エステ（대전 도안 온다름 피부·에스테틱）です。営業時間、料金、空き時間をご案内します。",
      hours: "営業時間は平日 10:00–20:00、土曜 10:00–18:00、昼休み 13:00–14:00 です。日曜と祝日は休みです。",
      location: "大田広域市儒城区道安（대전광역시 유성구 도안）にあります。店舗前に 3 台、近くに公共駐車場があります。",
      price: "水分鎮静ケア 80,000 ウォン、問題肌集中ケア 120,000 ウォンから、輪郭ケア 150,000 ウォンからです。肌の状態を見て調整します。診断や処方はしません。",
      unknown: "営業時間、料金、駐車、空き時間をご案内できます。ご希望の日を教えていただくか、営業時間内にご来店ください。",
      slotIntro: "空いている時間のご提案です。",
      slotEmpty: "その時間は満席か、営業時間外です。",
      slotClosing: "ご提案した時間以外にご希望の日時がございましたら、お気軽にお知らせください。",
      noMedical: "診断や処方はできません。ご来店後にご案内しますので、ご予約ください。",
    },
  },
  clinic: {
    en: {
      greeting: "Hello, this is Ondareum Korean Medicine Clinic in Seo-gu, Daejeon. I can help with hours and visit times. We do not diagnose or prescribe in chat.",
      hours: "Hours: weekdays 09:00–19:00, Saturday 09:00–14:00, lunch 13:00–14:00. Closed Sunday and public holidays.",
      location: "We are in Seo-gu, Daejeon (대전광역시 서구). Underground parking is free for one hour.",
      price: "First consult 20,000 KRW. Chuna therapy from 50,000 KRW per visit. Pain care depends on the area and is explained after an in-person visit, not in chat.",
      unknown: "I can help with hours, fees, parking, and open visit times. Please tell me a date, or come during opening hours.",
      slotIntro: "Here are some open visit times:",
      slotEmpty: "Those times are already booked or outside clinic hours.",
      slotClosing: "If you would like a different date or time besides these suggestions, please let us know.",
      noMedical: "We cannot diagnose or prescribe in this chat.",
    },
    "zh-Hans": {
      greeting: "您好，这里是大田西区 Ondareum 韩医院（대전 서구 온다름 한의원·클리닉）。可以介绍时间和可预约时段。对话中不做诊断或开药。",
      hours: "诊疗时间：平日 09:00–19:00，周六 09:00–14:00，午休 13:00–14:00。周日和公休日休息。",
      location: "位于大田广域市西区（대전광역시 서구）。地下停车场 1 小时免费。",
      price: "初诊咨询 20,000 韩元，推拿每次 50,000 韩元起。疼痛护理按部位在面诊后说明，聊天中不开药。",
      unknown: "我可以介绍时间、费用、停车和空档。请告诉我希望的日期，或在诊疗时间来院。",
      slotIntro: "以下是可以预约的时间：",
      slotEmpty: "这些时间已满或不在诊疗时间内。",
      slotClosing: "如果您希望预约其他日期或时间，请随时告诉我。",
      noMedical: "此对话不能做诊断或开药。",
    },
    "zh-Hant": {
      greeting: "您好，這裡是大田西區 Ondareum 韓醫院（대전 서구 온다름 한의원·클리닉）。可以介紹時間和可預約時段。對話中不做診斷或開藥。",
      hours: "診療時間：平日 09:00–19:00，週六 09:00–14:00，午休 13:00–14:00。週日和公休日休息。",
      location: "位於大田廣域市西區（대전광역시 서구）。地下停車場 1 小時免費。",
      price: "初診諮詢 20,000 韓元，推拿每次 50,000 韓元起。疼痛照護按部位在面診後說明，聊天中不開藥。",
      unknown: "我可以介紹時間、費用、停車和空檔。請告訴我希望的日期，或在診療時間來院。",
      slotIntro: "以下是可以預約的時間：",
      slotEmpty: "這些時間已滿或不在診療時間內。",
      slotClosing: "如果您希望預約其他日期或時間，請隨時告訴我。",
      noMedical: "此對話不能做診斷或開藥。",
    },
    ja: {
      greeting: "こんにちは。大田西区のオンダウム韓医院（대전 서구 온다름 한의원·클리닉）です。診療時間と空き時間をご案内します。チャットでは診断や処方はしません。",
      hours: "診療時間は平日 09:00–19:00、土曜 09:00–14:00、昼休み 13:00–14:00 です。日曜と祝日は休みです。",
      location: "大田広域市西区（대전광역시 서구）にあります。地下駐車場は 1 時間無料です。",
      price: "初診相談 20,000 ウォン、推拿は 1 回 50,000 ウォンからです。痛みのケアは部位により来院後にご案内し、チャットでは処方しません。",
      unknown: "診療時間、費用、駐車、空き時間をご案内できます。ご希望の日を教えていただくか、診療時間内にご来院ください。",
      slotIntro: "空いている診療時間のご提案です。",
      slotEmpty: "その時間は予約済みか、診療時間外です。",
      slotClosing: "ご提案した時間以外にご希望の日時がございましたら、お気軽にお知らせください。",
      noMedical: "このチャットでは診断や処方はできません。",
    },
  },
};

export function localizedFacts(biz: "beauty" | "clinic", lang: Exclude<ReplyLang, "ko">): LocalizedFacts {
  return FACTS[biz][lang];
}

export function detectForeignIntents(text: string): { greeting: boolean; hours: boolean; location: boolean; price: boolean; booking: boolean } {
  return {
    greeting: /^(hi|hello|hey|good\s+(?:morning|afternoon|evening))\b|你好|您好|こんにちは|こんばんは|おはよう/i.test(text.trim()),
    hours: /hour|open|closing|营业|營業|営業|何時|几点|幾點/i.test(text),
    location: /where|address|location|parking|地址|在哪|停車|停车|住所|場所|どこ|駐車/i.test(text),
    price: /price|cost|how much|fee|多少|價格|价格|料金|いくら/i.test(text),
    booking: /book|appointment|available|free time|slot|预约|預約|空闲|空閒|有空|予約|空き|空いて/i.test(text),
  };
}

export type ForeignWhen = "today" | "tomorrow" | "saturday" | "week" | null;

export function foreignWhen(text: string): ForeignWhen {
  if (/tomorrow|明日|明天|明天/i.test(text)) return "tomorrow";
  if (/\btoday\b|今日|今天|今天/i.test(text)) return "today";
  if (/saturday|土曜|星期六|周六|週六/i.test(text)) return "saturday";
  if (/this week|book|appointment|available|予約|空き|预约|預約|空闲|空閒/i.test(text)) return "week";
  return null;
}

export function foreignPart(text: string): "any" | "am" | "pm" {
  const pm = /afternoon|\bpm\b|午後|下午/i.test(text);
  const am = /morning|\bam\b|午前|上午/i.test(text);
  if (pm && !am) return "pm";
  if (am && !pm) return "am";
  return "any";
}
