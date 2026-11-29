import { formatDateTime, formatParty } from "./format";
import type { Consultation } from "./types";

const CSV_HEADERS = ["접수 시간", "보호자/반려동물명", "문의 내용 요약", "희망 예약일", "상태"];

function neutralizeFormula(value: string): string {
  if (/^[=+\-@\t\r]/.test(value) || /^[\t\r\n ]+[=+\-@]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

export function escapeCsvCell(value: unknown): string {
  const text = neutralizeFormula(String(value ?? ""));
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function consultationsToCsv(items: Consultation[]): string {
  const lines = [
    CSV_HEADERS.map((header) => escapeCsvCell(header)).join(","),
    ...items.map((item) =>
      [
        formatDateTime(item.createdAt),
        formatParty(item),
        item.inquirySummary,
        item.preferredDate,
        item.status,
      ]
        .map((cell) => escapeCsvCell(cell))
        .join(","),
    ),
  ];
  return `\uFEFF${lines.join("\r\n")}`;
}

export function tableToCsv(headers: string[], rows: string[][]): string {
  const lines = [headers, ...rows].map((row) => row.map((cell) => escapeCsvCell(cell)).join(","));
  return `\uFEFF${lines.join("\r\n")}`;
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
