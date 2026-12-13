import type { AppData } from "./store";

/** CSV 셀 이스케이프. 쉼표·따옴표·줄바꿈이 있으면 큰따옴표로 감싼다. */
function cell(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 헤더와 행으로 CSV 문자열을 만든다. Excel이 한글을 읽도록 UTF-8 BOM을 붙인다. */
export function toCsv(header: string[], rows: unknown[][]): string {
  const lines = [header, ...rows].map((r) => r.map(cell).join(","));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

/** 기록을 날짜 오름차순으로 정렬한 CSV 다섯 개(파일명 → 내용). */
export function buildCsvFiles(data: AppData): Record<string, string> {
  const byDate = <T extends { date: string }>(xs: T[]) => [...xs].sort((a, b) => a.date.localeCompare(b.date));

  return {
    "meals.csv": toCsv(
      ["날짜", "식사", "음식", "kcal", "탄수화물(g)", "단백질(g)", "지방(g)"],
      byDate(data.meals).map((m) => [m.date, m.slot ?? "", m.name, m.kcal, m.carbsG, m.proteinG, m.fatG]),
    ),
    "weights.csv": toCsv(
      ["날짜", "체중(kg)"],
      byDate(data.weights).map((w) => [w.date, w.weightKg]),
    ),
    "sets.csv": toCsv(
      ["날짜", "종목", "중량(kg)", "반복", "휴식(초)"],
      byDate(data.sets).map((s) => [s.date, s.exercise, s.weightKg, s.reps, s.restSec]),
    ),
    "sleep.csv": toCsv(
      ["날짜", "수면(시간)", "피로도(1~5)", "근육통(1~5)"],
      byDate(data.sleep).map((s) => [s.date, s.hours, s.fatigue, s.soreness]),
    ),
    "cardio.csv": toCsv(
      ["날짜", "종목", "시간(분)", "소모 kcal"],
      byDate(data.cardio).map((c) => [c.date, c.type, c.minutes, c.kcal]),
    ),
  };
}

/* ---------- 최소 ZIP 작성기 (무압축, STORE 방식) ---------- */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** 파일 여러 개를 ZIP Blob으로 묶는다. 각 항목은 압축 없이 저장한다. */
export function buildZip(files: Record<string, string>, dosTime = 0, dosDate = 0): Blob {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  const u16 = (v: number) => [v & 0xff, (v >>> 8) & 0xff];
  const u32 = (v: number) => [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff];

  for (const [name, text] of Object.entries(files)) {
    const nameBytes = enc.encode(name);
    const data = enc.encode(text);
    const crc = crc32(data);
    // 지역 파일 헤더 (flags 0x0800: 파일명 UTF-8)
    const local = new Uint8Array([
      ...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(dosTime), ...u16(dosDate),
      ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nameBytes.length), ...u16(0),
    ]);
    parts.push(local, nameBytes, data);

    central.push(
      new Uint8Array([
        ...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(dosTime), ...u16(dosDate),
        ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nameBytes.length), ...u16(0), ...u16(0),
        ...u16(0), ...u16(0), ...u32(0), ...u32(offset),
      ]),
      nameBytes,
    );
    offset += local.length + nameBytes.length + data.length;
  }

  const centralSize = central.reduce((s, b) => s + b.length, 0);
  const count = Object.keys(files).length;
  const end = new Uint8Array([
    ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(count), ...u16(count),
    ...u32(centralSize), ...u32(offset), ...u16(0),
  ]);

  return new Blob([...parts, ...central, end] as BlobPart[], { type: "application/zip" });
}
