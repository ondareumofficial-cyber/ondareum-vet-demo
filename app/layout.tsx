import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://ondareum-vet-demo-lyart.vercel.app"),
  title: "온다름 동물병원 24시 AI 상담 실장",
  description: "대전 온다름 동물병원의 24시 AI 상담 실장과 원장 관리 화면입니다.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
