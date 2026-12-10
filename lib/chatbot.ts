import { resolveBizPreset } from "./biz-presets";
import { EMPTY_FIELD, LIMITS } from "./constants";
import { extractGuardian, extractPet, extractPreferredDate } from "./extract";
import type { AwaitingField, ChatMessage, Consultation, HospitalSettings } from "./types";

type Intent =
  | "emergency"
  | "neuter"
  | "vaccine"
  | "checkup"
  | "price"
  | "hours"
  | "location"
  | "booking"
  | "fallback";

export function consultationMatchesBiz(id: string, biz: string): boolean {
  const key = resolveBizPreset(biz).key;
  if (id.startsWith(`chat-${key}-`)) return true;
  return key === "vet" && /^chat-[0-9a-f]{8}-/i.test(id);
}

export function createEmptyConsultation(now = new Date(), biz = "vet"): Consultation {
  const key = resolveBizPreset(biz).key;
  return {
    id: `chat-${key}-${crypto.randomUUID()}`,
    createdAt: now.toISOString(),
    guardianName: EMPTY_FIELD,
    petName: EMPTY_FIELD,
    petBreed: EMPTY_FIELD,
    inquirySummary: EMPTY_FIELD,
    preferredDate: EMPTY_FIELD,
    status: "상담중",
    messages: [],
    source: "chat",
    awaiting: null,
    memo: "",
  };
}

function detectIntent(text: string): Intent {
  if (/응급|경련|호흡곤란|숨을\s*못|의식|중독|초콜릿|포도|혈변|피를\s*토|쓰러|교통사고|이물/.test(text)) {
    return "emergency";
  }
  if (/중성화|불임\s*수술/.test(text)) return "neuter";
  if (/예방접종|백신|접종|광견병|항체가|DHPPL|종합백신/.test(text)) return "vaccine";
  if (/검진|혈액검사/.test(text)) return "checkup";
  if (/비용|가격|얼마|수가/.test(text)) return "price";
  if (/진료\s*시간|진료시간|영업|휴무|휴진|몇\s*시|야간|24\s*시|문\s*여/.test(text)) return "hours";
  if (/어디|주소|위치|오시는|주차|길\s*찾/.test(text)) return "location";
  if (/예약|접수/.test(text)) return "booking";
  return "fallback";
}

function speciesOf(text: string): "cat" | "dog" | "either" {
  const cat = /고양이|반려묘|냥/.test(text);
  const dog = /강아지|반려견|멍/.test(text);
  if (cat && !dog) return "cat";
  if (dog && !cat) return "dog";
  return "either";
}

function vaccineAnswer(species: "cat" | "dog" | "either", phone: string): string {
  const dog = [
    "강아지 예방접종은 아이마다 달라서, 아래는 일반적으로 안내하는 일정입니다.",
    "",
    "1. 종합백신(DHPPL): 생후 6–8주에 1차, 이후 2–3주 간격으로 추가. 보통 3–5회입니다.",
    "2. 켄넬코프: 종합 일정에 맞춰 1–2회 상담합니다.",
    "3. 광견병: 생후 3개월 이후 1회, 추가 접종은 생활 환경과 항체 역가를 보고 정합니다.",
    "4. 접종을 마친 뒤 2–4주 정도에 항체가 검사를 권합니다.",
    "5. 접종 당일 발열, 설사, 식욕부진이 있으면 일정을 미루는 편이 안전합니다.",
  ].join("\n");
  const cat =
    "고양이 예방접종은 종합백신(허피스, 칼리시, 파보)을 생후 8주 전후에 시작하고 3–4주 간격으로 보통 3회 진행합니다. 광견병은 생활 환경에 따라 수의사와 여부를 정하고, 컨디션이 좋지 않은 날에는 접종을 미룹니다.";
  const body = species === "cat" ? cat : species === "dog" ? dog : `${dog}\n\n${cat}`;
  return `${body}\n\n정확한 차수와 비용은 접종 수첩을 보고 수의사가 정합니다. 확정 진료가 아니니 이상 증상이 있으면 ${phone} 로 먼저 전화해 주세요.`;
}

