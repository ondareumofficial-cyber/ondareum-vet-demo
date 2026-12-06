const hits = new Map<string, number[]>();

function consume(key: string, now: number, limit: number, windowMs: number): { allowed: boolean; retryAfterSeconds: number } {
  const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    return { allowed: false, retryAfterSeconds };
  }
  recent.push(now);
  hits.set(key, recent);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function allowRequest(ip: string, now: number, limit = 20, windowMs = 10 * 60 * 1000): boolean {
  return consume(ip, now, limit, windowMs).allowed;
}

export function takeRateLimit(
  bucket: string,
  ip: string,
  now: number,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSeconds: number } {
  return consume(`${bucket}:${ip}`, now, limit, windowMs);
}

export function resetRateLimit(): void {
  hits.clear();
}
