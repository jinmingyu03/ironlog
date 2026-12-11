"use client";

import { useState } from "react";
import RestTimer from "@/components/RestTimer";
import { useAppData, useToday, uid } from "@/lib/store";
import { REST_DEFAULT, e1rm } from "@/lib/calc";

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

  // 종목별 최고 추정 1RM
  const bestByExercise: Record<string, number> = {};
  for (const s of data.sets) {
    const v = e1rm(s.weightKg, s.reps);
    if (!bestByExercise[s.exercise] || v > bestByExercise[s.exercise]) bestByExercise[s.exercise] = v;
  }

  const add = () => {
    const w = Number(weightKg);
    const r = Number(reps);
    if (!exercise.trim()) return setErr("종목을 입력하세요.");
    if (!w || w <= 0) return setErr("중량을 입력하세요.");
    if (!r || r <= 0) return setErr("반복 횟수를 입력하세요.");
    setErr("");
    update((prev) => ({
      ...prev,
      sets: [
        ...prev.sets,
        { id: uid(), date, exercise: exercise.trim(), weightKg: w, reps: r, restSec: restDefault },
      ],
    }));
    setReps("");
  };

  const remove = (id: string) =>
    update((prev) => ({ ...prev, sets: prev.sets.filter((s) => s.id !== id) }));

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold">운동 기록</h1>
        <p className="text-sm text-zinc-400">
          세트를 기록하면 추정 1RM(Epley 공식)을 계산합니다. 현재 목적 기준 기본 휴식은 {restDefault}초입니다.
        </p>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <div className="card grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
            <div>
              <label className="label" htmlFor="wodate">날짜</label>
              <input id="wodate" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="ex">종목</label>
              <input id="ex" list="exlist" className="input" value={exercise} onChange={(e) => setExercise(e.target.value)} />
              <datalist id="exlist">
                <option value="벤치프레스" />
                <option value="스쿼트" />
                <option value="데드리프트" />
                <option value="오버헤드 프레스" />
              </datalist>
            </div>
            <div>
              <label className="label" htmlFor="wk">중량 (kg)</label>
              <input id="wk" type="number" step="0.5" className="input" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="rp">반복 (회)</label>
              <input id="rp" type="number" className="input" value={reps} onChange={(e) => setReps(e.target.value)} />
            </div>
            <button onClick={add} className="btn-primary sm:col-span-4">세트 추가</button>
            {err && <p className="text-sm text-red-400 sm:col-span-4">{err}</p>}
          </div>

          <div className="card">
            <h2 className="mb-4 font-semibold">{date} 세트 목록</h2>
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
            <h2 className="mb-4 font-semibold">종목별 최고 추정 1RM</h2>
            {Object.keys(bestByExercise).length === 0 ? (
              <p className="text-sm text-zinc-500">기록이 쌓이면 여기에 표시됩니다.</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {Object.entries(bestByExercise).map(([name, v]) => (
                  <li key={name} className="flex justify-between rounded-lg bg-zinc-950 px-4 py-3 text-sm">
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
