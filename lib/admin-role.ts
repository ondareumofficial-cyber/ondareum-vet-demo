export type AdminRole = "director" | "staff";

export const CONSOLE_TITLE = "매장 통합 운영 콘솔";
export const DIRECTOR_ONLY_LABEL = "대표님·원장님 전용";

export function canDownloadCsv(role: AdminRole | null): boolean {
  return role === "director";
}

export function roleLabel(role: AdminRole): string {
  return role === "director" ? "대표님/원장님" : "데스크 직원";
}

export function consoleSubtitle(role: AdminRole): string {
  return `${CONSOLE_TITLE} · ${roleLabel(role)}`;
}
