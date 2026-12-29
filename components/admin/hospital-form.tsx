"use client";

import { useState } from "react";
import { useHospitalSettings } from "@/components/use-store";
import { DEFAULT_HOSPITAL, LIMITS } from "@/lib/constants";
import { saveHospitalSettings } from "@/lib/storage";
import type { HospitalSettings } from "@/lib/types";

const FIELDS: { key: keyof HospitalSettings; label: string; max: number; multiline?: boolean }[] = [
  { key: "name", label: "병원명", max: LIMITS.hospitalName },
  { key: "phone", label: "전화번호", max: LIMITS.phone },
  { key: "address", label: "주소", max: LIMITS.address },
  { key: "weekdayHours", label: "평일 예약 진료", max: LIMITS.hours },
  { key: "saturdayHours", label: "토요일 예약 진료", max: LIMITS.hours },
  { key: "sundayHours", label: "일요일·공휴일", max: LIMITS.hours },
  { key: "parking", label: "주차", max: LIMITS.parking },
  { key: "notice", label: "안내 문구", max: LIMITS.notice, multiline: true },
];

export function HospitalForm({ lang = "ko" }: { lang?: "ko" | "en" }) {
  const en = lang === "en";
  const labels: Record<keyof HospitalSettings, string> = en
    ? { name: "Business name", phone: "Phone", address: "Address", weekdayHours: "Weekday hours", saturdayHours: "Saturday hours", sundayHours: "Sunday and holidays", parking: "Parking", notice: "Notice" }
    : { name: "병원명", phone: "전화번호", address: "주소", weekdayHours: "평일 예약 진료", saturdayHours: "토요일 예약 진료", sundayHours: "일요일·공휴일", parking: "주차", notice: "안내 문구" };
  const stored = useHospitalSettings();
  const [form, setForm] = useState<HospitalSettings>(stored);
  const [seen, setSeen] = useState<HospitalSettings>(stored);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  if (seen !== stored) {
    setSeen(stored);
    setForm(stored);
  }

  function update(key: keyof HospitalSettings, value: string, max: number) {
    setForm((current) => ({ ...current, [key]: value.slice(0, max) }));
    setMessage("");
  }

  return (
    <form
        className="max-w-2xl space-y-4 rounded-2xl bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.06)]"
      onSubmit={(event) => {
        event.preventDefault();
        const phone = form.phone.trim();
        if (!/^[0-9+\-()\s]{8,20}$/.test(phone)) {
          setError("전화번호는 숫자와 하이픈만 8자 이상 입력해 주세요.");
          setMessage("");
          return;
        }
        if (!form.name.trim() || !form.address.trim()) {
          setError("병원명과 주소는 비워 둘 수 없습니다.");
          setMessage("");
          return;
        }
        const saved = saveHospitalSettings({ ...form, phone });
        setForm(saved);
        setError("");
        setMessage("저장했습니다. 고객 상담 답변에 바로 반영됩니다.");
      }}
    >
      <div>
        <h2 className="text-lg font-semibold text-[#0F172A]">{en ? "Business information" : "병원 정보 설정"}</h2>
        <p className="mt-1 text-sm text-slate-500">{en ? "Phone, hours, and address saved here are used in customer chat replies." : "여기서 고친 전화번호, 진료시간, 주소는 고객 채팅 답변에 사용됩니다."}</p>
      </div>
      {FIELDS.map((field) => (
        <label key={field.key} className="block text-sm font-medium text-slate-700">
          {labels[field.key]}
          {field.multiline ? (
            <textarea
              value={form[field.key]}
              maxLength={field.max}
              rows={3}
              onChange={(event) => update(field.key, event.target.value, field.max)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal outline-none ring-[#0D9488] focus:ring-2"
            />
          ) : (
            <input
              value={form[field.key]}
              maxLength={field.max}
              onChange={(event) => update(field.key, event.target.value, field.max)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal outline-none ring-[#0D9488] focus:ring-2"
            />
          )}
        </label>
      ))}
      {error ? <p className="text-sm text-rose-600">{error}</p> : null}
      {message ? <p className="text-sm text-[#0D9488]">{message}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="rounded-xl bg-[#0D9488] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0F766E]">
          {en ? "Save" : "저장"}
        </button>
        <button
          type="button"
          onClick={() => {
            const saved = saveHospitalSettings(DEFAULT_HOSPITAL);
            setForm(saved);
            setError("");
            setMessage("기본 병원 정보로 되돌렸습니다.");
          }}
          className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          기본값으로 되돌리기
        </button>
      </div>
    </form>
  );
}
