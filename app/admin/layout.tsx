import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "관리자 | 온다름 동물병원",
  description: "온다름 동물병원 AI 상담과 예약 현황을 보는 원장 관리 화면입니다.",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
