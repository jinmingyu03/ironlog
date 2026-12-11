"use client";

import { useRef, useState } from "react";

export interface ParsedMeal {
  name: string;
  amount?: string;
  kcal: number;
  carbsG: number;
  proteinG: number;
  fatG: number;
  source?: string;
}

/** 모바일 업로드 용량을 줄이기 위해 긴 변 1280px JPEG로 축소 */
async function fileToBase64(file: File): Promise<{ data: string; mimeType: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL("image/jpeg", 0.85);
  return { data: url.split(",")[1], mimeType: "image/jpeg" };
}

export default function AiMealInput({ onSave }: { onSave: (items: ParsedMeal[]) => void }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [items, setItems] = useState<ParsedMeal[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [image, setImage] = useState<{ data: string; mimeType: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const analyze = async () => {
    if (!text.trim() && !image) {
      setErr("음식을 입력하거나 사진을 올려 주세요.");
      return;
    }
    setLoading(true);
    setErr("");
    try {
      const res = await fetch("/api/parse-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, imageBase64: image?.data, mimeType: image?.mimeType }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "분석에 실패했습니다.");
      setItems(json.items as ParsedMeal[]);
      setNotice(json.notice ?? null);
      if ((json.items as ParsedMeal[]).length === 0 && !json.notice) {
        setErr("인식된 음식이 없습니다. 음식 이름을 조금 더 구체적으로 적어 주세요.");
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "분석에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const onFile = async (file: File) => {
    const b64 = await fileToBase64(file);
    setImage(b64);
    setPreview(URL.createObjectURL(file));
  };

  const updateItem = (i: number, patch: Partial<ParsedMeal>) =>
    setItems((prev) => prev?.map((it, idx) => (idx === i ? { ...it, ...patch } : it)) ?? null);

  const removeItem = (i: number) =>
    setItems((prev) => prev?.filter((_, idx) => idx !== i) ?? null);

  const save = () => {
    if (!items || items.length === 0) return;
    onSave(items);
    setItems(null);
    setText("");
    setImage(null);
    setPreview(null);
  };

  return (
    <section className="card space-y-5">
      <div>
        <h2 className="section-title !mb-1">AI로 한 번에 입력</h2>
        <p className="text-xs text-zinc-500">
          여러 음식을 줄줄이 적거나 사진을 올리면 AI가 항목을 나누고 영양을 추정합니다. 결과는 저장 전에 수정할 수 있습니다.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_200px]">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder={"예: 아침에 계란 2개랑 햇반 한공기, 점심은 하림 닭가슴살 1팩에 샐러드, 저녁에 제육 1인분"}
          className="input resize-none"
        />
        <div className="flex flex-col gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onFile(f);
              e.target.value = "";
            }}
          />
          <button onClick={() => fileRef.current?.click()} className="btn-ghost w-full">
            {preview ? "사진 바꾸기" : "음식 사진 올리기"}
          </button>
          {preview && (
            <div className="relative overflow-hidden rounded-2xl border border-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="업로드한 음식 사진" className="h-28 w-full object-cover" />
              <button
                onClick={() => { setImage(null); setPreview(null); }}
                className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white"
              >
                제거
              </button>
            </div>
          )}
          <button onClick={analyze} disabled={loading} className="btn-primary w-full disabled:opacity-60">
            {loading ? "분석 중..." : "AI로 분석"}
          </button>
        </div>
      </div>

      {err && <p className="text-sm text-red-400">{err}</p>}

      {notice && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">{notice}</p>
      )}

      {items && (
        <div className="space-y-3">
          <p className="text-sm font-semibold text-zinc-200">분석 결과 ({items.length}개) · 확인 후 저장하세요</p>
          {items.length === 0 && <p className="text-sm text-zinc-500">인식된 음식이 없습니다.</p>}
          {items.map((it, i) => (
            <div key={i} className="grid gap-3 rounded-2xl border border-white/[0.08] bg-zinc-950/50 p-4 sm:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] sm:items-end">
              <div>
                <label className="label">음식 · 양</label>
                <input className="input" value={it.name} onChange={(e) => updateItem(i, { name: e.target.value })} />
                {it.amount && <p className="mt-1 text-xs text-zinc-500">{it.amount} {it.source === "search" ? "· 웹 검색 확인" : "· 추정치"}</p>}
              </div>
              <NumCell label="kcal" value={it.kcal} onChange={(v) => updateItem(i, { kcal: v })} />
              <NumCell label="탄수(g)" value={it.carbsG} onChange={(v) => updateItem(i, { carbsG: v })} />
              <NumCell label="단백(g)" value={it.proteinG} onChange={(v) => updateItem(i, { proteinG: v })} />
              <NumCell label="지방(g)" value={it.fatG} onChange={(v) => updateItem(i, { fatG: v })} />
              <button onClick={() => removeItem(i)} className="btn-ghost !text-red-400">삭제</button>
            </div>
          ))}
          {items.length > 0 && (
            <div className="flex gap-2">
              <button onClick={save} className="btn-primary">식단에 저장</button>
              <button onClick={() => setItems(null)} className="btn-ghost">결과 지우기</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function NumCell({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <label className="label">{label}</label>
      <input type="number" min="0" className="input" value={value} onChange={(e) => onChange(Number(e.target.value) || 0)} />
    </div>
  );
}
