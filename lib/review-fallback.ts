import { ASSISTANT_SYSTEM_PROMPT, assistantUserPrompt, parseAssistantResult, scrubClinicCopy } from "./assistant";
import { CLINIC_HOURS, CLINIC_NAME, CLINIC_PARKING } from "./clinic-info";
import { generateGeminiReply } from "./gemini";

export function buildReviewFallback(text: string): { replies: [string, string]; promo: string } {
  const focus = text.replace(/\s+/g, " ").trim().slice(0, 42);
  const lead = focus ? `남겨 주신 “${focus}” 마음을 잘 읽었습니다. ` : "";
  const replies: [string, string] = [
    scrubClinicCopy(`${lead}${CLINIC_NAME}은 보호자님과 아이가 편안히 머무르시도록 더 살피겠습니다. 다음에 오시면 차분히 맞이하겠습니다.`),
    scrubClinicCopy(`따뜻한 후기 감사합니다. 둔산 본원에서 다시 편하게 들러 주세요. 일정은 채팅으로도 여쭤보시면 빈 시간을 안내해 드립니다.`),
  ];
  const promo = scrubClinicCopy(`${CLINIC_NAME}입니다. ${CLINIC_HOURS}. ${CLINIC_PARKING} #온다름동물병원 #대전동물병원 #둔산동물병원 #노령견케어`);
  return { replies, promo };
}

export async function generateReviewCopy(text: string): Promise<{ replies: [string, string]; promo: string }> {
  if (process.env.GEMINI_API_KEY) {
    try {
      const generated = await generateGeminiReply(ASSISTANT_SYSTEM_PROMPT, assistantUserPrompt(text), true);
      const parsed = parseAssistantResult(generated);
      if (parsed) return parsed;
    } catch {
      // Gemini 실패 시 규칙 기반 문장으로 이어 갑니다.
    }
  }
  return buildReviewFallback(text);
}
