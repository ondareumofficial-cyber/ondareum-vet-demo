"use client";

import { useEffect, useRef } from "react";
import { CLINIC_NAME } from "@/lib/clinic-info";
import { POSTER_FILENAME, POSTER_HEADLINE, POSTER_HEIGHT, POSTER_HOURS, POSTER_WIDTH, currentReservationUrl } from "@/lib/qr-poster";
import QRCode from "qrcode";

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const chars = [...text];
  let line = "";
  let cursor = y;
  for (const char of chars) {
    const next = line + char;
    if (ctx.measureText(next).width > maxWidth && line) {
      ctx.fillText(line, x, cursor);
      line = char;
      cursor += lineHeight;
    } else {
      line = next;
    }
  }
  if (line) ctx.fillText(line, x, cursor);
  return cursor;
}

async function drawPoster(url: string): Promise<HTMLCanvasElement> {
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, url, { width: 760, margin: 1, errorCorrectionLevel: "H" });
  await document.fonts.load('700 64px "Noto Sans KR Text"');
  await document.fonts.load('500 36px "Noto Sans KR Text"');
  const poster = document.createElement("canvas");
  poster.width = POSTER_WIDTH;
  poster.height = POSTER_HEIGHT;
  const ctx = poster.getContext("2d");
  if (!ctx) return poster;
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(0, 0, POSTER_WIDTH, 28);
  ctx.fillStyle = "#0F766E";
  ctx.font = '700 28px "Noto Sans KR Text", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("예약 안내", POSTER_WIDTH / 2, 110);
  ctx.fillStyle = "#0F172A";
  ctx.font = '700 54px "Noto Sans KR Text", sans-serif';
  wrapText(ctx, CLINIC_NAME, POSTER_WIDTH / 2, 190, 1040, 68);
  ctx.font = '600 36px "Noto Sans KR Text", sans-serif';
  ctx.fillStyle = "#134E4A";
  wrapText(ctx, POSTER_HEADLINE, POSTER_WIDTH / 2, 360, 1000, 52);
  const qrSize = 760;
  const qrX = (POSTER_WIDTH - qrSize) / 2;
  const qrY = 560;
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "#0F172A";
  ctx.lineWidth = 4;
  ctx.fillRect(qrX - 28, qrY - 28, qrSize + 56, qrSize + 56);
  ctx.strokeRect(qrX - 28, qrY - 28, qrSize + 56, qrSize + 56);
  ctx.drawImage(qr, qrX, qrY, qrSize, qrSize);
  ctx.fillStyle = "#334155";
  ctx.font = '500 30px "Noto Sans KR Text", sans-serif';
  wrapText(ctx, POSTER_HOURS, POSTER_WIDTH / 2, 1460, 1000, 42);
  ctx.fillStyle = "#0F172A";
  ctx.font = '700 28px "Noto Sans KR Text", sans-serif';
  ctx.fillText(url, POSTER_WIDTH / 2, 1660);
  return poster;
}

export function QrPosterModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const previewRef = useRef<HTMLCanvasElement>(null);
  const url = currentReservationUrl();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !previewRef.current) return;
    let active = true;
    void QRCode.toCanvas(previewRef.current, url, { width: 280, margin: 1, errorCorrectionLevel: "M" }).catch(() => {
      if (active && previewRef.current) previewRef.current.getContext("2d")?.clearRect(0, 0, 280, 280);
    });
    return () => {
      active = false;
    };
  }, [open, url]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0F172A]/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-poster-title"
        className="my-6 w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="qr-poster-title" className="text-lg font-semibold text-[#0F172A]">
            예약 QR코드
          </h2>
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-medium text-[#0F172A]">
            닫기
          </button>
        </div>
        <div className="mx-auto mt-4 aspect-[1240/1754] max-h-[70vh] w-full overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] px-5 py-6 text-center">
          <p className="text-xs font-semibold text-[#0F766E]">예약 안내</p>
          <p className="mt-2 text-base font-semibold leading-snug text-[#0F172A]">{CLINIC_NAME}</p>
          <p className="mt-3 text-sm font-medium leading-6 text-[#134E4A]">{POSTER_HEADLINE}</p>
          <canvas ref={previewRef} width={280} height={280} className="mx-auto mt-4 rounded-xl bg-white" aria-label="예약 페이지 QR코드" />
          <p className="mt-4 text-xs leading-5 text-slate-600">{POSTER_HOURS}</p>
          <p className="mt-2 break-all text-xs font-semibold text-[#0F172A]">{url}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            void drawPoster(url).then((poster) => {
              const link = document.createElement("a");
              link.href = poster.toDataURL("image/png");
              link.download = POSTER_FILENAME;
              link.click();
            });
          }}
          className="mt-4 w-full rounded-xl bg-[#0F172A] py-2.5 text-sm font-semibold text-white"
        >
          PNG 이미지 다운로드
        </button>
      </div>
    </div>
  );
}
