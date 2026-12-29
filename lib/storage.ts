import { DATA_EVENT, DEFAULT_HOSPITAL, EMPTY_FIELD, LIMITS, STORAGE_KEYS } from "./constants";
import { sortByNewest } from "./format";
import { createSeedConsultations } from "./seed";
import type {
  AwaitingField,
  ChatMessage,
  Consultation,
  ConsultationSource,
  ConsultationStatus,
  HospitalSettings,
} from "./types";

function cleanText(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "");
}

function asLimited(value: unknown, max: number, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = cleanText(value).trim().slice(0, max);
  return trimmed || fallback;
}

function asOptionalText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return cleanText(value).trim().slice(0, max);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStatus(value: unknown): value is ConsultationStatus {
  return value === "대기" || value === "상담중" || value === "예약완료";
}

function isSource(value: unknown): value is ConsultationSource {
  return value === "seed" || value === "chat";
}

function isAwaiting(value: unknown): value is AwaitingField {
  return value === "guardian" || value === "pet" || value === "date" || value === null;
}

function sanitizeMessage(value: unknown): ChatMessage | null {
  if (!isRecord(value)) return null;
  const id = asOptionalText(value.id, 80);
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(id)) return null;
  if (value.role !== "user" && value.role !== "assistant") return null;
  const content = asOptionalText(value.content, value.role === "assistant" ? LIMITS.reply : LIMITS.message);
  if (!content) return null;
  const createdAt = asOptionalText(value.createdAt, 40);
  if (Number.isNaN(new Date(createdAt).getTime())) return null;
  return { id, role: value.role, content, createdAt };
}

export function sanitizeConsultation(value: unknown): Consultation | null {
  if (!isRecord(value)) return null;
  const id = asOptionalText(value.id, 80);
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(id)) return null;
  const createdAt = asOptionalText(value.createdAt, 40);
  if (Number.isNaN(new Date(createdAt).getTime())) return null;
  if (!isStatus(value.status)) return null;
  const messages = Array.isArray(value.messages)
    ? value.messages
        .slice(-LIMITS.messages)
        .map((message) => sanitizeMessage(message))
        .filter((message): message is ChatMessage => message !== null)
    : [];
  return {
    id,
    createdAt: new Date(createdAt).toISOString(),
    guardianName: asLimited(value.guardianName, LIMITS.name, EMPTY_FIELD),
    petName: asLimited(value.petName, LIMITS.name, EMPTY_FIELD),
    petBreed: asLimited(value.petBreed, LIMITS.breed, EMPTY_FIELD),
    inquirySummary: asLimited(value.inquirySummary, LIMITS.summary, EMPTY_FIELD).replace(/\s+/g, " "),
    preferredDate: asLimited(value.preferredDate, LIMITS.date, EMPTY_FIELD),
    status: value.status,
    messages,
    source: isSource(value.source) ? value.source : "chat",
    awaiting: isAwaiting(value.awaiting) ? value.awaiting : null,
    memo: asOptionalText(value.memo, LIMITS.memo),
    photoCount: typeof value.photoCount === "number" && value.photoCount > 0 ? Math.min(3, Math.floor(value.photoCount)) : undefined,
    photoSummary: asOptionalText(value.photoSummary, 400) || undefined,
  };
}

export function sanitizeHospital(value: unknown): HospitalSettings {
  const source = isRecord(value) ? value : {};
  const phone = asLimited(source.phone, LIMITS.phone, DEFAULT_HOSPITAL.phone);
  return {
    name: asLimited(source.name, LIMITS.hospitalName, DEFAULT_HOSPITAL.name),
    phone: /^[0-9+\-()\s]{8,20}$/.test(phone) ? phone : DEFAULT_HOSPITAL.phone,
    address: asLimited(source.address, LIMITS.address, DEFAULT_HOSPITAL.address),
    weekdayHours: asLimited(source.weekdayHours, LIMITS.hours, DEFAULT_HOSPITAL.weekdayHours),
    saturdayHours: asLimited(source.saturdayHours, LIMITS.hours, DEFAULT_HOSPITAL.saturdayHours),
    sundayHours: asLimited(source.sundayHours, LIMITS.hours, DEFAULT_HOSPITAL.sundayHours),
    parking: asLimited(source.parking, LIMITS.parking, DEFAULT_HOSPITAL.parking),
    notice: asLimited(source.notice, LIMITS.notice, DEFAULT_HOSPITAL.notice),
  };
}

