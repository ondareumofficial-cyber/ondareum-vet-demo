"use client";

import { useState } from "react";
import { LIMITS } from "@/lib/constants";

export function QuickEntryBar({ onSaved, lang = "ko" }: { onSaved: (message: string) => void; lang?: "ko" | "en" }) {
  const en = lang === "en";
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  return (
    <form
      className="rounded-2xl bg-white p-4 shadow-[0_8px_30px_rgba(15,23,42,0.06)]"
      onSubmit={(event) => {
        event.preventDefault();
        const draft = text.trim();
        if (!draft || pending) return;
        setPending(true);
        setError("");
        void fetch("/api/admin-assistant", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ mode: "quick-entry", text: draft }),
        })
          .then(async (response) => {
            const payload = (await response.json().catch(() => null)) as { message?: string; error?: string; record?: { name?: string; hopeDate?: string; summary?: string; memo?: string; phone?: string } } | null;
            if (!response.ok) {
              setError(payload?.error || "시트에 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
              return;
            }
            const record = payload?.record;
            const detail = record ? `${record.name} · ${record.phone} · ${record.hopeDate} · ${record.summary}${record.memo ? ` · 메모 ${record.memo}` : ""}` : "";
            onSaved(payload?.message ? `${payload.message}${detail ? ` (${detail})` : ""}` : "시트에 등록되었습니다.");
            setText("");
          })
          .catch(() => setError("요청을 보내지 못했습니다."))
          .finally(() => setPending(false));
      }}
    >
      <label htmlFor="quick-entry" className="text-sm font-medium text-[#0F172A]">
        {en ? "Quick booking entry" : "AI 빠른 예약 기입"}
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          id="quick-entry"
          value={text}
          maxLength={LIMITS.assistantInput}
          disabled={pending}
          placeholder={en ? "Example: Add a 3 PM cleaning tomorrow for Kim and note senior pet" : "AI 빠른 예약 기입 (예: 내일 오후 3시 김민수 님 스케일링 예약 추가하고 메모에 노령견 주의 적어줘)"}
          onChange={(event) => setText(event.target.value.slice(0, LIMITS.assistantInput))}
          className="min-h-11 flex-1 rounded-2xl border border-slate-200 px-4 text-sm outline-none ring-[#0D9488] focus:ring-2 disabled:bg-slate-50"
        />
        <button
          type="submit"
          disabled={pending || text.trim().length === 0}
          className="min-h-11 rounded-2xl border-2 border-[#0F172A] bg-white px-4 text-sm font-semibold text-[#0F172A] hover:bg-[#0F172A] hover:text-white disabled:cursor-not-allowed disabled:border-[#0F172A] disabled:bg-white disabled:text-[#0F172A] disabled:opacity-100"
        >
          {pending ? (en ? "Saving" : "등록 중") : en ? "Save to sheet" : "시트에 등록"}
        </button>
      </div>
      {error ? <p className="mt-2 text-sm text-rose-600">{error}</p> : null}
    </form>
  );
}
