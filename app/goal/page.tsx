"use client";

import { useEffect, useState } from "react";
import { useAppData, type Goal, type Sex } from "@/lib/store";
import { GOAL_LABEL, bmr, targetKcal, targetProtein } from "@/lib/calc";
import type { Profile } from "@/lib/store";

const GOALS: Goal[] = ["cut", "maintain", "lean_bulk", "strength"];

export default function GoalPage() {
  const { data, loaded, update } = useAppData();
  const [sex, setSex] = useState<Sex>("male");
  const [age, setAge] = useState(25);
  const [heightCm, setHeightCm] = useState(175);
  const [goal, setGoal] = useState<Goal>("lean_bulk");
  const [weightKg, setWeightKg] = useState(70);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!loaded) return;
    if (data.profile) {
      setSex(data.profile.sex);
      setAge(data.profile.age);
      setHeightCm(data.profile.heightCm);
      setGoal(data.profile.goal);
    }
    const latest = [...data.weights].sort((a, b) => b.date.localeCompare(a.date))[0];
    if (latest) setWeightKg(latest.weightKg);
  }, [loaded, data.profile, data.weights]);

  const preview: Profile = { sex, age, heightCm, goal };
  const bmrVal = Math.round(bmr(preview, weightKg));
  const kcal = targetKcal(preview, weightKg);
  const protein = targetProtein(preview, weightKg);

  const save = () => {
    update((prev) => ({ ...prev, profile: { sex, age, heightCm, goal } }));
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold">紐⑺몴 ?ㅼ젙</h1>
        <p className="text-sm text-zinc-400">?좎껜 ?뺣낫? 紐⑹쟻???낅젰?섎㈃ ?섎（ 移쇰줈由ъ? ?⑤갚吏?紐⑺몴瑜?怨꾩궛?⑸땲??</p>
      </section>

      <section className="card grid gap-4 md:grid-cols-2">
        <div>
          <span className="label">?깅퀎</span>
          <div className="flex gap-2">
            {(["male", "female"] as Sex[]).map((s) => (
              <button key={s} onClick={() => setSex(s)} className={`btn-ghost flex-1 ${sex === s ? "!border-action !text-action" : ""}`}>
                {s === "male" ? "?⑥꽦" : "?ъ꽦"}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="age">?섏씠</label>
          <input id="age" type="number" className="input" value={age} onChange={(e) => setAge(Number(e.target.value))} />
        </div>
        <div>
          <label className="label" htmlFor="height">??(cm)</label>
          <input id="height" type="number" className="input" value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value))} />
        </div>
        <div>
          <label className="label" htmlFor="weight">?꾩옱 泥댁쨷 (kg)</label>
          <input id="weight" type="number" step="0.1" className="input" value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} />
        </div>
        <div className="md:col-span-2">
          <span className="label">紐⑹쟻</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {GOALS.map((g) => (
              <button
                key={g}
                onClick={() => setGoal(g)}
                className={`rounded-lg border px-4 py-3 text-left text-sm ${goal === g ? "border-action bg-action/10 text-action" : "border-zinc-700 text-zinc-300 hover:bg-zinc-800"}`}
              >
                {GOAL_LABEL[g]}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="mb-4 font-semibold">怨꾩궛 寃곌낵</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Result label="湲곗큹??щ웾 (BMR)" value={`${bmrVal} kcal`} />
          <Result label="?섎（ 移쇰줈由?紐⑺몴" value={`${kcal} kcal`} />
          <Result label="?섎（ ?⑤갚吏?紐⑺몴" value={`${protein} g`} />
        </div>
        <p className="mt-4 text-xs text-zinc-500">
          Mifflin-St Jeor 怨듭떇 湲곗??대ŉ ?쒕룞怨꾩닔 1.55(二?3~5???대룞)瑜??곸슜?덉뒿?덈떎. 紐⑹쟻蹂?蹂댁젙? 而ㅽ똿 -400, 由곕쾶??+250, ?ㅽ듃?앹뒪 +150 kcal?낅땲??
        </p>
        <div className="mt-6 flex items-center gap-3">
          <button onClick={save} className="btn-primary">???/button>
          {saved && <span className="text-sm text-emerald-400">??λ릺?덉뒿?덈떎</span>}
        </div>
      </section>
    </div>
  );
}

function Result({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-zinc-950 p-4">
      <p className="text-xs text-zinc-400">{label}</p>
      <p className="mt-1 text-xl font-bold tabular-nums">{value}</p>
    </div>
  );
}
