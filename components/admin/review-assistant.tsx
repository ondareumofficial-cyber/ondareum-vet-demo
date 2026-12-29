"use client";

import { useEffect, useState } from "react";
import { LIMITS } from "@/lib/constants";
import { containsSensitiveData, SENSITIVE_WARNING } from "@/lib/sensitive";

interface AssistantCopy {
  replies: [string, string];
  promo: string;
}

function readCopy(payload: unknown): AssistantCopy | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as { replies?: unknown; promo?: unknown };
  if (!Array.isArray(record.replies) || record.replies.length !== 2 || typeof record.promo !== "string") return null;
  if (typeof record.replies[0] !== "string" || typeof record.replies[1] !== "string") return null;
  if (!record.replies[0].trim() || !record.replies[1].trim() || !record.promo.trim()) return null;
  return { replies: [record.replies[0], record.replies[1]], promo: record.promo };
}

export function ReviewAssistant({ lang = "ko" }: { lang?: "ko" | "en" }) {
  const en = lang === "en";
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AssistantCopy | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 4000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy(id: string, value: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        throw new Error("clipboard");
      }
    } catch {
      try {
        const area = document.createElement("textarea");
        area.value = value;
        area.setAttribute("readonly", "true");
        area.style.position = "fixed";
        area.style.left = "-9999px";
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand("copy");
        area.remove();
        if (!ok) throw new Error("copy");
      } catch {
        setError("복사하지 못했습니다. 글을 길게 눌러 선택해 주세요.");
        return;
      }
    }
    setCopied(id);
    setError("");
  }

  async function submit() {
    const draft = text.trim();
    if (!draft || loading) return;
    if (containsSensitiveData(draft)) {
      setError(SENSITIVE_WARNING);
      setResult(null);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: draft }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = payload && typeof payload === "object" && typeof (payload as { error?: unknown }).error === "string" ? (payload as { error: string }).error : "다시 시도해 주세요.";
        setError(message);
        return;
      }
      const next = readCopy(payload);
      if (!next) {
        setError("응답 형식이 올바르지 않습니다. 다시 시도해 주세요.");
        return;
      }
      setResult(next);
    } catch {
      setError("요청을 보내지 못했습니다. 네트워크를 확인해 주세요.");
    } finally {
      setLoading(false);
    }
  }

  const cards = result
    ? [
        { id: "reply-1", title: "리뷰 답글 1", body: result.replies[0] },
        { id: "reply-2", title: "리뷰 답글 2", body: result.replies[1] },
        { id: "promo", title: "인스타그램·네이버 소식", body: result.promo },
      ]
    : [];

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.06)] sm:p-6">
      <h2 className="text-lg font-semibold text-[#0F172A]">{en ? "Review replies and promo" : "AI 리뷰 답글 & 홍보글 도우미"}</h2>
      <p className="mt-1 text-sm leading-6 text-slate-500">{en ? "Paste a review or a news keyword to draft two replies and one short promo post." : "보호자 리뷰나 소식 키워드를 넣으면 정중한 답글 2개와 짧은 홍보글 1개를 만듭니다."}</p>
      <label htmlFor="assistant-input" className="mt-4 block text-sm font-medium text-slate-700">
        {en ? "Review or keyword" : "리뷰 또는 키워드"}
      </label>
      <textarea
        id="assistant-input"
        value={text}
        maxLength={LIMITS.assistantInput}
        rows={5}
        disabled={loading}
        placeholder="예: 진료가 친절하고 설명이 자세했어요 / 예방접종 안내, 토요일 오전"
        onChange={(event) => setText(event.target.value.slice(0, LIMITS.assistantInput))}
        className="mt-2 w-full resize-y rounded-2xl border border-slate-200 px-4 py-3 text-sm leading-6 outline-none ring-[#0D9488] focus:ring-2 disabled:bg-slate-50"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-xs text-slate-400">
          {text.trim().length}/{LIMITS.assistantInput}
        </p>
        <button
          type="button"
          onClick={() => void submit()}
          disabled={loading || text.trim().length === 0}
          className="rounded-xl bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F766E] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {loading ? (en ? "Writing" : "작성 중입니다") : en ? "Draft replies and promo" : "답글과 홍보글 만들기"}
        </button>
      </div>
      {loading ? <p className="mt-3 text-sm text-slate-500">따뜻한 문장을 고르고 있습니다.</p> : null}
      {error ? <p className="mt-3 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
      {cards.length > 0 ? (
        <div className="mt-5 grid gap-3 lg:grid-cols-3">
          {cards.map((card) => (
            <article key={card.id} className="flex flex-col rounded-2xl border border-slate-100 bg-[#F8FAFC] p-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">{card.title}</h3>
                <button
                  type="button"
                  onClick={() => void copy(card.id, card.body)}
                  className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                >
                  {copied === card.id ? "복사됨" : "복사"}
                </button>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700 [overflow-wrap:anywhere]">{card.body}</p>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
