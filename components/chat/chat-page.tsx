"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useChatSessionId, useClientReady, useConsultations } from "@/components/use-store";
import { applyUserMessage, consultationMatchesBiz, createEmptyConsultation } from "@/lib/chatbot";
import { CHAT_OFFLINE_REPLY, CHAT_RATE_LIMIT_REPLY } from "@/lib/chat-policy";
import { bizHref, resolveBizPreset } from "@/lib/biz-presets";
import { localizePreset } from "@/lib/en-presets";
import { EN_AI_NOTICE_GENERAL, EN_AI_NOTICE_MEDICAL, type UiLang } from "@/lib/ui-lang";
import { SENSITIVE_WARNING_EN } from "@/lib/sensitive";
import { detectsEmergency, emergencyApplies, historyHasEmergency } from "@/lib/emergency";
import { PHOTO_MAX_COUNT } from "@/lib/photo-intake";
import { detectReplyLang, LANG_QUICK } from "@/lib/reply-lang";
import { LIMITS } from "@/lib/constants";
import { showAdminLink } from "@/lib/demo-mode";
import { containsSensitiveData, SENSITIVE_WARNING } from "@/lib/sensitive";
import { buildVetReservationPayload, shouldSubmitConsultation } from "@/lib/sheet";
import { markConsultationSent, markSubmissionAttempt, submissionWaitMs, wasConsultationSent } from "@/lib/sheet-store";
import { getHospitalSnapshot, upsertConsultation, writeChatSessionId } from "@/lib/storage";
import type { Consultation } from "@/lib/types";

