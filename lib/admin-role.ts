export type AdminRole = "director" | "staff";

export function canDownloadCsv(role: AdminRole | null): boolean {
  return role === "director";
}

export function roleLabel(role: AdminRole): string {
  return role === "director" ? "원장님" : "데스크 직원";
}