type ReadResult = { ok: true; value: string | null } | { ok: false };

function readRaw(key: string): ReadResult {
  try {
    if (typeof localStorage === "undefined") return { ok: false };
    const raw = localStorage.getItem(key);
    if (raw == null) return { ok: true, value: null };
    if (raw.length > LIMITS.storageChars) return { ok: false };
    return { ok: true, value: raw };
  } catch {
    return { ok: false };
  }
}

function writeRaw(key: string, value: string): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function notifyData(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(DATA_EVENT));
}

const SERVER_CONSULTATIONS: Consultation[] = [];
let consultationCache: { raw: string | null; items: Consultation[] } | null = null;

function rememberConsultations(raw: string | null, items: Consultation[]): Consultation[] {
  consultationCache = { raw, items };
  return items;
}

export function loadConsultations(): Consultation[] {
  const read = readRaw(STORAGE_KEYS.consultations);
  if (!read.ok) return rememberConsultations(consultationCache?.raw ?? null, consultationCache?.items ?? SERVER_CONSULTATIONS);
  if (read.value == null) {
    const seeded = sortByNewest(
      createSeedConsultations()
        .map((item) => sanitizeConsultation(item))
        .filter((item): item is Consultation => item !== null),
    );
    const raw = JSON.stringify(seeded);
    if (!writeRaw(STORAGE_KEYS.consultations, raw)) return seeded;
    return rememberConsultations(raw, seeded);
  }
  try {
    const parsed: unknown = JSON.parse(read.value);
    if (!Array.isArray(parsed)) return rememberConsultations(read.value, []);
    return rememberConsultations(
      read.value,
      sortByNewest(
        parsed
          .slice(0, LIMITS.consultations)
          .map((item) => sanitizeConsultation(item))
          .filter((item): item is Consultation => item !== null),
      ),
    );
  } catch {
    return rememberConsultations(read.value, []);
  }
}

export function getConsultationSnapshot(): Consultation[] {
  if (typeof localStorage === "undefined") return SERVER_CONSULTATIONS;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEYS.consultations);
  } catch {
    return consultationCache?.items ?? SERVER_CONSULTATIONS;
  }
  if (raw && raw.length > LIMITS.storageChars) return consultationCache?.items ?? SERVER_CONSULTATIONS;
  if (consultationCache && consultationCache.raw === raw) return consultationCache.items;
  return loadConsultations();
}

export function getServerConsultations(): Consultation[] {
  return SERVER_CONSULTATIONS;
}

export function saveConsultations(items: Consultation[]): Consultation[] | null {
  const clean = sortByNewest(
    items
      .slice(0, LIMITS.consultations)
      .map((item) => sanitizeConsultation(item))
      .filter((item): item is Consultation => item !== null),
  );
  const raw = JSON.stringify(clean);
  if (!writeRaw(STORAGE_KEYS.consultations, raw)) return null;
  const stored = rememberConsultations(raw, clean);
  notifyData();
  return stored;
}

export function upsertConsultation(item: Consultation): Consultation[] {
  const current = loadConsultations().filter((row) => row.id !== item.id);
  return saveConsultations([item, ...current]) ?? getConsultationSnapshot();
}

export function updateConsultationStatus(id: string, status: ConsultationStatus): Consultation[] {
  const next = loadConsultations().map((item) => (item.id === id ? { ...item, status } : item));
  return saveConsultations(next) ?? getConsultationSnapshot();
}

