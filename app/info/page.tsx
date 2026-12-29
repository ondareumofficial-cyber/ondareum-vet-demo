import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { bizHref, presetStructuredData, resolveBizPreset } from "@/lib/biz-presets";
import { localizePreset } from "@/lib/en-presets";
import { resolveUiLang } from "@/lib/ui-lang";

type InfoProps = { searchParams: Promise<{ biz?: string | string[]; lang?: string | string[] }> };

function bizFrom(params: { biz?: string | string[]; lang?: string | string[] }) {
  return localizePreset(resolveBizPreset(Array.isArray(params.biz) ? params.biz[0] : params.biz), resolveUiLang(params.lang));
}

export async function generateMetadata({ searchParams }: InfoProps): Promise<Metadata> {
  const params = await searchParams;
  const lang = resolveUiLang(params.lang);
  const preset = bizFrom(params);
  const canonical = bizHref("/info", preset.key, lang);
  const title = lang === "en" ? `${preset.name} information` : `${preset.name} 공식 안내`;
  return {
    title,
    description: preset.metaDescription,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description: preset.metaDescription,
      url: canonical,
      type: "website",
      locale: lang === "en" ? "en_US" : "ko_KR",
    },
  };
}

async function InfoArticle({ searchParams }: InfoProps) {
  const params = await searchParams;
  const lang = resolveUiLang(params.lang);
  const preset = bizFrom(params);
  const data = presetStructuredData(preset);
  const en = lang === "en";
  return (
    <main className="min-h-dvh bg-[#F8FAFC] text-[#0F172A]">
      <script type="application/ld+json">{JSON.stringify(data)}</script>
      <article className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
        <p className="text-sm font-medium text-[#0D9488]">{en ? "Official information" : "공식 안내"}</p>
        <h1 className="mt-2 text-3xl font-semibold leading-snug">{preset.name}</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {en ? `${preset.intro} ${preset.area}.` : `${preset.area}에서 ${preset.intro}`}
        </p>
        <section className="mt-8 rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
          <h2 className="text-lg font-semibold">{en ? "Hours" : "운영시간"}</h2>
          <p className="mt-2 text-sm leading-7 text-slate-700">{preset.hoursText}</p>
        </section>
        <section className="mt-4 rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
          <h2 className="text-lg font-semibold">{en ? "Services and prices" : "주요 안내와 요금"}</h2>
          <p className="mt-2 text-sm leading-7 text-slate-700">{preset.servicesText}</p>
          <p className="mt-2 text-sm leading-7 text-slate-700">{preset.pricingText}</p>
        </section>
        <section className="mt-4 rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
          <h2 className="text-lg font-semibold">{en ? "Parking" : "주차 정보"}</h2>
          <p className="mt-2 text-sm leading-7 text-slate-700">{preset.parking}</p>
        </section>
        <section className="mt-4 rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
          <h2 className="text-lg font-semibold">{en ? "Common questions" : "자주 묻는 질문"}</h2>
          <dl className="mt-4 space-y-4">
            {preset.faqs.map((item) => (
              <div key={item.question}>
                <dt className="text-sm font-semibold">{item.question}</dt>
                <dd className="mt-1 text-sm leading-7 text-slate-700">{item.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
        <div className="mt-8">
          <Link href={bizHref("/", preset.key, lang)} className="inline-flex rounded-2xl bg-[#0D9488] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0F766E]">
            {en ? "Chat with the assistant and book an open time" : "24시간 AI 실장 실시간 상담 및 빈 시간 예약하기"}
          </Link>
        </div>
      </article>
    </main>
  );
}

export default function InfoPage({ searchParams }: InfoProps) {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-[#F8FAFC] px-4 py-10 text-sm text-slate-500">안내 페이지를 준비하고 있습니다.</main>}>
      <InfoArticle searchParams={searchParams} />
    </Suspense>
  );
}
