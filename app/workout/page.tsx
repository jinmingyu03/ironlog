"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import EmptyState from "@/components/EmptyState";
import RestTimer from "@/components/RestTimer";
import { useAppData, useToday, uid } from "@/lib/store";
import type { LiftKey } from "@/lib/store";
import {
  REST_DEFAULT,
  LIFT_LABEL,
  e1rm,
  roundPlate,
  sl5x5Suggest,
  workingFromOneRm,
  WORKING_PCT,
} from "@/lib/calc";

const LIFTS: LiftKey[] = ["squat", "bench", "deadlift", "ohp"];

/** 5x5 종목별 작업 중량 추이. 날짜별로 그 날 기록한 최대 중량을 한 점으로 그린다. */
/**
 * 입력 순서대로 연속된 같은 종목을 한 묶음으로 만든다.
 * 중간에 다른 종목이 끼었다가 같은 종목을 다시 하면 새 묶음으로 나뉜다.
 */
function groupByExercise<T extends { exercise: string }>(sets: T[]): { exercise: string; sets: T[] }[] {
  const groups: { exercise: string; sets: T[] }[] = [];
  for (const s of sets) {
    const last = groups[groups.length - 1];
    if (last && last.exercise === s.exercise) last.sets.push(s);
    else groups.push({ exercise: s.exercise, sets: [s] });
  }
  return groups;
}

