import { Suspense } from "react";
import { ChatPage } from "@/components/chat/chat-page";
import { resolveBizPreset } from "@/lib/biz-presets";

function ChatFallback() {
  return (
    <main className="flex h-dvh items-center justify-center bg-[#f3faf6] text-sm text-slate-500">상담 화면을 준비하고 있습니다.</main>
  );
}

async function ChatHome({ searchParams }: { searchParams: Promise<{ biz?: string | string[] }> }) {
  const params = await searchParams;
  const raw = Array.isArray(params.biz) ? params.biz[0] : params.biz;
  return <ChatPage biz={resolveBizPreset(raw).key} />;
}

export default function HomePage({ searchParams }: { searchParams: Promise<{ biz?: string | string[] }> }) {
  return (
    <Suspense fallback={<ChatFallback />}>
      <ChatHome searchParams={searchParams} />
    </Suspense>
  );
}
