"use client";

import { useState, useSyncExternalStore } from "react";
import type { AdminRole } from "@/lib/admin-role";
import type { BizKey } from "@/lib/biz-presets";
import { resolveBizPreset } from "@/lib/biz-presets";
import {
  MANUAL_BODY_LIMIT,
  MANUAL_CATEGORIES,
  MANUAL_EXAMPLE_QUESTIONS,
  MANUAL_QUESTION_LIMIT,
  MANUAL_TITLE_LIMIT,
  defaultManuals,
  readStoredManuals,
  serverManualSnapshot,
  subscribeManuals,
  writeStoredManuals,
  type ManualCategory,
  type ManualEntry,
  type SheetManual,
} from "@/lib/manual";

const EMPTY_FORM = { id: "", category: "기타" as ManualCategory, title: "", body: "" };

export function ManualAssistant({ role, biz, sheetManuals, lang = "ko" }: { role: AdminRole; biz: BizKey; sheetManuals: SheetManual[] | null; lang?: "ko" | "en" }) {
  const en = lang === "en";
  const director = role === "director";
  const preset = resolveBizPreset(biz);
  const stored = useSyncExternalStore(subscribeManuals, () => readStoredManuals(biz), () => serverManualSnapshot(biz));
  const sheetForBiz = (sheetManuals ?? []).filter((item) => item.biz === biz).map(({ id, category, title, body }) => ({ id, category, title, body }));
  const [localOverride, setLocalOverride] = useState<ManualEntry[] | null>(null);
  const entries = localOverride ?? (sheetForBiz.length > 0 ? sheetForBiz : en && !stored.customized ? defaultManuals(biz, "en") : stored.entries);
  const customized = localOverride !== null || sheetForBiz.length > 0 || stored.customized;
  const [seenBiz, setSeenBiz] = useState(biz);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState(false);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [answer, setAnswer] = useState("");
  const [titles, setTitles] = useState<string[]>([]);
  const [error, setError] = useState("");

  if (seenBiz !== biz) {
    setSeenBiz(biz);
    setLocalOverride(null);
    setForm(EMPTY_FORM);
    setEditing(false);
    setAnswer("");
    setTitles([]);
    setError("");
  }

  function persist(next: ManualEntry[]) {
    setLocalOverride(next);
    writeStoredManuals(biz, next);
    if (!director) return;
    const others = (sheetManuals ?? []).filter((item) => item.biz !== biz);
    const manuals = [...others, ...next.map((item) => ({ ...item, biz }))];
    void fetch("/api/sheet", {
      method: "POST",
      headers: { "content-type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "save_manuals", manuals }),
    }).then(async (response) => {
      const payload = (await response.json().catch(() => null)) as { status?: string } | null;
      if (!response.ok || payload?.status !== "saved") {
        setError("시트에 매뉴얼을 저장하지 못했습니다. 이 브라우저에는 남아 있습니다. Apps Script를 다시 배포했는지 확인해 주세요.");
      }
    }).catch(() => {
      setError("시트에 매뉴얼을 저장하지 못했습니다. 이 브라우저에는 남아 있습니다.");
    });
  }

  async function saveEntry() {
    if (!director || saving) return;
    const draft = { ...form, title: form.title.trim(), body: form.body.trim() };
    if (!draft.title || !draft.body) {
      setError("제목과 내용을 입력해 주세요.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/manual", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: draft.id ? "update" : "create", entry: draft }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string; entry?: ManualEntry } | null;
      if (!response.ok || !payload?.entry) {
        setError(payload?.error || "매뉴얼을 저장하지 못했습니다.");
        return;
      }
      const saved = payload.entry;
      const next = entries.some((item) => item.id === saved.id) ? entries.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...entries];
      persist(next);
      setForm(EMPTY_FORM);
      setEditing(false);
    } catch {
      setError("요청을 보내지 못했습니다.");
    } finally {
      setSaving(false);
    }
  }

  async function removeEntry(id: string) {
    if (!director || saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/manual", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "delete", entry: { id } }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string; ok?: boolean } | null;
      if (!response.ok || !payload?.ok) {
        setError(payload?.error || "매뉴얼을 삭제하지 못했습니다.");
        return;
      }
      persist(entries.filter((item) => item.id !== id));
      if (form.id === id) {
        setForm(EMPTY_FORM);
        setEditing(false);
      }
    } catch {
      setError("요청을 보내지 못했습니다.");
    } finally {
      setSaving(false);
    }
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify({ biz: preset.key, entries }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ondareum-manual-${preset.key}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importJson(file: File) {
    if (!director) return;
    setSaving(true);
    setError("");
    try {
      const parsed = JSON.parse(await file.text()) as { entries?: unknown } | unknown[];
      const incoming = Array.isArray(parsed) ? parsed : parsed.entries;
      const response = await fetch("/api/manual", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "import", entries: incoming }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string; entries?: ManualEntry[] } | null;
      if (!response.ok || !payload?.entries) {
        setError(payload?.error || "가져올 수 있는 매뉴얼이 없습니다.");
        return;
      }
      persist(payload.entries);
      setForm(EMPTY_FORM);
      setEditing(false);
    } catch {
      setError("JSON 파일을 읽지 못했습니다.");
    } finally {
      setSaving(false);
    }
  }

  async function ask(text: string) {
    const draft = text.trim();
    if (!draft || asking) return;
    setAsking(true);
    setError("");
    setQuestion(draft);
    try {
      const response = await fetch("/api/manual-assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: draft, biz: preset.key, entries, lang }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string; answer?: string; titles?: string[] } | null;
      if (!response.ok || typeof payload?.answer !== "string") {
        setAnswer("");
        setTitles([]);
        setError(payload?.error || "다시 시도해 주세요.");
        return;
      }
      setAnswer(payload.answer);
      setTitles(Array.isArray(payload.titles) ? payload.titles : []);
    } catch {
      setError("요청을 보내지 못했습니다.");
    } finally {
      setAsking(false);
    }
  }

  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <div className="rounded-2xl bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.06)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#0F172A]">{en ? "Staff manual" : "직원 매뉴얼"}</h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              {preset.name} 기준입니다. {sheetForBiz.length > 0 && localOverride === null ? "시트에 저장된 매뉴얼을 보고 있습니다." : customized ? "이 브라우저에서 수정한 매뉴얼을 보고 있습니다." : "기본 매뉴얼을 보고 있습니다."}
            </p>
          </div>
          {director ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => { setEditing(true); setForm(EMPTY_FORM); }} className="min-h-11 rounded-xl bg-[#0D9488] px-3 text-sm font-semibold text-white hover:bg-[#0F766E]">
                {en ? "New entry" : "새 항목"}
              </button>
              <button type="button" onClick={exportJson} className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">
                {en ? "Export JSON" : "JSON 내보내기"}
              </button>
              <label className="min-h-11 cursor-pointer rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                {en ? "Import JSON" : "JSON 가져오기"}
                <input
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void importJson(file);
                  }}
                />
              </label>
            </div>
          ) : (
            <p className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{en ? "Owner edits only" : "대표님·원장님 전용 수정"}</p>
          )}
        </div>
        <p className="mt-3 text-sm leading-6 text-slate-500">{en ? "If the sheet returns manuals, those are shown first. If the sheet save fails, the edit stays in this browser. JSON export and import still work." : "시트에 manuals가 있으면 그 내용을 먼저 보여 줍니다. 시트 저장이 안 되면 이 브라우저에만 남습니다. JSON 내보내기와 가져오기도 그대로 쓸 수 있습니다."}</p>
        <ul className="mt-4 space-y-3">
          {entries.length === 0 ? <li className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-500">등록된 매뉴얼이 없습니다.</li> : null}
          {entries.map((item) => (
            <li key={item.id} className="rounded-2xl border border-slate-100 px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#F0FDFA] px-2.5 py-1 text-xs font-semibold text-[#0F766E]">{item.category}</span>
                <h3 className="text-sm font-semibold text-[#0F172A]">{item.title}</h3>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{item.body}</p>
              {director ? (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(true);
                      setForm({ id: item.id, category: item.category, title: item.title, body: item.body });
                    }}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    수정
                  </button>
                  <button type="button" onClick={() => void removeEntry(item.id)} disabled={saving} className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">
                    삭제
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
        {director && editing ? (
          <form
            className="mt-4 space-y-3 rounded-2xl bg-slate-50 p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void saveEntry();
            }}
          >
            <h3 className="text-sm font-semibold text-[#0F172A]">{form.id ? "매뉴얼 수정" : "매뉴얼 추가"}</h3>
            <label className="block text-sm font-medium text-slate-700" htmlFor="manual-category">
              분류
              <select
                id="manual-category"
                value={form.category}
                onChange={(event) => setForm((current) => ({ ...current, category: event.target.value as ManualCategory }))}
                className="mt-1 min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm outline-none ring-[#0D9488] focus:ring-2"
              >
                {MANUAL_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700" htmlFor="manual-title">
              제목
              <input
                id="manual-title"
                value={form.title}
                maxLength={MANUAL_TITLE_LIMIT}
                onChange={(event) => setForm((current) => ({ ...current, title: event.target.value.slice(0, MANUAL_TITLE_LIMIT) }))}
                className="mt-1 min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm outline-none ring-[#0D9488] focus:ring-2"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700" htmlFor="manual-body">
              내용
              <textarea
                id="manual-body"
                value={form.body}
                maxLength={MANUAL_BODY_LIMIT}
                rows={5}
                onChange={(event) => setForm((current) => ({ ...current, body: event.target.value.slice(0, MANUAL_BODY_LIMIT) }))}
                className="mt-1 w-full resize-y rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm leading-6 outline-none ring-[#0D9488] focus:ring-2"
              />
            </label>
            <div className="flex gap-2">
              <button type="submit" disabled={saving} className="min-h-11 rounded-xl bg-[#0F172A] px-4 text-sm font-semibold text-white disabled:opacity-50">
                {saving ? "저장 중" : "저장"}
              </button>
              <button type="button" onClick={() => { setEditing(false); setForm(EMPTY_FORM); }} className="min-h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700">
                취소
              </button>
            </div>
          </form>
        ) : null}
      </div>
      <div className="rounded-2xl bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.06)] sm:p-6">
        <h2 className="text-lg font-semibold text-[#0F172A]">{en ? "Staff questions" : "직원 질문"}</h2>
        <p className="mt-1 text-sm leading-6 text-slate-500">{en ? "Answers come only from the saved manual. Nothing is invented." : "등록된 매뉴얼에서만 답합니다. 없는 내용은 만들지 않습니다."}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {MANUAL_EXAMPLE_QUESTIONS.map((item) => (
            <button key={item} type="button" disabled={asking} onClick={() => void ask(item)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              {item}
            </button>
          ))}
        </div>
        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            void ask(question);
          }}
        >
          <label htmlFor="manual-question" className="text-sm font-medium text-slate-700">
            {en ? "Question" : "질문"}
          </label>
          <textarea
            id="manual-question"
            value={question}
            maxLength={MANUAL_QUESTION_LIMIT}
            rows={4}
            disabled={asking}
            placeholder="예: 주차 지원 몇 시간까지야?"
            onChange={(event) => setQuestion(event.target.value.slice(0, MANUAL_QUESTION_LIMIT))}
            className="mt-2 w-full resize-y rounded-2xl border border-slate-200 px-4 py-3 text-sm leading-6 outline-none ring-[#0D9488] focus:ring-2 disabled:bg-slate-50"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              {question.length}/{MANUAL_QUESTION_LIMIT}
            </p>
            <button type="submit" disabled={asking || question.trim().length === 0} className="min-h-11 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white hover:bg-[#0F766E] disabled:cursor-not-allowed disabled:bg-slate-300">
              {asking ? (en ? "Searching" : "찾는 중") : en ? "Search the manual" : "매뉴얼에서 찾기"}
            </button>
          </div>
        </form>
        {error ? <p className="mt-3 text-sm text-rose-600">{error}</p> : null}
        {answer ? (
          <div className="mt-4 rounded-2xl bg-[#F0FDFA] px-4 py-3 text-sm leading-6 text-[#134E4A]">
            <p className="whitespace-pre-wrap">{answer}</p>
            {titles.length > 0 ? <p className="mt-2 text-xs font-semibold text-[#0F766E]">출처: {titles.join(", ")}</p> : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
