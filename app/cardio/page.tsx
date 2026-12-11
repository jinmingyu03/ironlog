"use client";

import { useState } from "react";
import EmptyState from "@/components/EmptyState";
import { useAppData, useToday, uid } from "@/lib/store";
import type { CardioType } from "@/lib/store";
import { CARDIO_LABEL, CARDIO_MET, carbPaybackG, cardioKcal } from "@/lib/calc";

const TYPES: CardioType[] = ["run", "stairs", "incline", "cycle"];

export default function CardioPage() {
  const { data, loaded, update } = useAppData();
  const [date, setDate] = useToday();
  const [type, setType] = useState<CardioType>("stairs");
  const [minutes, setMinutes] = useState("20");
  const [err, setErr] = useState("");

  if (!loaded) return <p className="text-zinc-500">불러오는 중...</p>;

  const weightKg = data.weights.length
    ? [...data.weights].sort((a, b) => b.date.localeCompare(a.date))[0].weightKg
    : 70;
  const min = Number(minutes) || 0;
  const previewKcal = cardioKcal(type, min, weightKg);

  const add = () => {
    if (min <= 0) return setErr("시간을 입력하세요.");
    setErr("");
    update((prev) => ({
      ...prev,
      cardio: [...prev.cardio, { id: uid(), date, type, minutes: min, kcal: cardioKcal(type, min, weightKg) }],
    }));
  };

  const remove = (id: string) =>
    update((prev) => ({ ...prev, cardio: prev.cardio.filter((c) => c.id !== id) }));

  const dayItems = data.cardio.filter((c) => c.date === date);
  const dayKcal = dayItems.reduce((s, c) => s + c.kcal, 0);

  return (
    <div className="space-y-8">
      <section>
        <h1 className="page-title">유산소</h1>
        <p className="page-sub">
          METs 공식(소모 kcal = METs × 체중 × 시간)으로 계산합니다. 소모 칼로리의 50%는 탄수화물 예산으로 돌려드립니다.
          계산 체중은 최근 기록 체중({weightKg}kg)입니다.
        </p>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="card space-y-5">
          <div>
            <span className="label">운동 종류</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TYPES.map((t) => (
                <button
                  key={t}
                  onClick={() => setType(t)}
                  className={`rounded-xl border px-3 py-4 text-left transition ${
                    type === t ? "border-[#e8833a] bg-[#e8833a]/10" : "border-zinc-700 hover:border-zinc-500"
                  }`}
                >
                  <p className="text-sm font-semibold">{CARDIO_LABEL[t]}</p>
                  <p className="mt-1 text-xs text-zinc-500">{CARDIO_MET[t]} METs</p>
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="cdate">날짜</label>
              <input id="cdate" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="cmin">시간 (분)</label>
              <input id="cmin" type="number" min="1" className="input" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
            </div>
            <div className="flex items-end">
              <button onClick={add} className="btn-primary w-full">기록 추가</button>
            </div>
          </div>
          {err && <p className="text-sm text-red-400">{err}</p>}
          <p className="text-sm text-zinc-400">
            예상 소모 <span className="font-semibold text-zinc-100">{previewKcal} kcal</span> · 탄수화물 페이백{" "}
            <span className="font-semibold text-emerald-400">+{carbPaybackG(previewKcal)}g</span>
          </p>
        </div>

        <div className="card">
          <h2 className="section-title">{date} 합계</h2>
          <p className="stat-value">{dayKcal}<span className="ml-1 text-base text-zinc-500">kcal</span></p>
          <p className="mt-2 text-xs text-zinc-500">페이백 탄수화물 +{carbPaybackG(dayKcal)}g</p>
        </div>
      </section>

      <section className="card">
        <h2 className="section-title">{date} 기록</h2>
        {dayItems.length === 0 ? (
          <EmptyState title="유산소 기록 없음" hint="종목과 시간을 입력해 오늘 소모량을 기록하세요." />
        ) : (
          <ul className="divide-y divide-zinc-800">
            {dayItems.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-3 text-sm">
                <span className="font-medium">{CARDIO_LABEL[c.type]}</span>
                <span className="tabular-nums text-zinc-400">{c.minutes}분 · {c.kcal} kcal</span>
                <button onClick={() => remove(c.id)} className="text-xs text-red-400 hover:underline">삭제</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
