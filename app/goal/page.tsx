"use client";

import { useEffect, useState } from "react";
import { BIRTH_YEAR_MIN, ageFromBirthYear, useAppData, useCurrentYear, type Goal, type Sex } from "@/lib/store";
import { GOAL_LABEL, bmr, targetKcal, targetProtein } from "@/lib/calc";
import type { Profile } from "@/lib/store";

const GOALS: Goal[] = ["cut", "maintain", "lean_bulk", "strength"];

export default function GoalPage() {
  const { data, loaded, update } = useAppData();
  const currentYear = useCurrentYear();
  const [sex, setSex] = useState<Sex>("male");
  const [birthYear, setBirthYear] = useState(1995);
  const [heightCm, setHeightCm] = useState(175);
  const [goal, setGoal] = useState<Goal>("lean_bulk");
  const [weightKg, setWeightKg] = useState(70);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!loaded) return;
    if (data.profile) {
      setSex(data.profile.sex);
      setBirthYear(data.profile.birthYear);
      setHeightCm(data.profile.heightCm);
      setGoal(data.profile.goal);
    }
    const latest = [...data.weights].sort((a, b) => b.date.localeCompare(a.date))[0];
    if (latest) setWeightKg(latest.weightKg);
  }, [loaded, data.profile, data.weights]);

  const ready = currentYear !== null;
  const birthYearValid =
    ready && Number.isInteger(birthYear) && birthYear >= BIRTH_YEAR_MIN && birthYear <= currentYear;
  const age = ready ? ageFromBirthYear(birthYear, currentYear) : 0;
  const preview: Profile = { sex, birthYear, heightCm, goal };
  const bmrVal = ready ? Math.round(bmr(preview, weightKg, currentYear)) : null;
  const kcal = ready ? targetKcal(preview, weightKg, currentYear) : null;
  const protein = targetProtein(preview, weightKg);

  const save = () => {
    if (!birthYearValid) return;
    update((prev) => ({ ...prev, profile: { sex, birthYear, heightCm, goal } }));
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div className="space-y-12">
      <section>
        <p className="eyebrow">Profile</p>
        <h1 className="page-title">Goal</h1>
        <p className="page-sub">신체 정보와 목적을 입력하면 하루 칼로리와 단백질 목표를 계산합니다.</p>
      </section>

      <section className="card grid gap-4 md:grid-cols-2">
        <div>
          <span className="label">성별</span>
          <div className="flex gap-2">
            {(["male", "female"] as Sex[]).map((s) => (
              <button key={s} onClick={() => setSex(s)} className={`btn-ghost flex-1 ${sex === s ? "!border-[#e8833a] !text-[#e8833a]" : ""}`}>
                {s === "male" ? "남성" : "여성"}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="birthYear">출생년도</label>
          <input
            id="birthYear"
            type="number"
            min={BIRTH_YEAR_MIN}
            max={currentYear ?? undefined}
            className="input"
            value={birthYear}
            onChange={(e) => setBirthYear(Number(e.target.value))}
          />
          <p className={`mt-1 text-xs ${birthYearValid ? "text-zinc-500" : "text-red-400"}`}>
            {birthYearValid
              ? `출생년도 기준 ${age}세로 계산됩니다. 해가 바뀌면 자동으로 갱신됩니다.`
              : `${BIRTH_YEAR_MIN}~${currentYear} 사이의 출생년도를 입력하세요.`}
          </p>
        </div>
        <div>
          <label className="label" htmlFor="height">키 (cm)</label>
          <input id="height" type="number" className="input" value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value))} />
        </div>
        <div>
          <label className="label" htmlFor="weight">현재 체중 (kg)</label>
          <input id="weight" type="number" step="0.1" className="input" value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} />
        </div>
        <div className="md:col-span-2">
          <span className="label">목적</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {GOALS.map((g) => (
              <button
                key={g}
                onClick={() => setGoal(g)}
                className={`rounded-lg border px-4 py-3 text-left text-sm ${goal === g ? "border-[#e8833a] bg-[#e8833a]/10 text-[#e8833a]" : "border-zinc-700 text-zinc-300 hover:bg-zinc-800"}`}
              >
                {GOAL_LABEL[g]}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="mb-4 font-semibold">계산 결과</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Result label="기초대사량 (BMR)" value={bmrVal === null ? "-" : `${bmrVal} kcal`} />
          <Result label="하루 칼로리 목표" value={kcal === null ? "-" : `${kcal} kcal`} />
          <Result label="하루 단백질 목표" value={`${protein} g`} />
        </div>
        <p className="mt-4 text-xs text-zinc-500">
          Mifflin-St Jeor 공식 기준이며 활동계수 1.55(주 3~5회 운동)를 적용했습니다. 목적별 보정은 커팅 -400, 린벌크 +250, 스트렝스 +150 kcal입니다.
        </p>
        <div className="mt-6 flex items-center gap-3">
          <button onClick={save} disabled={!birthYearValid} className="btn-primary disabled:opacity-40">저장</button>
          {saved && <span className="text-sm text-emerald-400">저장되었습니다</span>}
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
