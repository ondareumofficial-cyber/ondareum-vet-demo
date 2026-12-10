import { LIMITS } from "./constants";

export const CHAT_RATE_LIMIT = 15;
export const CHAT_RATE_WINDOW_MS = 60_000;
export const CHAT_TOO_LONG_REPLY = `문의는 ${LIMITS.message}자 이내로 보내 주세요.`;
export const CHAT_RATE_LIMIT_REPLY = "문의가 잠시 많습니다. 1분 정도 뒤에 다시 보내 주세요.";
export const CHAT_OFFLINE_REPLY = "진료 안내가 필요하시면 희망 날짜를 남겨 주세요. 평일 09:30~19:00, 토요일 09:30~16:00이며 점심은 13:00~14:00입니다.";
