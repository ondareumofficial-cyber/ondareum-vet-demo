"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useChatSessionId, useClientReady, useConsultations } from "@/components/use-store";
import { applyUserMessage, createEmptyConsultation } from "@/lib/chatbot";
import { LIMITS, QUICK_QUESTIONS, WELCOME_MESSAGE } from "@/lib/constants";
import { getHospitalSnapshot, upsertConsultation, writeChatSessionId } from "@/lib/storage";

export function ChatPage() {
  const mounted = useClientReady();
  const sessionId = useChatSessionId();
  const items = useConsultations();
  const record = sessionId ? (items.find((item) => item.id === sessionId) ?? null) : null;
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const [hiddenId, setHiddenId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const scrollerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [record, typing]);

  function send(raw: string) {
    const text = raw.trim().slice(0, LIMITS.message);
    if (!text || typing || !mounted) return;
    const fresh = record ?? createEmptyConsultation();
    const full = applyUserMessage(fresh, text, getHospitalSnapshot());
    const assistantId = full.messages.at(-1)?.id ?? null;
    setHiddenId(assistantId);
    setTyping(true);
    setDraft("");
    setError("");
    writeChatSessionId(full.id);
    const saved = upsertConsultation(full);
    if (!saved.some((item) => item.id === full.id)) {
      setTyping(false);
      setHiddenId(null);
      setError("상담 내용을 저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.");
      return;
    }
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setHiddenId(null);
      setTyping(false);
      timerRef.current = null;
      inputRef.current?.focus();
    }, 800);
  }

  const messages = (record?.messages ?? []).filter((message) => message.id !== hiddenId);

  return (
    <div className="flex h-dvh flex-col bg-[#f3faf6] text-slate-900">
      <header className="shrink-0 border-b border-emerald-100 bg-white">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-base font-bold text-white">
              온
            </span>
            <div>
              <h1 className="text-base font-semibold leading-snug sm:text-lg">온다름 동물병원 24시 AI 상담 실장</h1>
              <p className="text-xs text-slate-500">대전 서구 둔산 · 병원 안내 데모</p>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
            실시간 응답
          </span>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col overflow-hidden bg-white sm:my-4 sm:rounded-3xl sm:border sm:border-emerald-100 sm:shadow-sm">
        <div ref={scrollerRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-5" aria-live="polite">
          <MessageBubble role="assistant" content={WELCOME_MESSAGE} />
          {messages.map((message) => (
            <MessageBubble key={message.id} role={message.role} content={message.content} />
          ))}
          {typing ? (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
                <span className="sr-only">실장님이 답변을 준비하고 있습니다</span>
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  <Dot />
                  <Dot delay="150ms" />
                  <Dot delay="300ms" />
                </span>
              </div>
            </div>
          ) : null}
        </div>

        <div className="shrink-0 border-t border-slate-100 bg-white px-4 py-3">
          <div className="mb-3 flex flex-wrap gap-2">
            {QUICK_QUESTIONS.map((question) => (
              <button
                key={question}
                type="button"
                onClick={() => send(question)}
                disabled={!mounted || typing}
                className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {question}
              </button>
            ))}
          </div>
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              send(draft);
            }}
          >
            <label htmlFor="chat-input" className="sr-only">
              상담 내용
            </label>
            <textarea
              ref={inputRef}
              id="chat-input"
              value={draft}
              maxLength={LIMITS.message}
              rows={1}
              disabled={!mounted || typing}
              placeholder="궁금한 점을 입력해 주세요"
              onChange={(event) => setDraft(event.target.value.slice(0, LIMITS.message))}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  send(draft);
                }
              }}
              className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-slate-200 px-4 py-2.5 text-sm outline-none ring-emerald-500 placeholder:text-slate-400 focus:ring-2 disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={!mounted || typing || draft.trim().length === 0}
              className="h-11 shrink-0 rounded-2xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-emerald-300"
            >
              보내기
            </button>
          </form>
          {error ? <p className="mt-2 text-xs text-rose-600">{error}</p> : null}
          <div className="mt-2 flex items-center justify-between gap-3 text-xs text-slate-500">
            <p>본 화면은 병원 안내 데모입니다. 응급이면 바로 전화해 주세요.</p>
            <Link href="/admin" className="shrink-0 font-medium text-emerald-700 underline-offset-2 hover:underline">
              관리자 페이지
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ role, content }: { role: "user" | "assistant"; content: string }) {
  const mine = role === "user";
  return (
    <div className={mine ? "flex justify-end" : "flex justify-start"}>
      <div
        className={
          mine
            ? "max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-emerald-600 px-4 py-3 text-sm leading-6 text-white [overflow-wrap:anywhere]"
            : "max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-800 shadow-sm [overflow-wrap:anywhere]"
        }
      >
        {content}
      </div>
    </div>
  );
}

function Dot({ delay = "0ms" }: { delay?: string }) {
  return <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-500" style={{ animationDelay: delay }} />;
}
