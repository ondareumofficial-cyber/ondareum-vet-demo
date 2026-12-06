"use client";

import { useState, useSyncExternalStore } from "react";
import { ADMIN_PASSWORD } from "@/lib/constants";
import { demoPasswordHint } from "@/lib/demo-mode";
import { getClock, getServerClock, lockRemainingMs, nextLockState, normalizeLock, subscribeClock, type LockState } from "@/lib/lockout";
import { readLockRaw, writeLockRaw } from "@/lib/sheet-store";

const EMPTY_LOCK: LockState = { fails: 0, lockedUntil: 0 };
let lockSnapshot = EMPTY_LOCK;
let lockReady = false;
const lockListeners = new Set<() => void>();

function subscribeLock(listener: () => void) {
  lockListeners.add(listener);
  return () => lockListeners.delete(listener);
}

function getLockSnapshot(): LockState {
  if (!lockReady && typeof window !== "undefined") {
    lockSnapshot = normalizeLock(readLockRaw(), getClock());
    lockReady = true;
  }
  return lockSnapshot;
}

export function PasswordGate({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const now = useSyncExternalStore(subscribeClock, getClock, getServerClock);
  const lock = useSyncExternalStore(subscribeLock, getLockSnapshot, () => EMPTY_LOCK);
  const currentNow = now || getClock();

  const remaining = lockRemainingMs(lock, currentNow);
  const locked = currentNow > 0 && remaining > 0;

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#F8FAFC] px-4">
      <form
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.06)] sm:p-8"
        onSubmit={(event) => {
          event.preventDefault();
          const current = getClock() || 1;
          if (lockRemainingMs(lock, current) > 0) return;
          const ok = password.trim() === ADMIN_PASSWORD;
          const next = nextLockState(lock, current, ok);
          lockSnapshot = next;
          lockReady = true;
          writeLockRaw(next);
          lockListeners.forEach((listener) => listener());
          if (ok) {
            setError("");
            onSuccess();
            return;
          }
          setError(next.lockedUntil > current ? "5회 실패하여 5분간 로그인할 수 없습니다." : "비밀번호가 올바르지 않습니다.");
        }}
      >
        <p className="text-sm font-medium text-[#0D9488]">온다름 AI 실장</p>
        <h1 className="mt-2 text-2xl font-semibold text-[#0F172A]">원장 관리자 로그인</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">{demoPasswordHint() ?? "5회 실패하면 5분간 잠깁니다."}</p>
        <label htmlFor="admin-password" className="mt-6 block text-sm font-medium text-slate-700">
          비밀번호
        </label>
        <input
          id="admin-password"
          type="password"
          autoComplete="current-password"
          autoFocus
          maxLength={32}
          disabled={locked}
          value={password}
          onChange={(event) => setPassword(event.target.value.slice(0, 32))}
          className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none ring-[#0D9488] focus:ring-2 disabled:bg-slate-100"
        />
        {locked ? <p className="mt-2 text-sm text-rose-600">잠금 해제까지 {Math.ceil(remaining / 1000)}초 남았습니다.</p> : null}
        {error && !locked ? <p className="mt-2 text-sm text-rose-600">{error}</p> : null}
        <button
          type="submit"
          disabled={locked}
          className="mt-5 w-full rounded-xl bg-[#0F172A] py-2.5 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          로그인
        </button>
      </form>
    </div>
  );
}
