export type UiLang = "ko" | "en";

export function resolveUiLang(value: unknown): UiLang {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "en" ? "en" : "ko";
}

export function hasHangul(text: string): boolean {
  return /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]/.test(text);
}

export const EN_DIAGNOSIS = "Our doctor will provide an accurate diagnosis and treatment plan after the exam.";

export const EN_AI_NOTICE_MEDICAL =
  "This chat is handled by an AI assistant that helps with clinic information and appointment requests. Any medical diagnosis or treatment is provided directly by our veterinarians and medical staff.";

export const EN_AI_NOTICE_GENERAL =
  "This chat is handled by an AI assistant that helps with business information and appointment requests. Service details are confirmed directly by our staff.";
