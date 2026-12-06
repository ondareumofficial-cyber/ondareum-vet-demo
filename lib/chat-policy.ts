import { LIMITS } from "./constants";

export const CHAT_RATE_LIMIT = 15;
export const CHAT_RATE_WINDOW_MS = 60_000;
export const CHAT_TOO_LONG_REPLY = `문의는 ${LIMITS.message}자 이내로 보내 주세요.`;
export const CHAT_RATE_LIMIT_REPLY = "문의가 잠시 많습니다. 1분 정도 뒤에 다시 보내 주세요.";
