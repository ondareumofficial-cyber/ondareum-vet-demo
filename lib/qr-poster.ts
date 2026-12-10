import { CLINIC_HOURS, CLINIC_NAME } from "./clinic-info";

export const POSTER_WIDTH = 1240;
export const POSTER_HEIGHT = 1754;
export const POSTER_FILENAME = "ondareum-ai-reservation-qr.png";
export const POSTER_HEADLINE = "스마트폰 카메라로 비추시면 24시간 AI 실장이 빈 시간을 바로 추천해 드립니다";
export const POSTER_HOURS = CLINIC_HOURS;
export const POSTER_CLINIC_NAME = CLINIC_NAME;
const FALLBACK_ORIGIN = "https://ondareum-vet-demo-lyart.vercel.app";

export function reservationUrl(origin: string): string {
  const trimmed = origin.trim().replace(/\/+$/, "");
  const base = trimmed || FALLBACK_ORIGIN;
  return `${base}/`;
}

export function currentReservationUrl(): string {
  if (typeof window === "undefined" || !window.location?.origin) return reservationUrl(FALLBACK_ORIGIN);
  return reservationUrl(window.location.origin);
}
