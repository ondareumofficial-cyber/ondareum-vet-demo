import { isDemoMode } from "./demo-mode";

export const DEMO_LOGIN_HINT = "대표님·원장님: 1234 / 직원: 0000";

export function demoLoginHint(): string | null {
  return isDemoMode() ? DEMO_LOGIN_HINT : null;
}
