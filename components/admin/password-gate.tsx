"use client";

import { useState } from "react";
import { ADMIN_PASSWORD } from "@/lib/constants";

export function PasswordGate({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
      <form
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        onSubmit={(event) => {
          event.preventDefault();
          if (password.trim() === ADMIN_PASSWORD) {
            setError("");
            onSuccess();
            return;
          }
          setError("비밀번호가 올바르지 않습니다.");
        }}
      >
        <p className="text-sm font-medium text-emerald-700">온다름 동물병원</p>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">원장 관리자 로그인</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          AI 상담과 예약 현황은 이 브라우저에만 저장됩니다. 데모 비밀번호는 1234입니다.
        </p>
        <label htmlFor="admin-password" className="mt-6 block text-sm font-medium text-slate-700">
          비밀번호
        </label>
        <input
          id="admin-password"
          type="password"
          autoComplete="current-password"
          autoFocus
          maxLength={32}
          value={password}
          onChange={(event) => setPassword(event.target.value.slice(0, 32))}
          className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none ring-emerald-500 focus:ring-2"
        />
        {error ? <p className="mt-2 text-sm text-rose-600">{error}</p> : null}
        <button
          type="submit"
          className="mt-5 w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          로그인
        </button>
      </form>
    </div>
  );
}
