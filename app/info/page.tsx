import type { Metadata } from "next";
import Link from "next/link";
import { CLINIC_AREA, CLINIC_FAQS, CLINIC_HOURS, CLINIC_NAME, CLINIC_PARKING, CLINIC_SERVICES, clinicStructuredData } from "@/lib/clinic-info";

export const metadata: Metadata = {
  title: "대전 서구 둔산 본원 온다름 동물병원 공식 안내",
  description: "평일 09:30~19:00, 토요일 09:30~16:00, 점심 13:00~14:00, 일요일·공휴일 휴무. 백신, 중성화, 건강검진, 노령견 케어, 주차 안내.",
  alternates: { canonical: "/info" },
  robots: { index: true, follow: true },
  openGraph: {
    title: "대전 서구 둔산 본원 온다름 동물병원 공식 안내",
    description: "진료시간, 주요 진료, 주차, 예약 방법을 확인하세요.",
    url: "/info",
    type: "website",
    locale: "ko_KR",
  },
};

export default function InfoPage() {
  const data = clinicStructuredData();
  return (
    <main className="min-h-dvh bg-[#F8FAFC] text-[#0F172A]">
      <script type="application/ld+json">{JSON.stringify(data)}</script>
      <article className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
        <p className="text-sm font-medium text-[#0D9488]">공식 안내</p>
        <h1 className="mt-2 text-3xl font-semibold leading-snug">{CLINIC_NAME}</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">{CLINIC_AREA}에서 강아지와 고양이 진료 일정을 안내합니다.</p>
        <section className="mt-8 rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
          <h2 className="text-lg font-semibold">운영시간</h2>
          <p className="mt-2 text-sm leading-7 text-slate-700">{CLINIC_HOURS}</p>
        </section>
        <section className="mt-4 rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
          <h2 className="text-lg font-semibold">주요 진료 및 안내</h2>
          <p className="mt-2 text-sm leading-7 text-slate-700">{CLINIC_SERVICES}</p>
        </section>
        <section className="mt-4 rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
          <h2 className="text-lg font-semibold">주차 정보</h2>
          <p className="mt-2 text-sm leading-7 text-slate-700">{CLINIC_PARKING}</p>
        </section>
        <section className="mt-4 rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
          <h2 className="text-lg font-semibold">자주 묻는 질문</h2>
          <dl className="mt-4 space-y-4">
            {CLINIC_FAQS.map((item) => (
              <div key={item.question}>
                <dt className="text-sm font-semibold">{item.question}</dt>
                <dd className="mt-1 text-sm leading-7 text-slate-700">{item.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
        <div className="mt-8">
          <Link href="/" className="inline-flex rounded-2xl bg-[#0D9488] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0F766E]">
            24시간 AI 실장 실시간 상담 및 빈 시간 예약하기
          </Link>
        </div>
      </article>
    </main>
  );
}
