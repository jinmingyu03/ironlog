"use client";

import Link from "next/link";
import { useAppData, useCurrentYear, useToday } from "@/lib/store";
import {
  GOAL_LABEL,
  carbPaybackG,
  conditionScore,
  dailyKcalTarget,
  movingAverage,
  targetProtein,
  trafficLight,
} from "@/lib/calc";

export default function Dashboard() {
  const { data, loaded } = useAppData();
  const [today] = useToday();
  const year = useCurrentYear();

  if (!loaded) return <p className="font-mono text-xs uppercase tracking-widest text-zinc-600">loading...</p>;

  const { profile, weights, meals, sets, sleep, cardio } = data;

  if (!profile) {
    return (
      <section className="grid gap-12 py-10 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <div>
          <p className="eyebrow">Strength · Log · Repeat</p>
          <h1 className="page-title">
            Lift.<br />
            Log.<br />
            <span className="text-accent">Repeat.</span>
          </h1>
          <p className="page-sub">
            체중, 식단, 운동, 컨디션, 유산소를 한 곳에 모읍니다. 목적에 맞는 칼로리와 단백질 목표를 계산하고, 기록이 쌓일수록 다음 세트가 선명해집니다.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/goal" className="btn-primary">Set goal →</Link>
            <Link href="/backup" className="btn-ghost">Import data</Link>
          </div>
        </div>
        <ul className="divide-y divide-white/10 border-y border-white/10 font-mono text-xs uppercase tracking-[0.15em] text-zinc-500">
          {["01 Weight · 7일 추세", "02 Diet · 텍스트 입력", "03 Workout · 5x5 / 5-3-1", "04 Recovery · 컨디션 신호등", "05 Cardio · 페이백", "06 Calendar · 과거 기록"].map((t) => (
            <li key={t} className="py-3">{t}</li>
          ))}
        </ul>
      </section>
    );
  }

  const latest = [...weights].sort((a, b) => b.date.localeCompare(a.date))[0];
  const kcalGoal = latest && year && today ? dailyKcalTarget(profile, latest.weightKg, year, today) : null;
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

  const pct = (v: number, g: number | null) => (g ? Math.min(100, Math.round((v / g) * 100)) : 0);

  return (
    <div className="space-y-14">
      <section className="grid gap-8 border-b border-white/10 pb-12 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <p className="eyebrow">{today}</p>
          <h1 className="page-title">Today</h1>
          <p className="page-sub">{GOAL_LABEL[profile.goal]}</p>
        </div>
        {light && (
          <div className="flex items-center gap-3 border border-white/15 px-5 py-3 font-mono text-xs uppercase tracking-[0.15em]">
            <span>{light.emoji}</span>
            <span>{light.label}</span>
          </div>
        )}
      </section>

      <section className="grid gap-px bg-white/10 md:grid-cols-4">
        <Link href="/diet" className="group flex items-center gap-6 bg-black p-6 transition hover:bg-white/[0.03]">
          <Ring
            pct={pct(kcalEaten, kcalGoal)}
            center={kcalGoal === null ? "-" : `${pct(kcalEaten, kcalGoal)}%`}
          />
          <div>
            <p className="label">Calories</p>
            <p className="stat-value">{Math.round(kcalEaten)}</p>
            <p className="mt-2 font-mono text-[11px] text-zinc-500">
              / {kcalGoal ?? "-"} kcal
              {kcalGoal !== null && kcalEaten > kcalGoal && <span className="text-rose-400"> · +{Math.round(kcalEaten - kcalGoal)}</span>}
            </p>
            {kcalGoal !== null && kcalEaten >= kcalGoal && kcalEaten > 0 && (
              <p className="mt-1 font-mono text-[11px] text-accent">오늘 목표 달성</p>
            )}
          </div>
        </Link>
        <Link href="/diet" className="group flex items-center gap-6 bg-black p-6 transition hover:bg-white/[0.03]">
          <Ring pct={pct(proteinEaten, proteinGoal)} center={proteinGoal === null ? "-" : `${pct(proteinEaten, proteinGoal)}%`} />
          <div>
            <p className="label">Protein</p>
            <p className="stat-value">{Math.round(proteinEaten)}</p>
            <p className="mt-2 font-mono text-[11px] text-zinc-500">/ {proteinGoal ?? "-"} g</p>
            {proteinGoal !== null && proteinEaten >= proteinGoal && proteinEaten > 0 && (
              <p className="mt-1 font-mono text-[11px] text-accent">오늘 목표 달성</p>
            )}
          </div>
        </Link>
        <Link href="/weight" className="group bg-black p-6 transition hover:bg-white/[0.03]">
          <p className="label">Weight</p>
          <p className="stat-value">{latest ? latest.weightKg : "—"}<span className="ml-1 text-base text-zinc-600">kg</span></p>
          <p className="mt-3 font-mono text-[11px] text-zinc-500">
            {lastMa ? `7d avg ${lastMa}` : "기록 필요"}
            {trend !== null && <span className={trend <= 0 ? " text-accent" : " text-rose-400"}> · {trend > 0 ? "+" : ""}{trend}/wk</span>}
          </p>
        </Link>
        <Link href="/sleep" className="group bg-black p-6 transition hover:bg-white/[0.03]">
          <p className="label">Recovery</p>
          <p className="stat-value">{score ?? "—"}<span className="ml-1 text-base text-zinc-600">/100</span></p>
          <p className="mt-3 font-mono text-[11px] text-zinc-500">
            {light ? `${light.emoji} ${light.adjustPct === 0 ? "목표 중량 유지" : `목표 중량 ${light.adjustPct}%`}` : "체크인 전"}
          </p>
        </Link>
      </section>

      <section className="grid gap-px bg-white/10 md:grid-cols-2">
        <Link href="/workout" className="group bg-black p-8 transition hover:bg-white/[0.03]">
          <p className="label">Workout</p>
          {todaySets.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500">오늘 기록된 세트가 없습니다.</p>
          ) : (
            <p className="mt-3 font-mono text-sm text-zinc-300">
              <span className="text-4xl font-bold text-zinc-100">{todaySets.length}</span> sets · volume <span className="text-accent">{volume.toLocaleString()} kg</span>
            </p>
          )}
          <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.15em] text-zinc-600 group-hover:text-accent">Open →</p>
        </Link>
        <Link href="/cardio" className="group bg-black p-8 transition hover:bg-white/[0.03]">
          <p className="label">Cardio · Carb payback</p>
          <p className="mt-3 font-mono text-sm text-zinc-300">
            burned <span className="text-zinc-100">{burned} kcal</span>
            {payback > 0 && <> · +<span className="text-accent">{payback} g</span> carbs</>}
          </p>
          {burned === 0 && <p className="mt-3 text-sm text-zinc-500">오늘 유산소 기록이 없습니다.</p>}
          <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.15em] text-zinc-600 group-hover:text-accent">Open →</p>
        </Link>
      </section>
    </div>
  );
}

/** 하루 할당량 링. pct가 100이 되면 원이 완전히 채워진다. center는 가운데 표시 문구. */
function Ring({ pct, center }: { pct: number; center: string }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  const done = pct >= 100;
  return (
    <div className="relative h-28 w-28 shrink-0">
      <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
        <circle cx="55" cy="55" r={r} fill="none" stroke="currentColor" strokeWidth="8" className="text-white/10" />
        <circle
          cx="55"
          cy="55"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          className={`transition-all duration-700 ${done ? "text-accent" : "text-accent/70"}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center font-mono text-[11px] font-bold leading-tight tabular-nums">
        {center}
      </div>
    </div>
  );
}

function Metric({ href, label, value, unit, pct }: { href: string; label: string; value: number; unit: string; pct: number }) {
  return (
    <Link href={href} className="group bg-black p-6 transition hover:bg-white/[0.03]">
      <p className="label">{label}</p>
      <p className="stat-value">{value}</p>
      <p className="mt-2 font-mono text-[11px] text-zinc-500">{unit}</p>
      <div className="mt-4 h-px w-full bg-white/10">
        <div className="h-px bg-accent transition-all duration-700" style={{ width: `${pct}%` }} />
      </div>
    </Link>
  );
}
