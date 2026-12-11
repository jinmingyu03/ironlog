"use client";

import Link from "next/link";
import { useAppData, useToday } from "@/lib/store";
import { GOAL_LABEL, movingAverage, targetKcal, targetProtein } from "@/lib/calc";

export default function Dashboard() {
  const { data, loaded } = useAppData();
  const [today] = useToday();
  if (!loaded) return <p className="text-zinc-500">불러오는 중...</p>;

  const { profile, weights, meals, sets } = data;
  const todayMeals = meals.filter((m) => m.date === today);
  const todaySets = sets.filter((s) => s.date === today);
  const latest = [...weights].sort((a, b) => b.date.localeCompare(a.date))[0];
  const ma = movingAverage(weights);
  const lastMa = ma.length ? ma[ma.length - 1].ma : null;

  const kcalTarget = profile && latest ? targetKcal(profile, latest.weightKg) : null;
  const proteinTarget = profile && latest ? targetProtein(profile, latest.weightKg) : null;
  const kcalEaten = todayMeals.reduce((s, m) => s + m.kcal, 0);
  const proteinEaten = todayMeals.reduce((s, m) => s + m.proteinG, 0);

  if (!profile) {
    return (
      <section className="card text-center">
        <h1 className="mb-2 text-2xl font-bold">IRONLOG에 오신 것을 환영합니다</h1>
        <p className="mb-6 text-zinc-400">먼저 목표와 신체 정보를 설정하면 칼로리 목표가 계산됩니다.</p>
        <Link href="/goal" className="btn-primary">목표 설정하기</Link>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold">오늘의 요약</h1>
        <p className="text-sm text-zinc-400">{today} · {GOAL_LABEL[profile.goal]}</p>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Stat title="현재 체중" value={latest ? `${latest.weightKg} kg` : "-"} sub={lastMa ? `7일 평균 ${lastMa} kg` : "체중을 기록해 보세요"} href="/weight" />
        <Stat title="오늘 칼로리" value={`${kcalEaten} / ${kcalTarget ?? "-"} kcal`} sub={kcalTarget ? `남은 ${Math.max(0, kcalTarget - kcalEaten)} kcal` : "목표 설정 필요"} href="/diet" />
        <Stat title="오늘 단백질" value={`${proteinEaten} / ${proteinTarget ?? "-"} g`} sub={proteinTarget ? `남은 ${Math.max(0, proteinTarget - proteinEaten)} g` : "목표 설정 필요"} href="/diet" />
      </section>

      <section className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">오늘 운동</h2>
          <Link href="/workout" className="text-sm text-orange-400 hover:underline">기록하기</Link>
        </div>
        {todaySets.length === 0 ? (
          <p className="text-sm text-zinc-500">아직 기록된 세트가 없습니다.</p>
        ) : (
          <p className="text-sm text-zinc-300">{todaySets.length}세트 기록됨 · 총 볼륨 {Math.round(todaySets.reduce((s, x) => s + x.weightKg * x.reps, 0))} kg</p>
        )}
      </section>
    </div>
  );
}

function Stat({ title, value, sub, href }: { title: string; value: string; sub: string; href: string }) {
  return (
    <Link href={href} className="card block transition hover:border-orange-500/60">
      <p className="text-xs text-zinc-400">{title}</p>
      <p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-zinc-500">{sub}</p>
    </Link>
  );
}
