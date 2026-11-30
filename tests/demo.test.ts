import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { applyUserMessage, createEmptyConsultation } from "../lib/chatbot.ts";
import { DEFAULT_HOSPITAL, LIMITS } from "../lib/constants.ts";
import { consultationsToCsv, escapeCsvCell, tableToCsv } from "../lib/csv.ts";
import { extractGuardian, extractPet, extractPreferredDate } from "../lib/extract.ts";
import { isSameLocalDay, summarizeConsultations } from "../lib/format.ts";
import { LOCK_FAILS, LOCK_MS, nextLockState } from "../lib/lockout.ts";
import { createSeedConsultations } from "../lib/seed.ts";
import { buildSheetUpdatePayload, buildVetReservationPayload, isVetReservation, parseSheetRows, phoneCallHref, REQUEST_LIMIT, shouldSubmitConsultation } from "../lib/sheet.ts";
import { loadConsultations, sanitizeConsultation, updateConsultationMemo, upsertConsultation } from "../lib/storage.ts";
import type { Consultation } from "../lib/types.ts";

const NOW = new Date(2026, 10, 28, 15, 0, 0);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return [path];
  });
}

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe("csv", () => {
  it("adds a BOM, escapes quotes, and neutralizes formula cells", () => {
    assert.equal(escapeCsvCell("정상"), "정상");
    assert.equal(escapeCsvCell("=1+1"), "'=1+1");
    assert.equal(escapeCsvCell("+82"), "'+82");
    assert.equal(escapeCsvCell("-초코"), "'-초코");
    assert.equal(escapeCsvCell("@sum"), "'@sum");
    assert.equal(escapeCsvCell(" =cmd"), "' =cmd");
    assert.equal(escapeCsvCell('say "hi", please'), '"say ""hi"", please"');

    const row: Consultation = {
      ...createEmptyConsultation(NOW),
      id: "chat-test-row",
      createdAt: NOW.toISOString(),
      guardianName: "+홍길동",
      petName: "콩이",
      petBreed: "말티즈",
      inquirySummary: '=1+1,"안녕"\n둘째줄',
      preferredDate: "미입력",
      status: "대기",
    };
    const csv = consultationsToCsv([row]);
    assert.equal(csv.charCodeAt(0), 0xfeff);
    assert.match(csv, /접수 시간,보호자\/반려동물명,문의 내용 요약,희망 예약일,상태/);
    assert.match(csv, /'\+홍길동 \/ 콩이 \(말티즈\)/);
    assert.match(csv, /"'=1\+1,""안녕""\n둘째줄"/);
  });
});

describe("extract", () => {
  it("reads guardian, pet, and preferred dates", () => {
    assert.equal(new Date(2026, 10, 28).getDay(), 6);
    assert.equal(extractGuardian("김서연입니다"), "김서연");
    assert.equal(extractGuardian("저는 박준호예요"), "박준호");
    assert.equal(extractGuardian("보호자 최민재"), "최민재");
    assert.equal(extractGuardian("저는 김서연이고 예방접종 문의요"), "김서연");
    assert.equal(extractGuardian("진료시간 알려주세요"), null);
    assert.equal(extractGuardian("안녕하세요"), null);
    assert.equal(extractGuardian("김서연", { awaiting: true }), "김서연");
    assert.equal(extractGuardian("TEST - E2E 확인", { awaiting: true }), "TEST - E2E 확인");

    assert.deepEqual(extractPet("콩이", { awaiting: true }), { name: "콩이", breed: "" });
    assert.deepEqual(extractPet("초코예요", { awaiting: true }), { name: "초코", breed: "" });
    assert.deepEqual(extractPet("말티즈 콩이", { awaiting: true }), { name: "콩이", breed: "말티즈" });
    assert.deepEqual(extractPet("아이 이름은 나비, 코리안숏헤어"), { name: "나비", breed: "코리안숏헤어" });
    assert.deepEqual(extractPet("우리 강아지 루이예요"), { name: "루이", breed: "" });

    assert.equal(extractPreferredDate("내일 예약", { now: NOW }), "2026-11-29 (일)");
    assert.equal(extractPreferredDate("모레", { now: NOW }), "2026-11-30 (월)");
    assert.equal(extractPreferredDate("12월 3일 오전", { now: NOW }), "2026-12-03 (목) 오전");
    assert.equal(extractPreferredDate("다음 주 월요일", { now: NOW }), "2026-11-30 (월)");
    assert.equal(extractPreferredDate("이번 주 토요일", { now: NOW }), "2026-11-28 (토)");
    assert.equal(extractPreferredDate("2026-12-05", { now: NOW }), "2026-12-05 (토)");
    assert.equal(extractPreferredDate("2월 31일", { now: NOW }), null);
    assert.equal(extractPreferredDate("오늘 진료시간 알려줘", { now: NOW }), null);
    assert.equal(extractPreferredDate("오늘 예약", { now: NOW }), "2026-11-28 (토)");
    assert.equal(extractPet("12월 3일 오전"), null);
    assert.equal(extractPet("12월 3일 오전", { awaiting: true }), null);
  });
});

describe("chatbot and storage", () => {
  it("seeds once, keeps chat fields, and counts live statuses", () => {
    const memory = memoryStorage();
    Object.defineProperty(globalThis, "localStorage", { value: memory, configurable: true });
    Object.defineProperty(globalThis, "window", {
      value: {
        dispatchEvent() {
          return true;
        },
        addEventListener() {},
        removeEventListener() {},
      },
      configurable: true,
    });

    const first = loadConsultations();
    assert.equal(first.length, 5);
    const second = loadConsultations();
    assert.deepEqual(
      second.map((item) => item.id),
      first.map((item) => item.id),
    );
    memory.setItem("ondareum.consultations.v1", "{");
    assert.deepEqual(loadConsultations(), []);
    assert.equal(memory.getItem("ondareum.consultations.v1"), "{");

    memory.clear();
    const seeded = loadConsultations();
    const stats = summarizeConsultations(seeded, NOW);
    assert.equal(stats.total, 5);
    assert.equal(stats.waiting, 2);
    assert.equal(stats.confirmed, 2);
    assert.equal(stats.today, seeded.filter((item) => isSameLocalDay(item.createdAt, NOW)).length);

    let current = createEmptyConsultation(NOW);
    current = applyUserMessage(current, "강아지 예방접종 문의", DEFAULT_HOSPITAL, NOW);
    assert.match(current.messages.at(-1)?.content ?? "", /종합백신/);
    assert.equal(current.guardianName, "미입력");
    assert.equal(current.awaiting, "guardian");
    assert.equal(current.inquirySummary, "강아지 예방접종 문의");

    current = applyUserMessage(current, "김서연입니다", DEFAULT_HOSPITAL, NOW);
    assert.equal(current.guardianName, "김서연");
    current = applyUserMessage(current, "콩이, 말티즈", DEFAULT_HOSPITAL, NOW);
    assert.equal(current.petName, "콩이");
    assert.equal(current.petBreed, "말티즈");
    current = applyUserMessage(current, "12월 3일 오전", DEFAULT_HOSPITAL, NOW);
    assert.equal(current.petName, "콩이");
    assert.equal(current.petBreed, "말티즈");
    assert.equal(current.preferredDate, "2026-12-03 (목) 오전");
    assert.equal(current.status, "대기");
    assert.doesNotMatch(current.messages.at(-1)?.content ?? "", /반려동물은 오전/);

    current = { ...current, status: "예약완료", memo: "오후 콜백" };
    current = applyUserMessage(current, "내일로 바꿀게요", DEFAULT_HOSPITAL, NOW);
    assert.equal(current.status, "예약완료");
    assert.equal(current.memo, "오후 콜백");
    assert.equal(current.preferredDate, "2026-11-29 (일)");

    const custom = { ...DEFAULT_HOSPITAL, phone: "042-000-1004" };
    const hours = applyUserMessage(createEmptyConsultation(NOW), "진료시간 안내", custom, NOW);
    assert.match(hours.messages.at(-1)?.content ?? "", /042-000-1004/);
    assert.match(hours.messages.at(-1)?.content ?? "", /09:00–20:00/);

    const saved = upsertConsultation(current);
    assert.equal(saved.filter((item) => item.id === current.id).length, 1);
    assert.equal(sanitizeConsultation({ id: "bad", status: "해킹" }), null);

    const memoSaved = updateConsultationMemo("seed-1", `  ${"메모".repeat(200)}  `);
    const storedMemo = memoSaved.find((item) => item.id === "seed-1")?.memo ?? "";
    assert.equal(storedMemo.length, LIMITS.memo);
    assert.equal(storedMemo.startsWith("메모"), true);
    assert.equal(loadConsultations().find((item) => item.id === "seed-1")?.memo, storedMemo);
    const scriptMemo = sanitizeConsultation({
      id: "chat-memo-check",
      createdAt: NOW.toISOString(),
      status: "상담중",
      memo: "<script>alert(1)</script>",
    });
    assert.equal(scriptMemo?.memo, "<script>alert(1)</script>");
    assert.equal(sanitizeConsultation({ id: "chat-memo-empty", createdAt: NOW.toISOString(), status: "대기" })?.memo, "");
  });

  it("does not render user content with HTML injection", () => {
    const files = ["app", "components", "lib"].flatMap((dir) => walk(dir));
    for (const file of files) {
      if (!/\.(ts|tsx)$/.test(file)) continue;
      const source = readFileSync(file, "utf8");
      assert.equal(/dangerouslySetInnerHTML|\.innerHTML\s*=/.test(source), false, file);
    }
  });
});

describe("seed", () => {
  it("creates five distinct Daejeon demo records", () => {
    const rows = createSeedConsultations(NOW);
    assert.equal(rows.length, 5);
    assert.equal(new Set(rows.map((row) => row.id)).size, 5);
    assert.ok(rows.some((row) => row.status === "대기"));
    assert.ok(rows.some((row) => row.status === "상담중"));
    assert.ok(rows.some((row) => row.status === "예약완료"));
    assert.match(rows.map((row) => row.inquirySummary).join(" "), /예방접종|중성화|검진/);
  });
});

describe("sheet and lockout", () => {
  it("parses duplicated row arrays, filters vet rows, and limits the request", () => {
    const cells = ["2026-11-29T03:50:00.000Z", "김서연", "[vet_reservation] 전화 010-1234-5678 / 콩이(말티즈) / 예방접종", "2026-12-03 오전", "대기", "", ""];
    const agency = ["2026-11-29T03:49:00.000Z", "[홈페이지문의] 상점 (대표)", "010-0000-0000 / 업종: 카페 / 희망일: 2026-12-15", "-", "신규문의", "", ""];
    const rows = parseSheetRows({
      status: "ok",
      rows: [
        { id: 4, time: cells, name: cells, summary: cells, hopeDate: cells, status: cells, memo: cells },
        { id: "2", time: agency, name: agency, summary: agency, hopeDate: agency, status: agency, memo: agency },
        { id: "bad", time: cells },
      ],
    });
    assert.equal(rows.length, 2);
    assert.equal(rows[0]?.name, "김서연");
    assert.equal(isVetReservation(rows[0]!), true);
    assert.equal(isVetReservation(rows[1]!), false);

    const scalar = parseSheetRows({
      status: "ok",
      headers: ["id", "type", "name", "phone", "summary", "hopeDate", "status", "memo", "time"],
      rows: [
        {
          id: "12",
          type: "vet_reservation",
          time: "2026-11-29T04:02:00.000Z",
          name: "김서연",
          phone: "010-1234-5678",
          summary: "예방접종",
          hopeDate: "2026-12-03",
          status: "대기",
          memo: "메모",
        },
        ["13", "agency_inquiry", "상점", "010-0000-0000", "문의", "-", "신규문의", "", "2026-11-29T01:00:00.000Z"],
      ],
    });
    assert.equal(scalar[0]?.phone, "010-1234-5678");
    assert.equal(scalar[0]?.memo, "메모");
    assert.equal(isVetReservation(scalar[0]!), true);
    assert.equal(scalar[1]?.type, "agency_inquiry");
    assert.equal(isVetReservation(scalar[1]!), false);
    assert.equal(phoneCallHref("전화 010-1234-5678"), "tel:01012345678");
    assert.deepEqual(buildSheetUpdatePayload("12", { status: "상담중", memo: "  =메모  " }), {
      action: "update",
      id: "12",
      status: "상담중",
      memo: "=메모",
    });

    const item = applyUserMessage(createEmptyConsultation(NOW), "강아지 예방접종 문의", DEFAULT_HOSPITAL, NOW);
    const dated = { ...item, guardianName: "김서연", preferredDate: "2026-12-03 (목) 오전", inquirySummary: "가".repeat(500) };
    dated.messages.push({ id: "m-phone", role: "user", content: "010-1234-5678", createdAt: NOW.toISOString() });
    assert.equal(shouldSubmitConsultation(item), false);
    assert.equal(shouldSubmitConsultation(dated), true);
    const payload = buildVetReservationPayload(dated);
    assert.equal(payload.type, "vet_reservation");
    assert.equal(payload.request.length, REQUEST_LIMIT);
    assert.match(payload.summary, /\[vet_reservation\]/);
    assert.match(payload.summary, /010-1234-5678/);
    assert.equal(payload.name, "김서연");
  });

  it("locks the admin password after five failures and protects csv cells", () => {
    const now = 1_000_000;
    let state = { fails: 0, lockedUntil: 0 };
    for (let i = 0; i < LOCK_FAILS - 1; i += 1) state = nextLockState(state, now, false);
    assert.equal(state.lockedUntil, 0);
    state = nextLockState(state, now, false);
    assert.equal(state.fails, LOCK_FAILS);
    assert.equal(state.lockedUntil, now + LOCK_MS);
    assert.equal(nextLockState(state, now + 1000, false).fails, LOCK_FAILS);
    assert.equal(nextLockState(state, now + LOCK_MS + 1, true).fails, 0);

    const csv = tableToCsv(["메모"], [["=cmd|'+A'", "@sum"]]);
    assert.equal(csv.charCodeAt(0), 0xfeff);
    assert.match(csv, /'=cmd\|'\+A'/);
    assert.match(csv, /'@sum/);
  });
});
