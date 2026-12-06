import type { HospitalSettings } from "./types";

export const EMPTY_FIELD = "미입력";

export const ADMIN_PASSWORD = "1234";

export const STORAGE_KEYS = {
  consultations: "ondareum.consultations.v1",
  hospital: "ondareum.hospital.v1",
  adminAuth: "ondareum.admin.auth.v1",
  chatSession: "ondareum.chat.session.v1",
} as const;

export const ADMIN_AUTH_VALUE = "ok";

export const DATA_EVENT = "ondareum:data";

export const LIMITS = {
  message: 300,
  assistantInput: 500,
  reply: 2000,
  summary: 120,
  name: 30,
  breed: 30,
  date: 40,
  hospitalName: 40,
  phone: 20,
  address: 120,
  hours: 40,
  parking: 80,
  notice: 300,
  memo: 300,
  messages: 40,
  consultations: 300,
  storageChars: 500_000,
} as const;

export const QUICK_QUESTIONS = [
  "진료시간 안내",
  "강아지 예방접종 문의",
  "중성화 수술 상담",
] as const;

export const DEFAULT_HOSPITAL: HospitalSettings = {
  name: "온다름 동물병원",
  phone: "042-719-2400",
  address: "대전광역시 서구 둔산로 100, 온다름타워 1층",
  weekdayHours: "09:00–20:00",
  saturdayHours: "09:00–18:00",
  sundayHours: "10:00–17:00",
  parking: "건물 지하주차장 2시간 무료 (둔산로 인근)",
  notice:
    "정기 진료·예방접종·수술은 위 예약을 권장합니다. 그 외 시간은 응급 진료이며, AI 상담은 24시간 가능합니다.",
};

export const WELCOME_MESSAGE =
  "안녕하세요. 온다름 동물병원 24시 AI 상담 실장입니다. 대전 서구 둔산 본원의 진료시간, 예방접종, 중성화 수술, 예약 안내를 도와드립니다. 아래 버튼을 누르거나 궁금한 점을 편하게 적어 주세요.";