export function ChatPage({ biz = "vet", lang = "ko" }: { biz?: string; lang?: UiLang }) {
  const preset = localizePreset(resolveBizPreset(biz), lang);
  const en = lang === "en";
  const mounted = useClientReady();
  const sessionId = useChatSessionId();
  const items = useConsultations();
  const storedRecord = sessionId ? (items.find((item) => item.id === sessionId) ?? null) : null;
  const record = storedRecord && consultationMatchesBiz(storedRecord.id, preset.key) ? storedRecord : null;
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const [hiddenId, setHiddenId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [sheetNotice, setSheetNotice] = useState("");
  const [sheetError, setSheetError] = useState("");
  const [sheetWait, setSheetWait] = useState(0);
  const [sheetSending, setSheetSending] = useState(false);
  const [emergency, setEmergency] = useState(false);
  const [visitOpen, setVisitOpen] = useState(false);
  const [photos, setPhotos] = useState<File[]>([]);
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
  }, [record, typing, sheetNotice]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const syncInset = () => {
      const overlap = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      setKeyboardInset(overlap);
    };
    viewport.addEventListener("resize", syncInset);
    viewport.addEventListener("scroll", syncInset);
    return () => {
      viewport.removeEventListener("resize", syncInset);
      viewport.removeEventListener("scroll", syncInset);
    };
  }, []);

  async function deliver(item: Consultation) {
    if (!shouldSubmitConsultation(item) || wasConsultationSent(item.id) || sheetSending) return;
    const wait = submissionWaitMs();
    if (wait > 0) {
      setSheetWait(wait);
      setSheetError("잠시 후 다시 보낼 수 있습니다.");
      setSheetNotice("");
      return;
    }
    setSheetSending(true);
    setSheetError("");
    setSheetNotice("");
    markSubmissionAttempt();
    setSheetWait(10_000);
    try {
      const response = await fetch("/api/sheet", {
        method: "POST",
        headers: { "content-type": "text/plain;charset=utf-8" },
        body: JSON.stringify(buildVetReservationPayload(item, preset.key, en ? "en" : preset.multilingual ? detectReplyLang([...item.messages].reverse().find((message) => message.role === "user")?.content ?? "") : "ko")),
      });
      const payload: unknown = await response.json().catch(() => null);
      const saved = payload && typeof payload === "object" && (payload as { status?: string }).status === "saved";
      if (!response.ok || !saved) throw new Error("sheet");
      markConsultationSent(item.id);
      setSheetNotice(en ? "Your request was received. We will contact you shortly." : preset.medical ? "접수가 완료되었습니다. 원장님 확인 후 빠르게 연락드리겠습니다" : "접수가 완료되었습니다. 확인 후 빠르게 연락드리겠습니다.");
      setSheetError("");
    } catch {
      setSheetNotice("");
      setSheetError(en ? "We could not send the request. Please try again shortly." : "시트에 전달하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSheetSending(false);
    }
  }

  useEffect(() => {
    if (sheetWait <= 0) return;
    const timer = window.setTimeout(() => setSheetWait((value) => Math.max(0, value - 1000)), 1000);
    return () => window.clearTimeout(timer);
  }, [sheetWait]);

  async function completeWithGemini(item: Consultation, previousPreferred: string) {
    const history = item.messages.slice(0, -1).map((message) => ({ role: message.role, content: message.content }));
    let reply = CHAT_OFFLINE_REPLY;
    let acceptedSlot: string | null = null;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: history, biz: preset.key, lang }),
      });
      const payload = (await response.json().catch(() => null)) as { reply?: string; acceptedSlot?: string | null; blocked?: boolean; emergency?: boolean } | null;
      if (payload?.emergency) setEmergency(true);
      if (response.status === 429) reply = en ? "We are getting a lot of messages. Please try again in a minute." : payload?.reply || CHAT_RATE_LIMIT_REPLY;
      else if (payload?.reply) reply = payload.reply;
      if (payload?.acceptedSlot) acceptedSlot = payload.acceptedSlot;
      if (payload?.blocked) {
        setHiddenId(null);
        setTyping(false);
        setError(payload.reply || SENSITIVE_WARNING);
        return;
      }
    } catch {
      reply = CHAT_OFFLINE_REPLY;
    }
    const next = {
      ...item,
      preferredDate: acceptedSlot ?? previousPreferred,
      status: acceptedSlot ? "대기" : item.status,
      messages: item.messages.map((message, index, all) => (index === all.length - 1 ? { ...message, content: reply } : message)),
    };
    const saved = upsertConsultation(next as Consultation);
    const stored = saved.find((row) => row.id === item.id) ?? (next as Consultation);
    setHiddenId(null);
    setTyping(false);
    if (acceptedSlot) void deliver(stored);
  }

  async function sendPhotos(text: string, files: File[], item: Consultation) {
    const form = new FormData();
    form.set("biz", preset.key);
    form.set("lang", lang);
    form.set("text", text);
    form.set("messages", JSON.stringify(item.messages.filter((message) => message.role === "user" || message.role === "assistant").map((message) => ({ role: message.role, content: message.content }))));
    files.forEach((file) => form.append("photos", file));
    let reply = `사진 ${files.length}장을 사전 문진 참고로 받았습니다. 사진만으로 상태를 판단하지 않습니다.`;
    try {
      const response = await fetch("/api/photo-intake", { method: "POST", body: form });
      const payload = (await response.json().catch(() => null)) as { summary?: string; error?: string; emergency?: boolean } | null;
      if (!response.ok) {
        setError(payload?.error || "사진을 보내지 못했습니다.");
        setTyping(false);
        setHiddenId(null);
        return;
      }
      if (payload?.summary) reply = payload.summary;
      if (payload?.emergency) setEmergency(true);
    } catch {
      reply = `사진 ${files.length}장을 사전 문진 참고로 받았습니다. 사진만으로 상태를 판단하지 않습니다.`;
    }
    const next = {
      ...item,
      photoCount: Math.min(3, (item.photoCount ?? 0) + files.length),
      photoSummary: reply.slice(0, 400),
      messages: item.messages.map((message, index, all) => (index === all.length - 1 ? { ...message, content: reply } : message)),
    };
    upsertConsultation(next);
    setHiddenId(null);
    setTyping(false);
    setPhotos([]);
  }

  function send(raw: string) {
    const text = raw.trim().slice(0, LIMITS.message);
    const attached = photos.slice(0, PHOTO_MAX_COUNT);
    if ((!text && attached.length === 0) || typing || !mounted) return;
    if (containsSensitiveData(text, lang)) {
      setError(en ? SENSITIVE_WARNING_EN : SENSITIVE_WARNING);
      setDraft("");
      return;
    }
    const spoken = text || (en ? "I attached photos." : "사진을 첨부했습니다.");
    if (emergencyApplies(preset.key) && (detectsEmergency(spoken) || historyHasEmergency(record?.messages ?? [], preset.key))) setEmergency(true);
    const fresh = record ?? createEmptyConsultation(undefined, preset.key);
    const full = applyUserMessage(fresh, spoken, getHospitalSnapshot());
    const assistantId = full.messages.at(-1)?.id ?? null;
    setHiddenId(assistantId);
    setTyping(true);
    setDraft("");
    setError("");
    writeChatSessionId(full.id);
    const saved = upsertConsultation(full);
    const stored = saved.find((item) => item.id === full.id);
    if (!stored) {
      setTyping(false);
      setHiddenId(null);
      setError("상담 내용을 저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.");
      return;
    }
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (attached.length > 0) void sendPhotos(spoken, attached, stored);
    else void completeWithGemini(stored, fresh.preferredDate);
  }

  const messages = (record?.messages ?? []).filter((message) => message.id !== hiddenId);
  const emergencyLocked = emergencyApplies(preset.key) && (emergency || historyHasEmergency(record?.messages ?? [], preset.key));
  const hospitalPhone = getHospitalSnapshot().phone;
  const notice = en
    ? preset.key === "vet" || preset.key === "clinic"
      ? EN_AI_NOTICE_MEDICAL
      : EN_AI_NOTICE_GENERAL
    : preset.key === "vet" || preset.key === "clinic"
      ? "본 상담은 AI 실장이 매장 안내 및 예약 접수를 돕고 있으며, 의학적 진단·처방은 담당 수의사·의료진이 직접 진행합니다."
      : "본 상담은 AI 실장이 매장 안내 및 예약 접수를 돕고 있으며, 시술과 서비스 안내는 담당자가 직접 진행합니다.";

  return (
    <div className="flex h-dvh max-h-dvh flex-col bg-[#f3faf6] text-slate-900" style={{ paddingBottom: keyboardInset }}>
      <header className="shrink-0 border-b border-emerald-100 bg-white">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-base font-bold text-white">
              {en ? "O" : "온"}
            </span>
            <div>
              <h1 className="text-base font-semibold leading-snug sm:text-lg">{preset.name}</h1>
              <p className="text-xs text-slate-500">{preset.subtitle}</p>
            </div>
          </div>
          <Link href={bizHref("/info", preset.key, lang)} className="inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-400 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 shadow-sm hover:border-emerald-500 hover:bg-emerald-100">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 fill-none stroke-current stroke-2">
              <path d="M7 3.5h7l5 5V20a1.5 1.5 0 0 1-1.5 1.5h-10.5A1.5 1.5 0 0 1 5.5 20V5A1.5 1.5 0 0 1 7 3.5Z" />
              <path d="M14 3.5V9h5.5" />
              <path d="M8.5 13h7M8.5 17h7" />
            </svg>
            {en ? "Clinic info" : "공식 안내"}
          </Link>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
            {en ? "Live replies" : "실시간 응답"}
          </span>
        </div>
      </header>

      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col overflow-hidden bg-white sm:my-4 sm:rounded-3xl sm:border sm:border-emerald-100 sm:shadow-sm">
        <p className="shrink-0 border-b border-amber-100 bg-amber-50 px-4 py-2 text-xs leading-5 text-amber-950">{notice}</p>
        {emergencyLocked ? (
          <div className="shrink-0 border-b border-rose-200 bg-rose-50 px-4 py-3" role="alert">
            <p className="text-sm font-semibold text-rose-900">{en ? "Emergency guidance stays on. Do not wait at home. Get emergency care now." : "응급 안내가 유지됩니다. 집에서 지켜보지 말고 지금 바로 방문해 주세요."}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => setVisitOpen(true)} className="rounded-full bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white">
                {en ? "How to get here now" : "지금 병원 방문 안내"}
              </button>
              <a href={`tel:${hospitalPhone.replace(/\D/g, "")}`} className="rounded-full border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-900">
                {en ? "Call the clinic" : "원장님 직통 연결"}
              </a>
            </div>
            {visitOpen ? <p className="mt-2 text-xs leading-5 text-rose-950">{preset.name} · {preset.area}. {preset.hoursText}. {en ? (preset.key === "vet" ? "Go to the nearest 24-hour emergency veterinary hospital." : "Call 911 if this is urgent.") : "위급하면 119에 연락해 주세요."}</p> : null}
          </div>
        ) : null}
        <div ref={scrollerRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-5" aria-live="polite">
          <MessageBubble role="assistant" content={preset.welcome} />
          {messages.map((message) => (
            <MessageBubble key={message.id} role={message.role} content={message.content} />
          ))}
          {typing ? (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
                <span className="sr-only">{en ? "The assistant is preparing a reply" : "실장님이 답변을 준비하고 있습니다"}</span>
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  <Dot />
                  <Dot delay="150ms" />
                  <Dot delay="300ms" />
                </span>
              </div>
            </div>
          ) : null}
        </div>

        <div className="sticky bottom-0 shrink-0 border-t border-slate-100 bg-white px-4 py-3">
          <div className="mb-3 flex flex-wrap gap-2">
            {preset.quickQuestions.map((question) => (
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
            {preset.multilingual && !en
              ? LANG_QUICK.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => send(item.text)}
                    disabled={!mounted || typing}
                    className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {item.label}
                  </button>
                ))
              : null}
          </div>
          {preset.multilingual && !en ? <p className="mb-2 text-xs font-medium text-emerald-800">English · 中文 · 日本語 OK</p> : null}
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <label className="cursor-pointer rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
              {en ? "Attach photos" : "사진 첨부"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="sr-only"
                disabled={!mounted || typing}
                onChange={(event) => {
                  const next = Array.from(event.target.files ?? []).slice(0, PHOTO_MAX_COUNT);
                  event.target.value = "";
                  const tooBig = next.some((file) => file.size > 5 * 1024 * 1024);
                  if (tooBig) {
                    setError(en ? "Each photo must be 5 MB or smaller." : "사진은 장당 5MB 이하만 첨부할 수 있습니다.");
                    return;
                  }
                  setPhotos(next);
                  setError("");
                }}
              />
            </label>
            {photos.length > 0 ? <span className="text-xs text-slate-500">{en ? `${photos.length} photo${photos.length === 1 ? "" : "s"} selected` : `사진 ${photos.length}장 선택됨`}</span> : null}
          </div>
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              send(draft);
            }}
          >
            <label htmlFor="chat-input" className="sr-only">
              {en ? "Message" : "상담 내용"}
            </label>
            <textarea
              ref={inputRef}
              id="chat-input"
              value={draft}
              maxLength={LIMITS.message}
              rows={1}
              disabled={!mounted || typing}
              placeholder={en ? "Ask about hours, prices, or an appointment" : "궁금한 점을 입력해 주세요"}
              onFocus={() => inputRef.current?.scrollIntoView({ block: "nearest" })}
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
              disabled={!mounted || typing || (draft.trim().length === 0 && photos.length === 0)}
              className="h-11 shrink-0 rounded-2xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-emerald-300"
            >
              {en ? "Send" : "보내기"}
            </button>
          </form>
          <p className="mt-2 text-right text-xs text-slate-400">
            {draft.length}/{LIMITS.message}
          </p>
          {error ? <p className="mt-2 text-xs text-rose-600">{error}</p> : null}
          {sheetNotice ? (
            <div className="mt-3 rounded-2xl bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-950 ring-1 ring-emerald-200">
              {sheetNotice}
            </div>
          ) : null}
          {sheetError ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <p className="text-xs text-rose-600">{sheetError}</p>
              <button
                type="button"
                disabled={sheetSending || sheetWait > 0 || !record}
                onClick={() => {
                  if (record) void deliver(record);
                }}
                className="rounded-full border border-rose-200 px-2 py-1 text-xs font-medium text-rose-700 disabled:opacity-50"
              >
                {sheetWait > 0 ? (en ? `Try again in ${Math.ceil(sheetWait / 1000)}s` : `${Math.ceil(sheetWait / 1000)}초 후 다시 보내기`) : en ? "Try again" : "다시 보내기"}
              </button>
            </div>
          ) : null}
          <p className="mt-2 text-xs leading-5 text-amber-950">{notice}</p>
          <div className="mt-2 flex items-center justify-between gap-3 text-xs text-slate-500">
            <p>{en ? "This is a demo information desk. If this is an emergency, call now." : "본 화면은 병원 안내 데모입니다. 응급이면 바로 전화해 주세요."}</p>
            {showAdminLink() ? (
              <Link href={bizHref("/admin", preset.key, lang)} className="shrink-0 font-medium text-emerald-700 underline-offset-2 hover:underline">
                {en ? "Admin" : "관리자 페이지"}
              </Link>
            ) : null}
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
