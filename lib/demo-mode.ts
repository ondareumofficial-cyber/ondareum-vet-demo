/** True unless NEXT_PUBLIC_DEMO_MODE is exactly "false". */
export function isDemoMode(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
}

export function showAdminLink(): boolean {
  return isDemoMode();
}
