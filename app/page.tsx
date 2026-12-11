"use client";

import Link from "next/link";
import { useAppData, useToday } from "@/lib/store";
import {
  GOAL_LABEL,
  carbPaybackG,
  conditionScore,
  movingAverage,
  targetKcal,
  targetProtein,
  trafficLight,
} from "@/lib/calc";

export default function Dashboard() {
  const { data, loaded } = useAppData();
  const [today] = useToday();

  if (!loaded) return <p className="text-zinc-500">불러오는 중...</p>;

  const { profile, weights, meals, sets, sleep, cardio } = data;

  if (!profile) {
    return (
      <section className="relative overflow-hidden rounded-3xl border border-zinc-800 bg-gradient-to-br from-zinc-900 via-zinc-900 to-orange-950/40 p-10 text-center md:p-16">
        <p className="text-xs font-semibold tracking-[0.3em] text-orange-500">IRONLOG</p>
        <h1 className="mt-4 text-4xl font-black tracking-tight md:text-5xl">
          기록이 쌓일수록<br />다음 세트가 선명해집니다
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-zinc-400">
          체중, 식단, 운동, 수면 컨디션, 유산소를 한 곳에 모으고 목적에 맞는 칼로리와 단백질 목표를 계산합니다.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/goal" className="btn-primary">목표 설정 시작</Link>
          <Link href="/backup" className="btn-ghost">백업 파일 가져오기</Link>
        </div>
      </section>
    );
  }

  const latest = [...weights].sort((a, b) => b.date.localeCompare(a.date))[0];
  const kcalGoal = latest ? targetKcal(profile, latest.weightKg) : null;
  const proteinGoal = latest ? targetProtein(profile, latest.weightKg) : null;

  const todayMeals = meals.filter((m) => m.date === today);
  const kcalEaten = todayMeals.reduce((s, m) => s + m.kcal, 0);
  const proteinEaten = todayMeals.reduce((s, m) => s + m.proteinG, 0);
  const todayCardio = cardio.filter((c) => c.date === today);
  const burned = todayCardio.reduce((s, c) => s + c.kcal, 0);
  const payback = carbPaybackG(burned);

  const todaySleep = sleep.find((s) => s.date === today);
  const score = todaySleep ? conditionScore(todaySleep.hours, todaySleep.fatigue, todaySleep.soreness) : null;
  const light = score !== null ? trafficLight(score) : null;

  const todaySets = sets.filter((s) => s.date === today);
  const volume = Math.round(todaySets.reduce((s, x) => s + x.weightKg * x.reps, 0));

  const ma = movingAverage(weights);
  const lastMa = ma.length ? ma[ma.length - 1].ma : null;
  const weekAgo = ma.length >= 8 ? ma[ma.length - 8].ma : null;
  const trend = lastMa !== null && weekAgo !== null ? Math.round((lastMa - weekAgo) * 10) / 10 : null;

  const pctOf = (v: number, g: number | null) => (g ? Math.min(100, Math.round((v / g) * 100)) : 0);

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-widest text-orange-500">{today}</p>
          <h1 className="page-title mt-1">오늘의 요약</h1>
          <p className="page-sub">{GOAL_LABEL[profile.goal]}</p>
        </div>
        {light && (
          <div className="rounded-full border border-zinc-800 bg-zinc-900 px-4 py-2 text-sm">
            {light.emoji} {light.label}
          </div>
        )}
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        <Ring
          title="칼로리"
          value={kcalEaten}
          goal={kcalGoal}
          unit="kcal"
          pct={pctOf(kcalEaten, kcalGoal)}
          href="/diet"
        />
        <Ring
          title="단백질"
          value={proteinEaten}
          goal={proteinGoal}
          unit="g"
          pct={pctOf(proteinEaten, proteinGoal)}
          href="/diet"
        />
        <Card title="현재 체중" href="/weight">
          <p className="stat-value">{latest ? `${latest.weightKg}` : "-"}<span className="ml-1 text-base font-semibold text-zinc-500">kg</span></p>
          <p className="mt-2 text-xs text-zinc-500">
            {lastMa ? `7일 평균 ${lastMa}kg` : "체중을 기록해 보세요"}
            {trend !== null && (
              <span className={trend <= 0 ? " text-emerald-400" : " text-orange-400"}>
                {" "}· 1주 {trend > 0 ? "+" : ""}{trend}kg
              </span>
            )}
          </p>
        </Card>
        <Card title="컨디션" href="/sleep">
          <p className="stat-value">{score !== null ? score : "-"}<span className="ml-1 text-base font-semibold text-zinc-500">/ 100</span></p>
          <p className="mt-2 text-xs text-zinc-500">
            {light ? `${light.emoji} 목표 중량 ${light.adjustPct === 0 ? "유지" : `${light.adjustPct}%`}` : "오늘 체크인 전"}
          </p>
        </Card>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Card title="오늘 운동" href="/workout">
          {todaySets.length === 0 ? (
            <p className="text-sm text-zinc-500">아직 기록된 세트가 없습니다.</p>
          ) : (
            <p className="text-sm text-zinc-300">
              <span className="text-2xl font-black text-zinc-100">{todaySets.length}</span> 세트 · 총 볼륨 <span className="font-semibold">{volume.toLocaleString()} kg</span>
            </p>
          )}
        </Card>
        <Card title="유산소 · 탄수화물 페이백" href="/cardio">
          <p className="text-sm text-zinc-300">
            소모 <span className="font-semibold">{burned} kcal</span>
            {payback > 0 && <> · 탄수화물 <span className="font-semibold text-emerald-400">+{payback}g</span> 추가 가능</>}
          </p>
          {burned === 0 && <p className="mt-2 text-xs text-zinc-500">오늘 유산소 기록이 없습니다.</p>}
        </Card>
      </section>
    </div>
  );
}

function Card({ title, href, children }: { title: string; href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="card block transition hover:border-orange-500/50">
      <p className="text-xs font-medium text-zinc-400">{title}</p>
      <div className="mt-1">{children}</div>
    </Link>
  );
}

function Ring({ title, value, goal, unit, pct, href }: { title: string; value: number; goal: number | null; unit: string; pct: number; href: string }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <Link href={href} className="card flex items-center gap-4 transition hover:border-orange-500/50">
      <svg width="64" height="64" viewBox="0 0 64 64" className="shrink-0 -rotate-90">
        <circle cx="32" cy="32" r={r} stroke="#27272a" strokeWidth="6" fill="none" />
        <circle
          cx="32" cy="32" r={r} stroke="#f97316" strokeWidth="6" fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (c * pct) / 100}
        />
      </svg>
      <div className="min-w-0">
        <p className="text-xs font-medium text-zinc-400">{title}</p>
        <p className="mt-0.5 truncate text-xl font-black tabular-nums">
          {Math.round(value)}
          <span className="text-xs font-semibold text-zinc-500"> / {goal ?? "-"} {unit}</span>
        </p>
        <p className="text-xs text-zinc-500">{pct}% 달성</p>
      </div>
    </Link>
  );
}
