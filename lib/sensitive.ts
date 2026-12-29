const RRN = /(?<!\d)\d{6}\s*-\s*[1-4]\d{6}(?!\d)/;
const CARD = /(?<!\d)(?:\d[ -]?){13,19}(?!\d)/;
const BANK = /(?<!\d)\d{2,6}-\d{2,6}-\d{2,8}(?!\d)/;
const PHONE = /01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/;
const SSN = /(?<!\d)\d{3}[-\s]\d{2}[-\s]\d{4}(?!\d)/;

export function containsSensitiveData(text: string, lang: "ko" | "en" = "ko"): boolean {
  if (RRN.test(text)) return true;
  if (lang === "en" && SSN.test(text)) return true;
  const withoutPhones = text.replace(PHONE, " ");
  if (BANK.test(withoutPhones)) return true;
  const compact = withoutPhones.replace(/[ -]/g, "");
  if (CARD.test(withoutPhones)) {
    const digits = compact.match(/\d{13,19}/g) ?? [];
    if (digits.some((value) => !value.startsWith("01") && value.length >= 13 && value.length <= 16)) return true;
  }
  return false;
}

export const SENSITIVE_WARNING =
  "주민등록번호, 계좌번호, 카드번호는 채팅에 남기지 말아 주세요. 그 내용은 전달하거나 저장하지 않았습니다.";

export const SENSITIVE_WARNING_EN =
  "Please do not share a Social Security number, bank account number, or card number. That information was not sent or saved.";
