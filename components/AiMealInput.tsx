"use client";

import { useState } from "react";

export interface ParsedMeal {
  name: string;
  amount?: string;
  /** 식사 시간(아침/점심/저녁/간식). 같은 값끼리 한 식사 번호로 묶인다. */
  meal?: string;
  kcal: number;
  carbsG: number;
  proteinG: number;
  fatG: number;
  source?: string;
}

export default function AiMealInput({ onSave }: { onSave: (items: ParsedMeal[]) => void }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [items, setItems] = useState<ParsedMeal[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const analyze = async () => {
    if (!text.trim()) {
      setErr("음식을 입력해 주세요.");
      return;
    }
    setLoading(true);
    setErr("");
    try {
      const res = await fetch("/api/parse-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "분석에 실패했습니다. 아래 수동 입력으로 직접 적어 저장할 수 있습니다.");
      setItems(json.items as ParsedMeal[]);
      setNotice(json.notice ?? null);
      if ((json.items as ParsedMeal[]).length === 0) {
        setErr("인식된 음식이 없습니다. 다르게 적거나, 아래 수동 입력으로 직접 적어 저장해 주세요.");
      }
    } catch (e) {
      // 네트워크 자체가 끊긴 경우(fetch 실패)도 같은 안내로 묶는다
      const msg = e instanceof TypeError
        ? "인터넷 연결을 확인해 주세요. 연결이 안 되면 아래 수동 입력으로 직접 적어 저장할 수 있습니다."
        : e instanceof Error
          ? e.message
          : "분석에 실패했습니다. 아래 수동 입력으로 직접 적어 저장할 수 있습니다.";
      setErr(msg);
    } finally {
      setLoading(false);
    }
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
    setNotice(null);
  };

  return (
    <section className="card space-y-5">
      <div>
        <h2 className="section-title !mb-1">텍스트로 한 번에 입력</h2>
        <p className="text-xs text-zinc-500">
          여러 음식을 줄줄이 적으면 항목을 나누고 영양을 계산합니다. 결과는 저장 전에 수정할 수 있습니다.
        </p>
        <p className="mt-2 text-xs text-amber-300/80">
          인터넷 검색 기반의 추정치라 실제 영양성분과 차이가 있을 수 있습니다. 정확한 기록을 원하면 직접 입력해 주세요.
        </p>
      </div>

      <div className="space-y-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder={"예: 아침에 계란 2개랑 햇반 한공기, 점심은 닭가슴살 1팩에 샐러드, 저녁에 제육 1인분"}
          className="input resize-none"
        />
        <button onClick={analyze} disabled={loading} className="btn-primary w-full disabled:opacity-60">
          {loading ? "분석 중..." : "분석하기"}
        </button>
      </div>

      {err && <p className="text-sm text-red-400">{err}</p>}

      {notice && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">{notice}</p>
      )}

      {items && items.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-semibold text-zinc-200">분석 결과 ({items.length}개) · 확인 후 저장하세요</p>
          {items.map((it, i) => (
            <div key={i} className="grid gap-3 rounded-2xl border border-white/[0.08] bg-zinc-950/50 p-4 sm:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] sm:items-end">
              <div>
                <label className="label">음식 · 양</label>
                <input className="input" value={it.name} onChange={(e) => updateItem(i, { name: e.target.value })} />
                {it.amount && <p className="mt-1 text-xs text-zinc-500">{it.amount} · 추정치</p>}
              </div>
              <NumCell label="kcal" value={it.kcal} onChange={(v) => updateItem(i, { kcal: v })} />
              <NumCell label="탄수(g)" value={it.carbsG} onChange={(v) => updateItem(i, { carbsG: v })} />
              <NumCell label="단백(g)" value={it.proteinG} onChange={(v) => updateItem(i, { proteinG: v })} />
              <NumCell label="지방(g)" value={it.fatG} onChange={(v) => updateItem(i, { fatG: v })} />
              <button onClick={() => removeItem(i)} className="btn-ghost !text-red-400">삭제</button>
            </div>
          ))}
          <div className="flex gap-2">
            <button onClick={save} className="btn-primary">식단에 저장</button>
            <button onClick={() => setItems(null)} className="btn-ghost">결과 지우기</button>
          </div>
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
