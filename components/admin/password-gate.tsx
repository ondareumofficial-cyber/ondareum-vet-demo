"use client";

import { useState } from "react";
import type { AdminRole } from "@/lib/admin-role";

export function PasswordGate({ hint, lang = "ko", onSuccess }: { hint: string | null; lang?: "ko" | "en"; onSuccess: (role: AdminRole) => void }) {
  const en = lang === "en";
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#F8FAFC] px-4">
      <form
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.06)] sm:p-8"
        onSubmit={(event) => {
          event.preventDefault();
          if (pending) return;
          setPending(true);
          setError("");
          void fetch("/api/admin-auth", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ password }),
          })
            .then(async (response) => {
              const payload = (await response.json().catch(() => null)) as { authenticated?: boolean; role?: AdminRole; error?: string } | null;
              if (!response.ok || !payload?.authenticated || (payload.role !== "director" && payload.role !== "staff")) {
                setError(en ? "That password is not correct." : payload?.error || "비밀번호가 올바르지 않습니다.");
                return;
              }
              onSuccess(payload.role);
            })
            .catch(() => setError(en ? "Could not send the login request." : "로그인 요청을 보내지 못했습니다."))
            .finally(() => setPending(false));
        }}
      >
        <p className="text-sm font-medium text-[#0D9488]">{en ? "Ondareum AI desk" : "온다름 AI 실장"}</p>
        <h1 className="mt-2 text-2xl font-semibold text-[#0F172A]">{en ? "Admin sign in" : "매장 관리자 로그인"}</h1>
        {hint ? <p className="mt-2 text-sm leading-6 text-slate-500">{hint}</p> : <p className="mt-2 text-sm leading-6 text-slate-500">{en ? "Five failed attempts locks sign-in for 5 minutes." : "5회 실패하면 5분간 잠깁니다."}</p>}
        <label htmlFor="admin-password" className="mt-6 block text-sm font-medium text-slate-700">
          {en ? "Password" : "대표님·원장님 비밀번호"}
        </label>
        <input
          id="admin-password"
          type="password"
          autoComplete="current-password"
          autoFocus
          maxLength={32}
          disabled={pending}
          value={password}
          onChange={(event) => setPassword(event.target.value.slice(0, 32))}
          className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none ring-[#0D9488] focus:ring-2 disabled:bg-slate-100"
        />
        {error ? <p className="mt-2 text-sm text-rose-600">{error}</p> : null}
        <button
          type="submit"
          disabled={pending || password.trim().length === 0}
          className="mt-5 w-full rounded-xl bg-[#0F172A] py-2.5 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          {pending ? (en ? "Checking" : "확인 중") : en ? "Sign in" : "로그인"}
        </button>
      </form>
    </div>
  );
}