function answerFor(intent: Intent, text: string, settings: HospitalSettings): string {
  const phone = settings.phone;
  switch (intent) {
    case "emergency":
      return `지금 말씀하신 내용은 응급일 수 있습니다. 집에서 약이나 음식, 물을 주거나 구토를 유도하지 마시고, 바로 ${phone} 로 전화하시거나 ${settings.name}으로 와 주세요. 이 채팅은 병원 안내 데모라 응급 처치를 대신하지 않습니다.`;
    case "hours":
      return [
        `${settings.name}은 대전에서 24시간 응급 진료를 하는 동물병원입니다. AI 상담은 언제나 이어서 답합니다.`,
        "",
        "일반·예약 진료",
        `- 평일 ${settings.weekdayHours}`,
        `- 토요일 ${settings.saturdayHours}`,
        `- 일요일·공휴일 ${settings.sundayHours}`,
        "",
        `예약 시간 밖에는 응급 환자 위주로 봅니다. 오시기 전에 ${phone} 로 한번 확인해 주세요.`,
        `주소: ${settings.address}`,
        `주차: ${settings.parking}`,
        settings.notice,
      ].join("\n");
    case "location":
      return `${settings.name} 위치는 ${settings.address} 입니다. ${settings.parking}. 대전 서구청·둔산 방면으로 오시면 됩니다. 길이 헷갈리시면 ${phone} 로 전화해 주세요.`;
    case "vaccine":
      return vaccineAnswer(speciesOf(text), phone);
    case "neuter":
      return [
        "중성화 수술은 품종, 성별, 나이, 건강 상태에 따라 시기가 달라집니다.",
        "",
        "- 강아지 수컷은 대개 생후 6–12개월 전후, 암컷은 첫 발정 전인 6–8개월 전후를 많이 상담합니다.",
        "- 고양이는 암수 모두 생후 5–6개월 전후를 흔히 권합니다.",
        "- 수술 전 혈액검사로 마취 가능 여부를 확인합니다.",
        "- 수술 전 8–12시간은 금식하고, 물은 예약 안내에 따라 주세요.",
        "- 소형견·고양이는 당일 퇴원이 많지만 컨디션에 따라 1박할 수 있습니다.",
        "- 발정 중, 임신, 노령, 기저질환이 있으면 날짜를 확정하기 전에 수의사 상담이 필요합니다.",
        "",
        `비용은 체중과 검사 항목에 따라 달라 내원 상담으로 안내합니다. 전화는 ${phone} 입니다. 이 내용은 일반적인 설명이며 확정된 수술 계획이 아닙니다.`,
      ].join("\n");
    case "checkup":
      return `건강검진은 문진, 신체검사, 혈액검사로 시작하고 나이와 증상에 따라 영상 검사를 더합니다. 7세 이상은 정기 검진을 권합니다. 금식이 필요한 항목이 있어 예약 후에 안내드립니다. 문의 ${phone}.`;
    case "price":
      return `예방접종, 중성화, 검진 비용은 체중·검사 항목·마취 등급에 따라 달라 고정 금액으로 적어 두지 않습니다. ${phone} 로 전화하시거나 희망 날짜를 남겨 주시면 상담 접수로 연결해 드립니다.`;
    case "booking":
      return `예약 접수를 도와드리겠습니다. 희망 날짜와 오전·오후, 보호자 성함, 반려동물 이름을 알려 주세요. 채팅 접수는 대기 목록에 올라가고, 확정은 ${settings.name}에서 ${phone} 로 다시 안내드립니다.`;
    default:
      return `문의 잘 받았습니다. 지금은 진료시간, 예방접종, 중성화, 건강검진, 오시는 길, 예약 안내를 중심으로 답하고 있습니다. 더 정확한 상담은 ${phone} 로 전화하시거나 보호자 성함, 반려동물 이름, 희망 날짜를 남겨 주세요.`;
  }
}

function acknowledge(input: { guardian?: string; pet?: string; breed?: string; date?: string }): string {
  const bits: string[] = [];
  if (input.guardian) bits.push(`${input.guardian} 보호자님으로 기록했습니다`);
  if (input.pet || input.breed) {
    const who = input.pet || "이름 확인 전";
    const breed = input.breed ? ` (${input.breed})` : "";
    bits.push(`반려동물은 ${who}${breed}`);
  }
  if (input.date) bits.push(`희망일은 ${input.date}`);
  if (!bits.length) return "";
  return `${bits.join(", ")}.`;
}

