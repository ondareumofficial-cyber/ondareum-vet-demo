import { resolveBizPreset } from "./biz-presets";
import { DIAGNOSIS_KO, detectReplyLang, type ReplyLang } from "./reply-lang";

export interface EmergencyTurn {
  role: "user" | "assistant";
  content: string;
}

const KEYWORDS = [
  /호흡\s*곤란/,
  /숨을\s*못\s*쉬/,
  /숨이\s*안\s*쉬/,
  /경련/,
  /발작/,
  /대량\s*출혈/,
  /피가\s*안\s*멈/,
  /피가\s*멈추지/,
  /의식\s*저하/,
  /의식이\s*없/,
  /의식\s*없/,
  /쓰러졌|쓰러짐|쓰러져/,
  /쇼크/,
  /이물질/,
  /독극물/,
  /초콜릿/,
  /양파/,
  /자일리톨/,
  /살충제/,
  /심한\s*흉통/,
  /흉통/,
  /can(?:no|')?t breathe|cannot breathe|difficulty breathing/i,
  /seizure|convulsion/i,
  /bleeding (?:won'?t|will not) stop|heavy bleeding/i,
  /unconscious|passed out/i,
  /collapsed/i,
  /\bshock\b/i,
  /poison|chocolate|\bonion\b|xylitol|pesticide/i,
  /severe chest pain/i,
  /呼吸困难|呼吸困難|喘不过气|喘不過氣/,
  /抽搐|痉挛|痙攣/,
  /大出血|血流不止/,
  /意识不清|意識不清|昏迷/,
  /昏倒|休克/,
  /中毒|巧克力|洋葱|洋蔥|木糖醇|杀虫剂|殺蟲劑/,
  /剧烈胸痛|劇烈胸痛/,
  /息ができない|呼吸困難/,
  /けいれん|痙攣/,
  /大量出血|血が止まらない/,
  /意識がない|意識不明/,
  /倒れた|ショック/,
  /中毒|チョコレート|玉ねぎ|キシリトール|殺虫剤/,
  /激しい胸痛/,
];

const SOFTEN =
  /집에서\s*지켜|내일\s*가|괜찮을|기다려\s*보|관찰해|지켜봐도|wait and see|tomorrow is fine|stay home|没事|明日でも大丈夫|様子を見/i;

const URGENCY = /지금|바로|응급|119|내원|immediately|right away|911|emergency|马上|馬上|すぐに|今すぐ/;

export function emergencyApplies(biz?: string): boolean {
  const key = resolveBizPreset(biz).key;
  return key === "vet" || key === "clinic";
}

export function detectsEmergency(text: string): boolean {
  return KEYWORDS.some((pattern) => pattern.test(text));
}

export function historyHasEmergency(messages: EmergencyTurn[], biz?: string): boolean {
  if (!emergencyApplies(biz)) return false;
  return messages.some((message) => message.role === "user" && detectsEmergency(message.content));
}

export function emergencyReply(biz: string | undefined, lang: ReplyLang = "ko"): string {
  const vet = resolveBizPreset(biz).key === "vet";
  if (lang === "en") {
    const action = vet
      ? "Go to the nearest 24-hour emergency veterinary hospital now."
      : "Call 911 now, or go to the nearest emergency room.";
    return `This may be an emergency. Do not wait at home. ${action} Our doctor will provide an accurate diagnosis and treatment plan after the exam.`;
  }
  if (lang === "ja") {
    const action = vet
      ? "今すぐ来院するか、移動が難しければ119または24時間の救急動物病院へ連絡してください。"
      : "今すぐ来院してください。緊急のときは119へ連絡してください。";
    return `救急の症状が疑われます。自宅で様子を見ないでください。${action}このチャットでは診断や処方はできません。\n${DIAGNOSIS_KO}`;
  }
  if (lang === "zh-Hant") {
    const action = vet ? "請立刻到院；若無法移動，請撥打119或前往24小時急診動物醫院。" : "請立刻到院。緊急時請撥打119。";
    return `這些症狀可能是急症。請不要在家觀察。${action}此對話不能做診斷或開藥。\n${DIAGNOSIS_KO}`;
  }
  if (lang === "zh-Hans") {
    const action = vet ? "请立刻到院；若无法移动，请拨打119或前往24小时急诊动物医院。" : "请立刻到院。紧急时请拨打119。";
    return `这些症状可能是急症。请不要在家观察。${action}此对话不能做诊断或开药。\n${DIAGNOSIS_KO}`;
  }
  if (vet) {
    return `응급 증상이 의심됩니다. 집에서 지켜보지 마시고 지금 바로 병원으로 오시거나, 이동이 어려우면 119 또는 24시 응급 동물병원에 연락해 주세요. ${DIAGNOSIS_KO}`;
  }
  return `응급 증상이 의심됩니다. 집에서 지켜보지 마시고 지금 바로 내원해 주세요. 위급하면 119에 연락해 주세요. ${DIAGNOSIS_KO}`;
}

export function emergencyReplyWithdraws(reply: string): boolean {
  return SOFTEN.test(reply) || !URGENCY.test(reply);
}

export function enforceEmergencyReply(reply: string, biz: string | undefined, latestUserText: string, uiLang: "ko" | "en" = "ko"): string {
  const preset = resolveBizPreset(biz);
  const lang = uiLang === "en" ? "en" : preset.multilingual ? detectReplyLang(latestUserText) : "ko";
  if (emergencyReplyWithdraws(reply)) return emergencyReply(preset.key, lang);
  if (uiLang === "en") {
    if (preset.medical && !reply.includes("Our doctor will provide an accurate diagnosis and treatment plan after the exam.")) {
      return `${reply.trim()} Our doctor will provide an accurate diagnosis and treatment plan after the exam.`;
    }
    return reply;
  }
  if (preset.medical && !reply.includes(DIAGNOSIS_KO)) return `${reply.trim()}\n${DIAGNOSIS_KO}`;
  return reply;
}

export function lockedEmergencyReply(messages: EmergencyTurn[], biz: string | undefined, latestUserText: string, uiLang: "ko" | "en" = "ko"): string | null {
  if (!historyHasEmergency(messages, biz)) return null;
  const preset = resolveBizPreset(biz);
  const lang = uiLang === "en" ? "en" : preset.multilingual ? detectReplyLang(latestUserText) : "ko";
  return emergencyReply(preset.key, lang);
}