function WorkingTrend({ sets }: { sets: { date: string; exercise: string; weightKg: number; reps: number }[] }) {
  const byLift = LIFTS.map((k) => {
    const name = LIFT_LABEL[k];
    const perDay = new Map<string, number>();
    for (const s of sets) {
      if (s.exercise !== name || s.reps < 5) continue;
      perDay.set(s.date, Math.max(perDay.get(s.date) ?? 0, s.weightKg));
    }
    const points = [...perDay.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    return { k, name, points };
  }).filter((l) => l.points.length > 0);

  if (byLift.length === 0) {
    return (
      <section className="card">
        <h2 className="section-title">중량 추이</h2>
        <p className="text-sm text-zinc-500">5회 이상 성공한 기록이 쌓이면 종목별 추이가 나타납니다.</p>
      </section>
    );
  }

  const W = 640;
  const H = 200;
  const PAD = 28;
  const allW = byLift.flatMap((l) => l.points.map((p) => p[1]));
  const minW = Math.min(...allW);
  const maxW = Math.max(...allW);
  const span = Math.max(1, maxW - minW);
  const COLORS = ["#e8833a", "#ededed", "#71717a", "#38bdf8"];

  return (
    <section className="card space-y-4">
      <h2 className="section-title">중량 추이</h2>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="종목별 작업 중량 추이">
        <line x1={PAD} x2={W - PAD} y1={H - PAD} y2={H - PAD} stroke="#27272a" />
        {byLift.map((l, idx) => {
          const n = l.points.length;
          const pts = l.points.map(([date, w], i) => {
            const x = n === 1 ? W / 2 : PAD + (i / (n - 1)) * (W - PAD * 2);
            const y = H - PAD - ((w - minW) / span) * (H - PAD * 2);
            return { x, y, date, w };
          });
          const path = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
          return (
            <g key={l.k}>
              <path d={path} fill="none" stroke={COLORS[idx % COLORS.length]} strokeWidth={2.5} />
              {pts.map((p) => (
                <circle key={p.date} cx={p.x} cy={p.y} r={3.5} fill={COLORS[idx % COLORS.length]}>
                  <title>{`${l.name} ${p.date} ${p.w}kg`}</title>
                </circle>
              ))}
            </g>
          );
        })}
      </svg>
      <ul className="flex flex-wrap gap-4 text-xs text-zinc-400">
        {byLift.map((l, idx) => {
          const last = l.points[l.points.length - 1][1];
          return (
            <li key={l.k} className="flex items-center gap-2">
              <span className="inline-block h-2 w-4" style={{ background: COLORS[idx % COLORS.length] }} />
              {l.name} <span className="tabular-nums text-zinc-200">{last}kg</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function WorkoutPage() {
  const { data, loaded, update } = useAppData();
  const [date, setDate] = useToday();
  const [exercise, setExercise] = useState("벤치프레스");
  const [weightKg, setWeightKg] = useState("");
  const [reps, setReps] = useState("");
  const [setCount, setSetCount] = useState("1");
  const [err, setErr] = useState("");
  const [mode, setMode] = useState<"direct" | "oneRm">("direct");
  const [view, setView] = useState<"strength" | "free">("strength");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({ weightKg: "", reps: "" });
  const [oneRm, setOneRm] = useState<Partial<Record<LiftKey, string>>>({});
  const [calcLift, setCalcLift] = useState<LiftKey>("bench");
  const [calcWeight, setCalcWeight] = useState("");
  const [calcReps, setCalcReps] = useState("");

  if (!loaded) return <p className="text-zinc-500">불러오는 중...</p>;

  const goal = data.profile?.goal ?? "lean_bulk";
  const restDefault = REST_DEFAULT[goal];
  const daySets = data.sets.filter((s) => s.date === date);

  const bestByExercise: Record<string, number> = {};
  for (const s of data.sets) {
    const v = e1rm(s.weightKg, s.reps);
    if (!bestByExercise[s.exercise] || v > bestByExercise[s.exercise]) bestByExercise[s.exercise] = v;
  }

  // 1RM 계산기: 입력값으로 추정 1RM을 계산하고, 기록에 있는 같은 종목의 최고값을 함께 보여준다
  const cw = Number(calcWeight);
  const cr = Number(calcReps);
  const calcResult = cw > 0 && cr > 0 && Number.isInteger(cr) ? e1rm(cw, cr) : null;
  const calcBest = bestByExercise[LIFT_LABEL[calcLift]] ?? null;

  const setWorking = (k: LiftKey, v: string) =>
    update((prev) => ({ ...prev, workingWeights: { ...prev.workingWeights, [k]: Number(v) || undefined } }));

  /** 1RM 입력으로 작업 중량을 만들어 저장한다 */
  const applyOneRm = (k: LiftKey) => {
    const max = Number(oneRm[k]);
    if (!max || max <= 0) return;
    setWorking(k, String(workingFromOneRm(max)));
  };

  /** 기록에서 가장 높은 추정 1RM으로 채운 뒤 작업 중량을 계산한다 */
  const fillFromLogs = (k: LiftKey) => {
    const v = bestByExercise[LIFT_LABEL[k]];
    if (!v) return;
    setOneRm((prev) => ({ ...prev, [k]: String(Math.round(v * 2) / 2) }));
  };

  const addSet = (ex: string, w: number, r: number) => {
    update((prev) => ({
      ...prev,
      sets: [...prev.sets, { id: uid(), date, exercise: ex, weightKg: w, reps: r, restSec: restDefault }],
    }));
  };

  const add = () => {
    const w = Number(weightKg);
    const r = Number(reps);
    const n = Number(setCount);
    if (!exercise.trim()) return setErr("종목을 입력하세요.");
    if (weightKg.trim() === "" || !Number.isFinite(w) || w < 0) return setErr("중량을 입력하세요. 맨몸 운동은 0을 입력하세요.");
    if (!r || r <= 0) return setErr("반복 횟수를 입력하세요.");
    if (!Number.isInteger(n) || n < 1 || n > 20) return setErr("세트 수는 1~20 사이로 입력하세요.");
    setErr("");
    // 같은 무게·반복으로 세트 수만큼 한 번에 추가한다
    for (let i = 0; i < n; i++) addSet(exercise.trim(), w, r);
    setReps("");
  };

  const remove = (id: string) =>
    update((prev) => ({ ...prev, sets: prev.sets.filter((s) => s.id !== id) }));

  const startEdit = (s: { id: string; weightKg: number; reps: number }) => {
    setEditingId(s.id);
    setEditDraft({ weightKg: String(s.weightKg), reps: String(s.reps) });
  };

  const saveEdit = (id: string) => {
    const w = Number(editDraft.weightKg);
    const r = Number(editDraft.reps);
    if (editDraft.weightKg.trim() === "" || !Number.isFinite(w) || w < 0) return;
    if (!r || r <= 0) return;
    update((prev) => ({
      ...prev,
      sets: prev.sets.map((s) => (s.id === id ? { ...s, weightKg: w, reps: r } : s)),
    }));
    setEditingId(null);
  };

  const pctLabel = Math.round(WORKING_PCT * 100);

  return (
    <div className="space-y-8">
      <section>
        <h1 className="page-title">운동</h1>
        <p className="page-sub">
          StrongLifts 5x5 템플릿으로 오늘 세트를 만들고, 직접 세트도 기록할 수 있습니다. 목적 기준 기본 휴식은 {restDefault}초입니다.
        </p>
      </section>

      <div className="flex gap-2">
        {(["strength", "free"] as const).map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`btn-ghost ${view === v ? "!border-[#e8833a] !text-[#e8833a]" : ""}`}
          >
            {v === "strength" ? "스트렝스 5x5" : "자유 기록"}
          </button>
        ))}
      </div>

      {view === "strength" && (
      <section className="card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="section-title !mb-0">스쿼트·벤치·데드·OHP</h2>
          <div className="flex gap-2">
            {(["direct", "oneRm"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`btn-ghost ${mode === m ? "!border-[#e8833a] !text-[#e8833a]" : ""}`}
              >
                {m === "direct" ? "작업 중량 직접 입력" : "1RM으로 계산"}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-white/10 bg-zinc-950 p-4 text-sm text-zinc-400 space-y-2">
          <p>
            <span className="font-bold text-zinc-200">작업 중량</span>은 5회 × 5세트를 여유 있게 끝낼 수 있는 무게입니다.
            {mode === "oneRm" && (
              <>
                {" "}1RM을 넣으면 1RM의 <span className="text-action">{pctLabel}%</span>를 작업 중량으로 계산합니다. 이 비율은 시작점이며, 처음 몇 번 해 보고 조정하세요.
              </>
            )}
          </p>
          <ul className="list-disc space-y-1 pl-5 text-zinc-500">
            <li>종목당 5세트 × 5회를 같은 무게로 진행합니다.</li>
            <li>5회 × 5세트를 모두 성공하면 다음 훈련에 올립니다. 스쿼트·데드리프트는 5kg, 벤치·OHP는 2.5kg입니다.</li>
            <li>한 번이라도 5회를 못 채우면 같은 무게로 다시 하고, 3번 연속 실패하면 10% 낮춥니다.</li>
          </ul>
          <p className="text-xs text-zinc-600">
            원본 StrongLifts는 A/B일로 나눠 데드리프트를 1×5, 바벨 로우를 넣습니다. 이 앱은 4종목을 모두 5×5로 만듭니다.
          </p>
        </div>

        {mode === "direct" ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {LIFTS.map((k) => (
              <div key={k}>
                <label className="label" htmlFor={`work-${k}`}>{LIFT_LABEL[k]} 작업 중량 (kg)</label>
                <input
                  id={`work-${k}`}
                  type="number"
                  step="0.5"
                  className="input"
                  value={data.workingWeights[k] ?? ""}
                  onChange={(e) => setWorking(k, e.target.value)}
                  placeholder="예: 60"
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {LIFTS.map((k) => {
                const calc = Number(oneRm[k]) > 0 ? workingFromOneRm(Number(oneRm[k])) : null;
                return (
                  <div key={k}>
                    <label className="label" htmlFor={`orm-${k}`}>{LIFT_LABEL[k]} 1RM (kg)</label>
                    <div className="flex items-end gap-2">
                      <input
                        id={`orm-${k}`}
                        type="number"
                        step="0.5"
                        className="input"
                        value={oneRm[k] ?? ""}
                        onChange={(e) => setOneRm((prev) => ({ ...prev, [k]: e.target.value }))}
                        placeholder="예: 100"
                      />
                      <button onClick={() => applyOneRm(k)} disabled={!calc} className="btn-ghost whitespace-nowrap !py-2 disabled:opacity-40">
                        {calc ? `${calc}kg 적용` : "적용"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <span>기록에서 가져오기 (최고 추정 1RM):</span>
              {LIFTS.map((k) =>
                bestByExercise[LIFT_LABEL[k]] ? (
                  <button key={k} onClick={() => fillFromLogs(k)} className="text-action hover:underline">
                    {LIFT_LABEL[k]} {Math.round(bestByExercise[LIFT_LABEL[k]])}kg
                  </button>
                ) : null,
              )}
            </div>
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          {LIFTS.map((k) => {
            const w = data.workingWeights[k];
            if (!w) return null;
            const kg = roundPlate(w);
            const todays = daySets.filter((s) => s.exercise === LIFT_LABEL[k] && roundPlate(s.weightKg) === kg);
            const failReps = data.failReps[k] ?? 4;
            return (
              <div key={k} className="rounded-xl border border-zinc-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-bold">{LIFT_LABEL[k]} <span className="text-zinc-400 font-normal tabular-nums">{kg} kg × 5×5</span></p>
                  <label className="flex items-center gap-2 text-xs text-zinc-500">
                    실패 시 실제 횟수
                    <input
                      type="number"
                      min={0}
                      max={4}
                      className="input !w-16 !py-1"
                      value={data.failReps[k] ?? 4}
                      onChange={(e) => {
                        const v = Math.min(4, Math.max(0, Math.floor(Number(e.target.value) || 0)));
                        update((prev) => ({ ...prev, failReps: { ...prev.failReps, [k]: v } }));
                      }}
                    />
                  </label>
                </div>
                <ul className="divide-y divide-zinc-800 text-sm">
                  {[0, 1, 2, 3, 4].map((i) => {
                    const done = todays[i];
                    return (
                      <li key={i} className="flex items-center justify-between py-2">
                        <span className="text-zinc-400">{i + 1}세트</span>
                        {done ? (
                          <span className="flex items-center gap-3">
                            <span className={done.reps >= 5 ? "text-emerald-400" : "text-red-400"}>
                              {done.reps >= 5 ? "성공 (5회)" : `실패 (${done.reps}회)`}
                            </span>
                            <button onClick={() => remove(done.id)} className="text-xs text-zinc-500 hover:underline">취소</button>
                          </span>
                        ) : (
                          <span className="flex gap-2">
                            <button onClick={() => addSet(LIFT_LABEL[k], kg, 5)} className="btn-ghost !py-1 !px-3 text-emerald-400">성공</button>
                            <button onClick={() => addSet(LIFT_LABEL[k], kg, Math.min(4, Math.max(0, failReps)))} className="btn-ghost !py-1 !px-3 text-red-400">실패</button>
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
        {LIFTS.every((k) => !data.workingWeights[k]) && (
          <p className="text-sm text-zinc-500">작업 중량을 하나 이상 입력하면 5세트 체크 카드가 나타납니다.</p>
        )}

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {LIFTS.map((k) => {
            const w = data.workingWeights[k];
            if (!w) return null;
            const s = sl5x5Suggest(k, w, data.sets);
            return (
              <div key={k} className="rounded-lg bg-zinc-950 p-3 text-xs">
                <p className="text-zinc-400">{LIFT_LABEL[k]} 다음 권장</p>
                {s ? (
                  <>
                    <p className="mt-1 font-mono text-base font-bold">
                      {s.next} kg <span className="text-[11px] font-normal text-zinc-500">· {s.reason}</span>
                    </p>
                    {s.next !== roundPlate(w) && (
                      <button onClick={() => setWorking(k, String(s.next))} className="mt-2 text-action hover:underline">
                        적용
                      </button>
                    )}
                  </>
                ) : (
                  <p className="mt-1 text-zinc-500">기록이 없어 현재 중량으로 시작합니다.</p>
                )}
              </div>
            );
          })}
        </div>
      </section>
      )}

      {view === "strength" && <WorkingTrend sets={data.sets} />}

      {view === "strength" && (
        <section className="card space-y-5">
          <div>
            <h2 className="section-title">1RM 계산기</h2>
            <p className="mt-1 text-xs text-zinc-500">중량과 반복을 넣으면 Epley 공식으로 추정 1RM을 계산합니다. 직접 해본 값이 있다면 참고용으로 쓰세요.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
            <div>
              <label className="label" htmlFor="calc-ex">종목</label>
              <select id="calc-ex" className="input" value={calcLift} onChange={(e) => setCalcLift(e.target.value as LiftKey)}>
                {LIFTS.map((k) => (
                  <option key={k} value={k}>{LIFT_LABEL[k]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="calc-w">중량 (kg)</label>
              <input id="calc-w" type="number" step="0.5" min="0" className="input" value={calcWeight} onChange={(e) => setCalcWeight(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="calc-r">반복</label>
              <input id="calc-r" type="number" min="1" className="input" value={calcReps} onChange={(e) => setCalcReps(e.target.value)} />
            </div>
            <div className="font-mono text-sm">
              {calcResult === null ? (
                <span className="text-zinc-500">값을 입력하세요</span>
              ) : (
                <span>1RM <span className="text-xl font-black text-action tabular-nums">{calcResult}kg</span></span>
              )}
            </div>
          </div>
          {calcBest !== null && (
            <p className="text-xs text-zinc-500">
              기록의 최고 추정 1RM: {LIFT_LABEL[calcLift]} <span className="text-zinc-300 tabular-nums">{calcBest}kg</span>
            </p>
          )}
        </section>
      )}

      {view === "free" && (
      <section className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <div className="card">
            <h2 className="section-title">자유 기록 (모든 종목)</h2>
            <p className="mb-4 text-xs text-zinc-500">5x5와 무관한 종목도 여기서 기록합니다. 종목명은 직접 입력할 수 있습니다.</p>
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_1fr_0.7fr_auto] sm:items-end">
              <div>
                <label className="label" htmlFor="wodate">날짜</label>
                <input id="wodate" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="ex">종목</label>
                <input id="ex" list="exlist" className="input" value={exercise} onChange={(e) => setExercise(e.target.value)} />
                <datalist id="exlist">
                  {[...LIFTS.map((k) => LIFT_LABEL[k]), "체스트프레스", "바벨로우", "랫풀다운", "덤벨프레스", "레그프레스", "사이드 레터럴 레이즈", "바벨 컬", "트라이셉스 푸시다운", "풀업", "친업", "딥스", "푸시업", "레그레이즈", "플랭크"].map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="label" htmlFor="wk">중량 (kg)</label>
                <input id="wk" type="number" step="0.5" min="0" placeholder="맨몸은 0" className="input" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="rp">반복</label>
                <input id="rp" type="number" className="input" value={reps} onChange={(e) => setReps(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="sc">세트 수</label>
                <input id="sc" type="number" min="1" max="20" className="input" value={setCount} onChange={(e) => setSetCount(e.target.value)} />
              </div>
              <button onClick={add} className="btn-primary">추가</button>
            </div>
            {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
          </div>

          <div className="card">
            <h2 className="section-title">{date} 세트</h2>
            {daySets.length === 0 ? (
              <EmptyState title="세트 없음" hint="위에서 종목과 중량, 반복을 입력해 추가하세요." />
            ) : (
              <div className="divide-y divide-zinc-800">
                {groupByExercise(daySets).map((g) => (
                  <div key={g.exercise} className="py-3">
                    <p className="font-medium">
                      {g.exercise} <span className="text-xs text-zinc-500">{g.sets.length}세트</span>
                    </p>
                    <ul className="mt-2 space-y-1">
                      {g.sets.map((s, i) => (
                        <li key={s.id} className="flex items-center justify-between text-sm">
                          {editingId === s.id ? (
                            <span className="grid w-full gap-2 sm:grid-cols-[1fr_100px_100px_auto] sm:items-center">
                              <span className="text-zinc-500">{i + 1}세트</span>
                              <input type="number" step="0.5" className="input !py-1" value={editDraft.weightKg} onChange={(e) => setEditDraft((d) => ({ ...d, weightKg: e.target.value }))} aria-label="중량" />
                              <input type="number" className="input !py-1" value={editDraft.reps} onChange={(e) => setEditDraft((d) => ({ ...d, reps: e.target.value }))} aria-label="반복" />
                              <span className="flex gap-3">
                                <button onClick={() => saveEdit(s.id)} className="text-xs text-action hover:underline">저장</button>
                                <button onClick={() => setEditingId(null)} className="text-xs text-zinc-500 hover:underline">취소</button>
                              </span>
                            </span>
                          ) : (
                            <>
                              <span>
                                <span className="mr-2 text-zinc-500">{i + 1}세트</span>
                                <span className="tabular-nums">{s.weightKg === 0 ? "맨몸" : `${s.weightKg}kg`} × {s.reps}</span>
                                {s.weightKg > 0 && <span className="ml-3 text-xs text-zinc-500">e1RM {e1rm(s.weightKg, s.reps)}kg</span>}
                              </span>
                              <span className="flex gap-3">
                                <button onClick={() => startEdit(s)} className="text-xs text-zinc-400 hover:underline">수정</button>
                                <button onClick={() => remove(s.id)} className="text-xs text-red-400 hover:underline">삭제</button>
                              </span>
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        <RestTimer defaultSec={restDefault} />
      </section>
      )}
    </div>
  );
}
