import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "관리자 | 온다름",
  description: "온다름 매장 AI 상담과 예약 현황을 보는 관리 화면입니다.",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
