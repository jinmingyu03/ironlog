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
      <section className="relative overflow-hidden rounded-[2rem] border border-white/[0.08] bg-zinc-900/40 px-8 py-16 md:px-16 md:py-24">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-orange-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-80 w-80 rounded-full bg-rose-500/15 blur-3xl" />
        <div className="relative max-w-2xl">
          <span className="eyebrow">● 피트니스 기록 · 목표 계산</span>
          <h1 className="mt-6 text-5xl font-black leading-[1.05] tracking-tight md:text-6xl">
            기록이 쌓일수록<br />
            <span className="bg-gradient-to-r from-orange-400 to-rose-400 bg-clip-text text-transparent">다음 세트가 선명해집니다</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-zinc-400">
            체중, 식단, 운동, 수면 컨디션, 유산소를 한 곳에 모으고, 목적에 맞는 칼로리와 단백질 목표를 계산합니다.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/goal" className="btn-primary">목표 설정 시작하기</Link>
            <Link href="/backup" className="btn-ghost">백업 파일 가져오기</Link>
          </div>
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
    <div className="space-y-10">
      <section className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <span className="eyebrow">{today}</span>
          <h1 className="page-title">오늘의 요약</h1>
          <p className="page-sub">{GOAL_LABEL[profile.goal]}</p>
        </div>
        {light && (
          <div className="card !rounded-full !px-5 !py-3 text-sm font-medium">
            <span className="mr-2">{light.emoji}</span>{light.label}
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
    <Link href={href} className="card card-hover block">
      <p className="text-xs font-medium tracking-wide text-zinc-400">{title}</p>
      <div className="mt-1">{children}</div>
    </Link>
  );
}

function Ring({ title, value, goal, unit, pct, href }: { title: string; value: number; goal: number | null; unit: string; pct: number; href: string }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <Link href={href} className="card card-hover flex items-center gap-5">
      <div className="relative shrink-0">
        <svg width="76" height="76" viewBox="0 0 76 76" className="-rotate-90">
          <defs>
            <linearGradient id={`g-${unit}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fb923c" />
              <stop offset="100%" stopColor="#f43f5e" />
            </linearGradient>
          </defs>
          <circle cx="38" cy="38" r={r} stroke="rgba(255,255,255,0.06)" strokeWidth="7" fill="none" />
          <circle
            cx="38" cy="38" r={r} stroke={`url(#g-${unit})`} strokeWidth="7" fill="none" strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c - (c * Math.min(pct, 100)) / 100}
            className="transition-all duration-700"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-bold tabular-nums">{pct}%</span>
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium tracking-wide text-zinc-400">{title}</p>
        <p className="mt-1 truncate text-2xl font-black tabular-nums">{Math.round(value)}</p>
        <p className="truncate text-xs text-zinc-500">목표 {goal ?? "-"} {unit}</p>
      </div>
    </Link>
  );
}
