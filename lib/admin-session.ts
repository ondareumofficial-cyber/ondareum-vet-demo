import { createHmac, timingSafeEqual } from "node:crypto";
import { demoLoginHint } from "./admin-hint";
import type { AdminRole } from "./admin-role";
import { clientIpFrom } from "./client-ip";
import { nextLockState, type LockState } from "./lockout";

export const ADMIN_COOKIE = "ondareum_admin";
const SESSION_MS = 12 * 60 * 60 * 1000;
const locks = new Map<string, LockState>();

function directorPassword(): string {
  return process.env.ADMIN_PASSWORD || "1234";
}

function staffPassword(): string {
  return process.env.STAFF_PASSWORD || "0000";
}

function sessionSecret(): string {
  const configured = process.env.ADMIN_SESSION_SECRET?.trim();
  if (configured) return configured;
  return createHmac("sha256", "ondareum-vet-demo.admin-session.v1").update(`${directorPassword()}|${staffPassword()}`).digest("hex");
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function passwordRole(password: string): AdminRole | null {
  if (safeEqual(password, directorPassword())) return "director";
  if (safeEqual(password, staffPassword())) return "staff";
  return null;
}

export function signSession(role: AdminRole, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ role, exp: now + SESSION_MS })).toString("base64url");
  const signature = createHmac("sha256", sessionSecret()).update(body).digest("base64url");
  return `${body}.${signature}`;
}

export function verifySession(token: string, now = Date.now()): { role: AdminRole } | null {
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expected = createHmac("sha256", sessionSecret()).update(body).digest("base64url");
  if (!safeEqual(signature, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as { role?: unknown; exp?: unknown };
    if ((payload.role !== "director" && payload.role !== "staff") || typeof payload.exp !== "number" || payload.exp <= now) return null;
    return { role: payload.role };
  } catch {
    return null;
  }
}

export function readRequestSession(request: Request, now = Date.now()): { role: AdminRole } | null {
  const header = request.headers.get("cookie") ?? "";
  const match = header.match(/(?:^|;\s*)ondareum_admin=([^;]+)/);
  if (!match?.[1]) return null;
  try {
    return verifySession(decodeURIComponent(match[1]), now);
  } catch {
    return null;
  }
}

export function cookieSecure(request: Request): boolean {
  if (request.headers.get("x-forwarded-proto") === "https") return true;
  return process.env.NODE_ENV === "production" && new URL(request.url).protocol === "https:";
}

export function sessionCookie(token: string, secure: boolean): string {
  const parts = [`${ADMIN_COOKIE}=${encodeURIComponent(token)}`, "HttpOnly", "SameSite=Lax", "Path=/", `Max-Age=${SESSION_MS / 1000}`];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function clearSessionCookie(secure: boolean): string {
  const parts = [`${ADMIN_COOKIE}=`, "HttpOnly", "SameSite=Lax", "Path=/", "Max-Age=0"];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function resetAdminLockout(): void {
  locks.clear();
}

export function loginAttempt(request: Request, password: string, now = Date.now()): { ok: true; role: AdminRole } | { ok: false; status: number; error: string } {
  const ip = clientIpFrom(request);
  const current = locks.get(ip) ?? { fails: 0, lockedUntil: 0 };
  if (current.lockedUntil > now) {
    return { ok: false, status: 429, error: "5회 실패하여 5분간 로그인할 수 없습니다." };
  }
  const role = passwordRole(password);
  const next = nextLockState(current, now, role !== null);
  locks.set(ip, next);
  if (!role) {
    return { ok: false, status: next.lockedUntil > now ? 429 : 401, error: next.lockedUntil > now ? "5회 실패하여 5분간 로그인할 수 없습니다." : "비밀번호가 올바르지 않습니다." };
  }
  return { ok: true, role };
}

export function authPayload(role: AdminRole | null): { authenticated: boolean; role: AdminRole | null; hint: string | null } {
  return { authenticated: role !== null, role, hint: demoLoginHint() };
}
