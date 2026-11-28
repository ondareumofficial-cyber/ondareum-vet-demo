export const CONSULTATION_STATUSES = ["대기", "상담중", "예약완료"] as const;

export type ConsultationStatus = (typeof CONSULTATION_STATUSES)[number];

export type AwaitingField = "guardian" | "pet" | "date" | null;

export type ConsultationSource = "seed" | "chat";

export type AdminView = "dashboard" | "bookings" | "history" | "settings";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface Consultation {
  id: string;
  createdAt: string;
  guardianName: string;
  petName: string;
  petBreed: string;
  inquirySummary: string;
  preferredDate: string;
  status: ConsultationStatus;
  messages: ChatMessage[];
  source: ConsultationSource;
  awaiting: AwaitingField;
}

export interface HospitalSettings {
  name: string;
  phone: string;
  address: string;
  weekdayHours: string;
  saturdayHours: string;
  sundayHours: string;
  parking: string;
  notice: string;
}