function hasPhone(item: Consultation): boolean {
  return item.messages.some((message) => message.role === "user" && /01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/.test(message.content));
}

function followUp(item: Consultation, intent: Intent, latestText = ""): string {
  const phoneKnown = hasPhone(item) || /01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/.test(latestText);
  if (intent === "emergency") return "";
  if (item.guardianName === EMPTY_FIELD) {
    return "상담 창구에 남겨 드리려면 보호자 성함을 알려 주세요. 예: 김서연";
  }
  if (item.petName === EMPTY_FIELD) {
    return `${item.guardianName} 보호자님, 반려동물 이름과 품종을 알려 주시면 기록에 함께 남기겠습니다. 예: 콩이, 말티즈`;
  }
  if (!phoneKnown) {
    return "연락받을 휴대폰 번호를 알려 주세요. 예: 010-1234-5678";
  }
  if (item.preferredDate === EMPTY_FIELD && intent !== "location") {
    return "희망 예약일이 있으면 말씀해 주세요. 예: 12월 3일 오전, 내일, 다음 주 월요일";
  }
  return "추가로 궁금한 점이 있으시면 이어서 적어 주세요. 예약 확정은 병원에서 전화로 안내드립니다.";
}

function nextAwaiting(item: Consultation, intent: Intent): AwaitingField {
  if (intent === "emergency") return null;
  if (item.guardianName === EMPTY_FIELD) return "guardian";
  if (item.petName === EMPTY_FIELD) return "pet";
  if (item.preferredDate === EMPTY_FIELD && intent !== "location") return "date";
  return null;
}

export function applyUserMessage(
  current: Consultation,
  rawText: string,
  settings: HospitalSettings,
  now = new Date(),
): Consultation {
  const text = rawText.trim().slice(0, LIMITS.message);
  if (!text) return current;

  const intent = detectIntent(text);
  const date = extractPreferredDate(text, { now, eager: current.awaiting === "date" });
  const guardian = extractGuardian(text, { awaiting: current.awaiting === "guardian" && !date });
  const pet = extractPet(text, {
    awaiting: current.awaiting === "pet" && !date,
    ignore: guardian ? [guardian] : current.guardianName !== EMPTY_FIELD ? [current.guardianName] : [],
  });

  const guardianName = guardian ?? current.guardianName;
  const petName = pet?.name ? pet.name : current.petName;
  const petBreed = pet?.breed ? pet.breed : current.petBreed;
  const preferredDate = date ?? current.preferredDate;
  const bareIdentity =
    intent === "fallback" && !date && text.replace(/\s+/g, "").length <= 16 && Boolean(guardian || pet?.name);
  const inquirySummary =
    current.inquirySummary === EMPTY_FIELD && !bareIdentity
      ? text.replace(/\s+/g, " ").slice(0, LIMITS.summary)
      : current.inquirySummary;
  const status =
    date && current.preferredDate === EMPTY_FIELD && current.status === "상담중" ? "대기" : current.status;

  const drafted: Consultation = {
    ...current,
    guardianName,
    petName,
    petBreed,
    preferredDate,
    inquirySummary,
    status,
  };
  const profileOnly = intent === "fallback" && Boolean(guardian || pet?.name || pet?.breed || date);
  const reply = [acknowledge({ guardian: guardian ?? undefined, pet: pet?.name || undefined, breed: pet?.breed || undefined, date: date ?? undefined }), profileOnly ? "" : answerFor(intent, text, settings), followUp(drafted, intent, text)]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, LIMITS.reply);
  const createdAt = now.toISOString();
  const userMessage: ChatMessage = { id: `m-${crypto.randomUUID()}`, role: "user", content: text, createdAt };
  const assistantMessage: ChatMessage = {
    id: `m-${crypto.randomUUID()}`,
    role: "assistant",
    content: reply,
    createdAt,
  };
  const messages = [...current.messages, userMessage, assistantMessage].slice(-LIMITS.messages);

  return {
    ...drafted,
    messages,
    awaiting: nextAwaiting(drafted, intent),
  };
}
