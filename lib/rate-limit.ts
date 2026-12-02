const hits = new Map<string, number[]>();

export function allowRequest(ip: string, now: number, limit = 20, windowMs = 10 * 60 * 1000): boolean {
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

export function resetRateLimit(): void {
  hits.clear();
}
