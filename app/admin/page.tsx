import { Suspense } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { resolveBizPreset } from "@/lib/biz-presets";

function AdminFallback() {
  return (
    <div className="min-h-dvh bg-[#F8FAFC]">
      <p className="px-4 py-8 text-sm text-slate-500">관리 화면을 준비하고 있습니다.</p>
    </div>
  );
}

async function AdminHome({ searchParams }: { searchParams: Promise<{ biz?: string | string[] }> }) {
  const params = await searchParams;
  const raw = Array.isArray(params.biz) ? params.biz[0] : params.biz;
  return <AdminShell biz={resolveBizPreset(raw).key} />;
}

export default function AdminPage({ searchParams }: { searchParams: Promise<{ biz?: string | string[] }> }) {
  return (
    <Suspense fallback={<AdminFallback />}>
      <AdminHome searchParams={searchParams} />
    </Suspense>
  );
}
