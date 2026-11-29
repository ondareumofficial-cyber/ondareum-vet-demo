export const LOCK_FAILS = 5;
export const LOCK_MS = 5 * 60 * 1000;

export interface LockState {
  fails: number;
  lockedUntil: number;
}

export function normalizeLock(value: unknown, now: number): LockState {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const fails = typeof record.fails === "number" && Number.isFinite(record.fails) ? Math.max(0, Math.min(20, Math.floor(record.fails))) : 0;
  const lockedUntil = typeof record.lockedUntil === "number" && Number.isFinite(record.lockedUntil) ? record.lockedUntil : 0;
  if (lockedUntil > 0 && lockedUntil <= now) return { fails: 0, lockedUntil: 0 };
  return { fails, lockedUntil };
}

export function nextLockState(state: LockState, now: number, passwordOk: boolean): LockState {
  const current = normalizeLock(state, now);
  if (current.lockedUntil > now) return current;
  if (passwordOk) return { fails: 0, lockedUntil: 0 };
  const fails = current.fails + 1;
  if (fails >= LOCK_FAILS) return { fails, lockedUntil: now + LOCK_MS };
  return { fails, lockedUntil: 0 };
}

export function lockRemainingMs(state: LockState, now: number): number {
  return Math.max(0, state.lockedUntil - now);
}

const clockListeners = new Set<() => void>();
let clock = 0;

if (typeof window !== "undefined") {
  clock = Date.now();
  window.setInterval(() => {
    clock = Date.now();
    clockListeners.forEach((listener) => listener());
  }, 1000);
}

export function subscribeClock(listener: () => void): () => void {
  clockListeners.add(listener);
  return () => clockListeners.delete(listener);
}

export function getClock(): number {
  return clock;
}

export function getServerClock(): number {
  return 0;
}
