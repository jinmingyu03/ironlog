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

  if (!loaded) return <p className="font-mono text-xs uppercase tracking-widest text-zinc-600">loading...</p>;

  const { profile, weights, meals, sets, sleep, cardio } = data;

  if (!profile) {
    return (
      <section className="grid gap-12 py-10 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <div>
          <p className="eyebrow">Strength 쨌 Log 쨌 Repeat</p>
          <h1 className="page-title">
            Lift.<br />
            Log.<br />
            <span className="text-accent">Repeat.</span>
          </h1>
          <p className="page-sub">
            泥댁쨷, ?앸떒, ?대룞, 而⑤뵒?? ?좎궛?뚮? ??怨녹뿉 紐⑥쓭?덈떎. 紐⑹쟻??留욌뒗 移쇰줈由ъ? ?⑤갚吏?紐⑺몴瑜?怨꾩궛?섍퀬, 湲곕줉???볦씪?섎줉 ?ㅼ쓬 ?명듃媛 ?좊챸?댁쭛?덈떎.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/goal" className="btn-primary">Set goal ??/Link>
            <Link href="/backup" className="btn-ghost">Import data</Link>
          </div>
        </div>
        <ul className="divide-y divide-white/10 border-y border-white/10 font-mono text-xs uppercase tracking-[0.15em] text-zinc-500">
          {["01 Weight 쨌 7??異붿꽭", "02 Diet 쨌 AI ?낅젰", "03 Workout 쨌 5x5 / 5-3-1", "04 Recovery 쨌 而⑤뵒???좏샇??, "05 Cardio 쨌 ?섏씠諛?, "06 Calendar 쨌 怨쇨굅 湲곕줉"].map((t) => (
            <li key={t} className="py-3">{t}</li>
          ))}
        </ul>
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
        <Metric href="/diet" label="Calories" value={Math.round(kcalEaten)} unit={`/ ${kcalGoal ?? "-"} kcal`} pct={pct(kcalEaten, kcalGoal)} />
        <Metric href="/diet" label="Protein" value={Math.round(proteinEaten)} unit={`/ ${proteinGoal ?? "-"} g`} pct={pct(proteinEaten, proteinGoal)} />
        <Link href="/weight" className="group bg-black p-6 transition hover:bg-white/[0.03]">
          <p className="label">Weight</p>
          <p className="stat-value">{latest ? latest.weightKg : "??}<span className="ml-1 text-base text-zinc-600">kg</span></p>
          <p className="mt-3 font-mono text-[11px] text-zinc-500">
            {lastMa ? `7d avg ${lastMa}` : "湲곕줉 ?꾩슂"}
            {trend !== null && <span className={trend <= 0 ? " text-accent" : " text-action"}> 쨌 {trend > 0 ? "+" : ""}{trend}/wk</span>}
          </p>
        </Link>
        <Link href="/sleep" className="group bg-black p-6 transition hover:bg-white/[0.03]">
          <p className="label">Recovery</p>
          <p className="stat-value">{score ?? "??}<span className="ml-1 text-base text-zinc-600">/100</span></p>
          <p className="mt-3 font-mono text-[11px] text-zinc-500">
            {light ? `${light.emoji} ${light.adjustPct === 0 ? "紐⑺몴 以묐웾 ?좎?" : `紐⑺몴 以묐웾 ${light.adjustPct}%`}` : "泥댄겕????}
          </p>
        </Link>
      </section>

      <section className="grid gap-px bg-white/10 md:grid-cols-2">
        <Link href="/workout" className="group bg-black p-8 transition hover:bg-white/[0.03]">
          <p className="label">Workout</p>
          {todaySets.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500">?ㅻ뒛 湲곕줉???명듃媛 ?놁뒿?덈떎.</p>
          ) : (
            <p className="mt-3 font-mono text-sm text-zinc-300">
              <span className="text-4xl font-bold text-zinc-100">{todaySets.length}</span> sets 쨌 volume <span className="text-accent">{volume.toLocaleString()} kg</span>
            </p>
          )}
          <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.15em] text-zinc-600 group-hover:text-accent">Open ??/p>
        </Link>
        <Link href="/cardio" className="group bg-black p-8 transition hover:bg-white/[0.03]">
          <p className="label">Cardio 쨌 Carb payback</p>
          <p className="mt-3 font-mono text-sm text-zinc-300">
            burned <span className="text-zinc-100">{burned} kcal</span>
            {payback > 0 && <> 쨌 +<span className="text-accent">{payback} g</span> carbs</>}
          </p>
          {burned === 0 && <p className="mt-3 text-sm text-zinc-500">?ㅻ뒛 ?좎궛??湲곕줉???놁뒿?덈떎.</p>}
          <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.15em] text-zinc-600 group-hover:text-accent">Open ??/p>
        </Link>
      </section>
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
