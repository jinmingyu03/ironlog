"use client";

import { useState } from "react";
import RestTimer from "@/components/RestTimer";
import { useAppData, useToday, uid } from "@/lib/store";
import type { LiftKey } from "@/lib/store";
import { REST_DEFAULT, LIFT_LABEL, e1rm, sl5x5Plan, wendlerPlan, type PlannedSet } from "@/lib/calc";

const LIFTS: LiftKey[] = ["squat", "bench", "deadlift", "ohp"];

export default function WorkoutPage() {
  const { data, loaded, update } = useAppData();
  const [date, setDate] = useToday();
  const [exercise, setExercise] = useState("벤치프레스");
  const [weightKg, setWeightKg] = useState("");
  const [reps, setReps] = useState("");
  const [err, setErr] = useState("");

  if (!loaded) return <p className="text-zinc-500">불러오는 중...</p>;

  const goal = data.profile?.goal ?? "lean_bulk";
  const restDefault = REST_DEFAULT[goal];
  const daySets = data.sets.filter((s) => s.date === date);
  const plan: PlannedSet[] =
    data.programName === "sl5x5"
      ? sl5x5Plan(data.maxes)
      : wendlerPlan(data.maxes, data.program531Week);

  const bestByExercise: Record<string, number> = {};
  for (const s of data.sets) {
    const v = e1rm(s.weightKg, s.reps);
    if (!bestByExercise[s.exercise] || v > bestByExercise[s.exercise]) bestByExercise[s.exercise] = v;
  }

  const addSet = (ex: string, w: number, r: number) => {
    update((prev) => ({
      ...prev,
      sets: [...prev.sets, { id: uid(), date, exercise: ex, weightKg: w, reps: r, restSec: restDefault }],
    }));
  };

  const add = () => {
    const w = Number(weightKg);
    const r = Number(reps);
    if (!exercise.trim()) return setErr("종목을 입력하세요.");
    if (!w || w <= 0) return setErr("중량을 입력하세요.");
    if (!r || r <= 0) return setErr("반복 횟수를 입력하세요.");
    setErr("");
    addSet(exercise.trim(), w, r);
    setReps("");
  };

  const setMax = (k: LiftKey, v: string) =>
    update((prev) => ({ ...prev, maxes: { ...prev.maxes, [k]: Number(v) || undefined } }));

  const remove = (id: string) =>
    update((prev) => ({ ...prev, sets: prev.sets.filter((s) => s.id !== id) }));

  return (
    <div className="space-y-8">
      <section>
        <h1 className="page-title">운동</h1>
        <p className="page-sub">
          프로그램 템플릿으로 오늘 세트를 자동 생성하거나, 자유롭게 세트를 기록합니다. 목적 기준 기본 휴식은 {restDefault}초입니다.
        </p>
      </section>

      <section className="card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="section-title !mb-0">프로그램 템플릿</h2>
          <div className="flex gap-2">
            {(["sl5x5", "531"] as const).map((p) => (
              <button
                key={p}
                onClick={() => update((prev) => ({ ...prev, programName: p }))}
                className={`btn-ghost ${data.programName === p ? "!border-orange-500 !text-orange-400" : ""}`}
              >
                {p === "sl5x5" ? "StrongLifts 5x5" : "Wendler 5/3/1"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {LIFTS.map((k) => (
            <div key={k}>
              <label className="label" htmlFor={`max-${k}`}>{LIFT_LABEL[k]} 1RM (kg)</label>
              <input
                id={`max-${k}`}
                type="number"
                step="0.5"
                className="input"
                value={data.maxes[k] ?? ""}
                onChange={(e) => setMax(k, e.target.value)}
                placeholder="예: 100"
              />
            </div>
          ))}
        </div>

        {data.programName === "531" && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-zinc-400">주차</span>
            {([1, 2, 3, 4] as const).map((w) => (
              <button
                key={w}
                onClick={() => update((prev) => ({ ...prev, program531Week: w }))}
                className={`btn-ghost ${data.program531Week === w ? "!border-orange-500 !text-orange-400" : ""}`}
              >
                {w === 4 ? "디로드" : `${w}주차`}
              </button>
            ))}
          </div>
        )}

        {plan.length === 0 ? (
          <p className="text-sm text-zinc-500">1RM을 하나 이상 입력하면 오늘의 세트가 만들어집니다.</p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-zinc-800">
            <table className="w-full text-sm">
              <thead className="bg-zinc-950 text-xs text-zinc-400">
                <tr>
                  <th className="px-4 py-2 text-left font-medium">종목</th>
                  <th className="px-4 py-2 text-right font-medium">중량</th>
                  <th className="px-4 py-2 text-right font-medium">반복</th>
                  <th className="px-4 py-2 text-left font-medium">메모</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {plan.map((p, i) => (
                  <tr key={i}>
                    <td className="px-4 py-2">{p.exercise}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{p.weightKg} kg</td>
                    <td className="px-4 py-2 text-right tabular-nums">{p.reps}</td>
                    <td className="px-4 py-2 text-xs text-zinc-500">{p.note}</td>
                    <td className="px-4 py-2 text-right">
                      <button onClick={() => addSet(p.exercise, p.weightKg, p.reps)} className="text-xs text-orange-400 hover:underline">
                        기록
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <div className="card">
            <h2 className="section-title">직접 세트 추가</h2>
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto] sm:items-end">
              <div>
                <label className="label" htmlFor="wodate">날짜</label>
                <input id="wodate" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="ex">종목</label>
                <input id="ex" list="exlist" className="input" value={exercise} onChange={(e) => setExercise(e.target.value)} />
                <datalist id="exlist">
                  {LIFTS.map((k) => <option key={k} value={LIFT_LABEL[k]} />)}
                </datalist>
              </div>
              <div>
                <label className="label" htmlFor="wk">중량 (kg)</label>
                <input id="wk" type="number" step="0.5" className="input" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="rp">반복</label>
                <input id="rp" type="number" className="input" value={reps} onChange={(e) => setReps(e.target.value)} />
              </div>
              <button onClick={add} className="btn-primary">추가</button>
            </div>
            {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
          </div>

          <div className="card">
            <h2 className="section-title">{date} 세트</h2>
            {daySets.length === 0 ? (
              <p className="text-sm text-zinc-500">이 날짜의 세트가 없습니다.</p>
            ) : (
              <ul className="divide-y divide-zinc-800">
                {daySets.map((s, i) => (
                  <li key={s.id} className="flex items-center justify-between py-3 text-sm">
                    <span>
                      <span className="mr-2 text-zinc-500">{i + 1}.</span>
                      <span className="font-medium">{s.exercise}</span>
                      <span className="ml-3 tabular-nums">{s.weightKg}kg × {s.reps}</span>
                      <span className="ml-3 text-xs text-zinc-500">e1RM {e1rm(s.weightKg, s.reps)}kg</span>
                    </span>
                    <button onClick={() => remove(s.id)} className="text-xs text-red-400 hover:underline">삭제</button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card">
            <h2 className="section-title">종목별 최고 추정 1RM</h2>
            {Object.keys(bestByExercise).length === 0 ? (
              <p className="text-sm text-zinc-500">기록이 쌓이면 여기에 표시됩니다.</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {Object.entries(bestByExercise).map(([name, v]) => (
                  <li key={name} className="flex justify-between rounded-xl bg-zinc-950 px-4 py-3 text-sm">
                    <span>{name}</span>
                    <span className="font-bold tabular-nums">{v} kg</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <RestTimer defaultSec={restDefault} />
      </section>
    </div>
  );
}
