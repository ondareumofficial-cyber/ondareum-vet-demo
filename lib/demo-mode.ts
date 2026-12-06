export const DEMO_PASSWORD_HINT = "데모 비밀번호는 1234입니다. 5회 실패하면 5분간 잠깁니다.";

/** True unless NEXT_PUBLIC_DEMO_MODE is exactly "false". */
export function isDemoMode(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
}

export function showAdminLink(): boolean {
  return isDemoMode();
}

export function demoPasswordHint(): string | null {
  return isDemoMode() ? DEMO_PASSWORD_HINT : null;
}