export function updateConsultationMemo(id: string, memo: string): Consultation[] {
  const next = loadConsultations().map((item) => (item.id === id ? { ...item, memo } : item));
  return saveConsultations(next) ?? getConsultationSnapshot();
}

export function loadHospitalSettings(): HospitalSettings {
  const read = readRaw(STORAGE_KEYS.hospital);
  if (!read.ok || read.value == null) return DEFAULT_HOSPITAL;
  try {
    return sanitizeHospital(JSON.parse(read.value) as unknown);
  } catch {
    return DEFAULT_HOSPITAL;
  }
}

let hospitalCache: { raw: string | null; value: HospitalSettings } | null = null;

export function getHospitalSnapshot(): HospitalSettings {
  if (typeof localStorage === "undefined") return DEFAULT_HOSPITAL;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEYS.hospital);
  } catch {
    return hospitalCache?.value ?? DEFAULT_HOSPITAL;
  }
  if (hospitalCache && hospitalCache.raw === raw) return hospitalCache.value;
  const value = loadHospitalSettings();
  hospitalCache = { raw, value };
  return value;
}

export function getServerHospitalSnapshot(): HospitalSettings {
  return DEFAULT_HOSPITAL;
}

export function saveHospitalSettings(settings: HospitalSettings): HospitalSettings {
  const clean = sanitizeHospital(settings);
  const raw = JSON.stringify(clean);
  if (writeRaw(STORAGE_KEYS.hospital, raw)) {
    hospitalCache = { raw, value: clean };
    notifyData();
  }
  return clean;
}

export function subscribeData(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onCustom = () => listener();
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith("ondareum.")) listener();
  };
  window.addEventListener(DATA_EVENT, onCustom);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(DATA_EVENT, onCustom);
    window.removeEventListener("storage", onStorage);
  };
}

const authListeners = new Set<() => void>();
let authValue = false;
let authLoaded = false;

export function subscribeAuth(listener: () => void): () => void {
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}

export function readAdminAuthed(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEYS.adminAuth) === "ok";
  } catch {
    return false;
  }
}

export function getAuthSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  if (!authLoaded) {
    authValue = readAdminAuthed();
    authLoaded = true;
  }
  return authValue;
}

export function getServerAuthSnapshot(): boolean {
  return false;
}

export function writeAdminAuthed(on: boolean): void {
  try {
    if (on) sessionStorage.setItem(STORAGE_KEYS.adminAuth, "ok");
    else sessionStorage.removeItem(STORAGE_KEYS.adminAuth);
  } catch {
    // 저장소를 쓸 수 없어도 화면 상태는 메모리에서 유지합니다.
  }
  authValue = on;
  authLoaded = true;
  authListeners.forEach((listener) => listener());
}

const sessionListeners = new Set<() => void>();
let sessionValue: string | null = null;
let sessionLoaded = false;

export function subscribeChatSession(listener: () => void): () => void {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

export function readChatSessionId(): string | null {
  try {
    const id = sessionStorage.getItem(STORAGE_KEYS.chatSession);
    if (!id || !/^[A-Za-z0-9_-]{4,80}$/.test(id)) return null;
    return id;
  } catch {
    return null;
  }
}

export function getChatSessionSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  if (!sessionLoaded) {
    sessionValue = readChatSessionId();
    sessionLoaded = true;
  }
  return sessionValue;
}

export function getServerChatSessionSnapshot(): string | null {
  return null;
}

export function writeChatSessionId(id: string): void {
  try {
    sessionStorage.setItem(STORAGE_KEYS.chatSession, id);
  } catch {
    // 세션 저장 실패 시 이번 화면의 대화만 유지합니다.
  }
  sessionValue = id;
  sessionLoaded = true;
  sessionListeners.forEach((listener) => listener());
}
