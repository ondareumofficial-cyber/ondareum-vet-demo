import assert from "node:assert/strict";
import test from "node:test";
import { POSTER_FILENAME, POSTER_HEADLINE, POSTER_HEIGHT, POSTER_WIDTH, reservationUrl } from "../lib/qr-poster.ts";
import { isImminentReservation, isRevisitTarget, smsDraft, smsHref, splitReminderRows } from "../lib/reminders.ts";

const NOW = new Date("2026-12-10T01:00:00.000Z");

test("imminent reservations are confirmed visits today or tomorrow in Seoul", () => {
  const today = { id: "1", name: "김민수", phone: "010-1111-2222", hopeDate: "2026-12-10 15:00", status: "예약확정", visitCount: null };
  const tomorrow = { ...today, id: "2", hopeDate: "2026.12.11 09:30" };
  const korean = { ...today, id: "3", hopeDate: "12월 11일 오후" };
  const later = { ...today, id: "4", hopeDate: "2026-12-12 10:00" };
  const waiting = { ...today, id: "5", status: "대기" };
  assert.equal(isImminentReservation(today, NOW), true);
  assert.equal(isImminentReservation(tomorrow, NOW), true);
  assert.equal(isImminentReservation(korean, NOW), true);
  assert.equal(isImminentReservation(later, NOW), false);
  assert.equal(isImminentReservation(waiting, NOW), false);
  const groups = splitReminderRows([today, tomorrow, korean, later, waiting, { ...today, id: "6", status: "방문완료", hopeDate: "2026-12-01" }], NOW);
  assert.deepEqual(groups.imminent.map((row) => row.id), ["1", "2", "3"]);
  assert.deepEqual(groups.revisit.map((row) => row.id), ["6"]);
  assert.equal(isRevisitTarget({ ...today, status: "방문완료" }), true);
  assert.equal(isRevisitTarget(today), false);
});

test("sms drafts and links keep invalid phones copy-only", () => {
  const row = { name: "김민수", hopeDate: "2026-12-11 15:00" };
  const draft = smsDraft("noshow", row);
  assert.match(draft, /온다름 동물병원/);
  assert.match(draft, /김민수/);
  assert.match(draft, /2026-12-11 15:00/);
  const href = smsHref("010-1234-5678", draft);
  assert.equal(href, `sms:01012345678?body=${encodeURIComponent(draft)}`);
  assert.equal(smsHref("전화/방문접수", draft), null);
  assert.match(smsDraft("revisit", row), /다시 들러/);
});

test("reservation poster url stays on the clinic home", () => {
  assert.equal(reservationUrl("http://127.0.0.1:3000"), "http://127.0.0.1:3000/");
  assert.equal(reservationUrl("http://127.0.0.1:3000/"), "http://127.0.0.1:3000/");
  assert.equal(reservationUrl("  "), "https://ondareum-vet-demo-lyart.vercel.app/");
  assert.equal(POSTER_WIDTH, 1240);
  assert.equal(POSTER_HEIGHT, 1754);
  assert.equal(POSTER_FILENAME, "ondareum-ai-reservation-qr.png");
  assert.match(POSTER_HEADLINE, /24시간 AI 실장/);
});
