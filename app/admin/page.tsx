import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { resolveBizPreset } from "@/lib/biz-presets";
import { resolveUiLang } from "@/lib/ui-lang";

function AdminFallback() {
  return (
    <div className="min-h-dvh bg-[#F8FAFC]">
      <p className="px-4 py-8 text-sm text-slate-500">관리 화면을 준비하고 있습니다.</p>
    </div>
  );
}

async function AdminHome({ searchParams }: { searchParams: Promise<{ biz?: string | string[]; lang?: string | string[] }> }) {
  const params = await searchParams;
  const raw = Array.isArray(params.biz) ? params.biz[0] : params.biz;
  return <AdminShell biz={resolveBizPreset(raw).key} lang={resolveUiLang(params.lang)} />;
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }): Promise<Metadata> {
  const lang = resolveUiLang((await searchParams).lang);
  return { title: lang === "en" ? "Admin | Ondareum" : "관리자 | 온다름" };
}

export default function AdminPage({ searchParams }: { searchParams: Promise<{ biz?: string | string[]; lang?: string | string[] }> }) {
  return (
    <Suspense fallback={<AdminFallback />}>
      <AdminHome searchParams={searchParams} />
    </Suspense>
  );
}
