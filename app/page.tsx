import type { Metadata } from "next";
import { Suspense } from "react";
import { ChatPage } from "@/components/chat/chat-page";
import { resolveBizPreset } from "@/lib/biz-presets";
import { resolveUiLang } from "@/lib/ui-lang";

function ChatFallback() {
  return (
    <main className="flex h-dvh items-center justify-center bg-[#f3faf6] text-sm text-slate-500">Loading the chat.</main>
  );
}

async function ChatHome({ searchParams }: { searchParams: Promise<{ biz?: string | string[]; lang?: string | string[] }> }) {
  const params = await searchParams;
  const raw = Array.isArray(params.biz) ? params.biz[0] : params.biz;
  return <ChatPage biz={resolveBizPreset(raw).key} lang={resolveUiLang(params.lang)} />;
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }): Promise<Metadata> {
  const lang = resolveUiLang((await searchParams).lang);
  return { title: lang === "en" ? "Ondareum appointment desk" : "온다름 동물병원 24시 AI 상담 실장" };
}

export default function HomePage({ searchParams }: { searchParams: Promise<{ biz?: string | string[]; lang?: string | string[] }> }) {
  return (
    <Suspense fallback={<ChatFallback />}>
      <ChatHome searchParams={searchParams} />
    </Suspense>
  );
}
