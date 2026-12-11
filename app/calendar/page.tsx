"use client";

import { useState } from "react";
import Link from "next/link";
import { useAppData, useToday } from "@/lib/store";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

function ymd(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export default function CalendarPage() {
  const { data, loaded } = useAppData();
  const [today] = useToday();
  const [cursor, setCursor] = useState<{ y: number; m: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  if (!loaded || !today) return <p className="text-zinc-500">불러오는 중...</p>;

  const base = cursor ?? { y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 };
  const first = new Date(base.y, base.m, 1).getDay();
  const days = new Date(base.y, base.m + 1, 0).getDate();

  const has = (date: string) => ({
    weight: data.weights.some((w) => w.date === date),
    meal: data.meals.some((m) => m.date === date),
    workout: data.sets.some((s) => s.date === date),
    cardio: data.cardio.some((c) => c.date === date),
    sleep: data.sleep.some((s) => s.date === date),
  });

  const move = (delta: number) => {
    const d = new Date(base.y, base.m + delta, 1);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };

  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const sel = selected ?? today;

  const dayWeight = data.weights.find((w) => w.date === sel);
  const dayMeals = data.meals.filter((m) => m.date === sel);
  const daySets = data.sets.filter((s) => s.date === sel);
  const dayCardio = data.cardio.filter((c) => c.date === sel);
  const daySleep = data.sleep.find((s) => s.date === sel);

  return (
    <div className="space-y-8">
      <section>
        <h1 className="page-title">캘린더</h1>
        <p className="page-sub">날짜를 누르면 그날의 체중, 식단, 운동, 유산소, 컨디션 기록을 볼 수 있습니다.</p>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="card">
          <div className="mb-5 flex items-center justify-between">
            <button onClick={() => move(-1)} className="btn-ghost">이전 달</button>
            <h2 className="text-lg font-bold">{base.y}년 {base.m + 1}월</h2>
            <button onClick={() => move(1)} className="btn-ghost">다음 달</button>
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
            {WEEK.map((w) => (
              <div key={w} className="py-2 font-medium text-zinc-500">{w}</div>
            ))}
            {cells.map((d, i) => {
              if (d === null) return <div key={`e${i}`} />;
              const date = ymd(base.y, base.m, d);
              const h = has(date);
              const count = Object.values(h).filter(Boolean).length;
              const isSel = date === sel;
              const isToday = date === today;
              return (
                <button
                  key={date}
                  onClick={() => setSelected(date)}
                  className={`flex aspect-square flex-col items-center justify-center rounded-xl border text-sm transition ${
                    isSel ? "border-orange-500 bg-orange-500/15" : "border-zinc-800 hover:border-zinc-600"
                  } ${isToday ? "font-black text-orange-400" : ""}`}
                >
                  {d}
                  <span className="mt-1 flex gap-0.5">
                    {Array.from({ length: Math.min(count, 4) }).map((_, k) => (
                      <span key={k} className="h-1 w-1 rounded-full bg-orange-500" />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="card space-y-5">
          <div>
            <p className="text-xs text-zinc-500">선택한 날짜</p>
            <h2 className="text-xl font-bold">{sel}</h2>
          </div>

          <Block title="체중">
            {dayWeight ? `${dayWeight.weightKg} kg` : "기록 없음"}
          </Block>
          <Block title="식단">
            {dayMeals.length === 0 ? "기록 없음" : (
              <ul className="space-y-1">
                {dayMeals.map((m) => <li key={m.id}>{m.name} · {m.kcal} kcal</li>)}
              </ul>
            )}
          </Block>
          <Block title="운동">
            {daySets.length === 0 ? "기록 없음" : `${daySets.length}세트 · ${[...new Set(daySets.map((s) => s.exercise))].join(", ")}`}
          </Block>
          <Block title="유산소">
            {dayCardio.length === 0 ? "기록 없음" : `${dayCardio.reduce((s, c) => s + c.minutes, 0)}분 · ${dayCardio.reduce((s, c) => s + c.kcal, 0)} kcal`}
          </Block>
          <Block title="컨디션">
            {daySleep ? `수면 ${daySleep.hours}시간 · 피로 ${daySleep.fatigue} · 근육통 ${daySleep.soreness}` : "기록 없음"}
          </Block>

          <div className="grid grid-cols-2 gap-2 pt-2 text-sm">
            <Link href="/weight" className="btn-ghost">체중 수정</Link>
            <Link href="/diet" className="btn-ghost">식단 수정</Link>
            <Link href="/workout" className="btn-ghost">운동 수정</Link>
            <Link href="/sleep" className="btn-ghost">컨디션 수정</Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-xs font-medium text-zinc-400">{title}</p>
      <div className="text-sm text-zinc-200">{children}</div>
    </div>
  );
}
