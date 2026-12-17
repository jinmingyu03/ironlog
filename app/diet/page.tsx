"use client";

import { useState } from "react";
import EmptyState from "@/components/EmptyState";
import { useAppData, useCurrentYear, useToday, uid, type MealEntry, type MealSet } from "@/lib/store";
import { dailyKcalTarget, goalStatus, macroTargets, targetProtein } from "@/lib/calc";
import AiMealInput, { type ParsedMeal } from "@/components/AiMealInput";

const EMPTY = { name: "", kcal: "", carbsG: "", proteinG: "", fatG: "" };

export default function DietPage() {
  const { data, loaded, update } = useAppData();
  const [date, setDate] = useToday();
  const year = useCurrentYear();
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [setName, setSetName] = useState("");

  if (!loaded) return <p className="text-zinc-500">불러오는 중...</p>;

  const dayMeals = data.meals.filter((m) => m.date === date);
  const sum = (k: keyof Pick<MealEntry, "kcal" | "carbsG" | "proteinG" | "fatG">) =>
    dayMeals.reduce((s, m) => s + m[k], 0);
  // 식사 번호: 직접 지정한 값이 있으면 그것, 없으면 그날 기록 순서(1부터)
  const slotOf = (m: MealEntry) => m.slot ?? dayMeals.indexOf(m) + 1;
  const nextSlot = dayMeals.reduce((mx, m) => Math.max(mx, slotOf(m)), 0) + 1;
  const setSlot = (id: string, slot: number) =>
    update((prev) => ({ ...prev, meals: prev.meals.map((m) => (m.id === id ? { ...m, slot } : m)) }));

  const latest = [...data.weights].sort((a, b) => b.date.localeCompare(a.date))[0];
  const kcalGoal =
    data.profile && latest && year && date ? dailyKcalTarget(data.profile, latest.weightKg, year, date) : null;
  const proteinGoal = data.profile && latest ? targetProtein(data.profile, latest.weightKg) : null;
  const macros =
    data.profile && latest && kcalGoal !== null ? macroTargets(data.profile, latest.weightKg, kcalGoal) : null;

  const setField = (k: keyof typeof EMPTY, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const saveAi = (items: ParsedMeal[]) => {
    // 같은 식사 시간(meal)끼리 한 식사 번호로 묶는다. 시간 정보가 없는 항목은 한 끼로 본다.
    const groupKey = (it: ParsedMeal) => (it.meal ?? "").trim() || "__none__";
    const slotByGroup = new Map<string, number>();
    for (const it of items) {
      const k = groupKey(it);
      if (!slotByGroup.has(k)) slotByGroup.set(k, nextSlot + slotByGroup.size);
    }
    update((prev) => ({
      ...prev,
      meals: [
        ...prev.meals,
        ...items.map((it) => ({
          id: uid(),
          date,
          name: it.name.trim() || "이름 없음",
          kcal: Math.round(it.kcal),
          carbsG: Math.round(it.carbsG),
          proteinG: Math.round(it.proteinG),
          fatG: Math.round(it.fatG),
          slot: slotByGroup.get(groupKey(it))!,
        })),
      ],
    }));
  };

  const submit = () => {
    if (!form.name.trim()) return setErr("음식 이름을 입력하세요.");
    const n = {
      kcal: Number(form.kcal) || 0,
      carbsG: Number(form.carbsG) || 0,
      proteinG: Number(form.proteinG) || 0,
      fatG: Number(form.fatG) || 0,
    };
    setErr("");
    if (editId) {
      update((prev) => ({
        ...prev,
        meals: prev.meals.map((m) => (m.id === editId ? { ...m, ...n, name: form.name.trim() } : m)),
      }));
      setEditId(null);
    } else {
      update((prev) => ({
        ...prev,
        meals: [...prev.meals, { id: uid(), date, name: form.name.trim(), ...n, slot: nextSlot }],
      }));
    }
    setForm(EMPTY);
  };

  const startEdit = (m: MealEntry) => {
    setEditId(m.id);
    setForm({
      name: m.name,
      kcal: String(m.kcal),
      carbsG: String(m.carbsG),
      proteinG: String(m.proteinG),
      fatG: String(m.fatG),
    });
  };

  const saveSet = () => {
    if (dayMeals.length === 0) return setErr("저장할 식단이 없습니다. 먼저 이 날짜에 음식을 추가하세요.");
    const name = setName.trim();
    if (!name) return setErr("세트 이름을 입력하세요. 예: 아침 기본");
    setErr("");
    update((prev) => ({
      ...prev,
      mealSets: [
        ...prev.mealSets,
        {
          id: uid(),
          name,
          items: dayMeals.map((m) => ({
            name: m.name,
            kcal: m.kcal,
            carbsG: m.carbsG,
            proteinG: m.proteinG,
            fatG: m.fatG,
          })),
        },
      ],
    }));
    setSetName("");
  };

  const loadSet = (set: MealSet) => {
    update((prev) => ({
      ...prev,
      meals: [
        ...prev.meals,
        ...set.items.map((it, i) => ({ id: uid(), date, ...it, slot: nextSlot + i })),
      ],
    }));
  };

  const deleteSet = (id: string) => {
    update((prev) => ({ ...prev, mealSets: prev.mealSets.filter((s) => s.id !== id) }));
  };

  const remove = (id: string) => {
    update((prev) => ({ ...prev, meals: prev.meals.filter((m) => m.id !== id) }));
    if (editId === id) {
      setEditId(null);
      setForm(EMPTY);
    }
  };

  return (
    <div className="space-y-10">
      <section className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <span className="eyebrow">DIET</span>
          <h1 className="page-title">식단 기록</h1>
          <p className="page-sub">음식을 직접 입력하고, 잘못 입력했으면 수정하거나 삭제할 수 있습니다.</p>
        </div>
        <div>
          <label className="label" htmlFor="ddate">날짜</label>
          <input id="ddate" type="date" className="input w-44" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </section>

      <AiMealInput onSave={saveAi} />

      <section className="card grid gap-4 sm:grid-cols-4">
        <MacroBar label="칼로리" value={sum("kcal")} goal={kcalGoal} unit="kcal" />
        <MacroBar label="탄수화물" value={sum("carbsG")} goal={macros?.carbs ?? null} unit="g" />
        <MacroBar label="단백질" value={sum("proteinG")} goal={proteinGoal} unit="g" />
        <MacroBar label="지방" value={sum("fatG")} goal={macros?.fat ?? null} unit="g" />
      </section>

      <section className="card">
        <h2 className="mb-4 font-semibold">{editId ? "음식 수정" : "음식 추가"}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="sm:col-span-2 lg:col-span-2">
            <label className="label" htmlFor="fname">음식 이름</label>
            <input id="fname" className="input" value={form.name} onChange={(e) => setField("name", e.target.value)} placeholder="예: 하림 닭가슴살 1팩" />
          </div>
          <NumField id="fkcal" label="kcal" value={form.kcal} onChange={(v) => setField("kcal", v)} />
          <NumField id="fcarb" label="탄수화물(g)" value={form.carbsG} onChange={(v) => setField("carbsG", v)} />
          <NumField id="fprot" label="단백질(g)" value={form.proteinG} onChange={(v) => setField("proteinG", v)} />
          <NumField id="ffat" label="지방(g)" value={form.fatG} onChange={(v) => setField("fatG", v)} />
        </div>
        {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
        <div className="mt-4 flex gap-2">
          <button onClick={submit} className="btn-primary">{editId ? "수정 저장" : "추가"}</button>
          {editId && (
            <button onClick={() => { setEditId(null); setForm(EMPTY); }} className="btn-ghost">취소</button>
          )}
        </div>
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">자주 먹는 식단 세트</h2>
        <p className="text-xs text-zinc-500">이 날의 식단을 세트로 저장하고, 다른 날에 한 번에 불러올 수 있습니다.</p>
        <div className="flex flex-wrap gap-2">
          <input
            className="input max-w-xs"
            value={setName}
            onChange={(e) => setSetName(e.target.value)}
            placeholder="세트 이름 (예: 아침 기본)"
            aria-label="세트 이름"
          />
          <button onClick={saveSet} className="btn-primary">이 날 식단 저장</button>
        </div>
        {data.mealSets.length === 0 ? (
          <p className="text-sm text-zinc-600">저장된 세트가 없습니다.</p>
        ) : (
          <ul className="divide-y divide-zinc-800">
            {data.mealSets.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">{s.name}</p>
                  <p className="text-xs text-zinc-500">
                    {s.items.length}개 · {Math.round(s.items.reduce((a, b) => a + b.kcal, 0))} kcal
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => loadSet(s)} className="btn-ghost">{date}에 추가</button>
                  <button onClick={() => deleteSet(s.id)} className="btn-ghost !text-red-400">삭제</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2 className="mb-4 font-semibold">{date} 식단 목록</h2>
        {dayMeals.length === 0 ? (
          <EmptyState title="식단 기록 없음" hint="위 입력창에 먹은 음식을 적고 분석하세요." />
        ) : (
          <div className="space-y-6">
            {[...new Set(dayMeals.map(slotOf))].sort((a, b) => a - b).map((g) => (
              <div key={g}>
                <p className="label mb-2">식사 {g}</p>
                <ul className="divide-y divide-zinc-800">
                  {dayMeals.filter((m) => slotOf(m) === g).map((m) => (
                    <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div>
                        <p className="font-medium">{m.name}</p>
                        <p className="text-xs text-zinc-500">
                          {m.kcal} kcal · 단백질 {m.proteinG}g · 탄수화물 {m.carbsG}g · 지방 {m.fatG}g
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={slotOf(m)}
                          onChange={(e) => setSlot(m.id, Number(e.target.value))}
                          className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-100 focus:border-action focus:outline-none"
                          aria-label="식사 번호 변경"
                        >
                          {Array.from({ length: nextSlot }, (_, i) => i + 1).map((n) => (
                            <option key={n} value={n} className="bg-zinc-900 text-zinc-100">식사 {n}</option>
                          ))}
                        </select>
                        <button onClick={() => startEdit(m)} className="btn-ghost">수정</button>
                        <button onClick={() => remove(m.id)} className="btn-ghost !text-red-400">삭제</button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function NumField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} type="number" min="0" className="input" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function MacroBar({ label, value, goal, unit }: { label: string; value: number; goal: number | null; unit: string }) {
  const pct = goal ? Math.min(100, Math.round((value / goal) * 100)) : null;
  const status = goalStatus(value, goal);
  const diff = goal !== null ? Math.round(value - goal) : 0;
  return (
    <div>
      <p className="text-xs text-zinc-400">{label}</p>
      <p className="mt-1 text-lg font-bold tabular-nums">
        {Math.round(value)}
        <span className="text-xs text-zinc-500"> / {goal === null ? "-" : Math.round(goal)} {unit}</span>
      </p>
      {status && (
        <p className="mt-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-action">
          {status === "달성" ? "목표 달성" : status}
          {status !== "달성" && ` ${diff > 0 ? "+" : ""}${diff}${unit}`}
        </p>
      )}
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-800">
        <div className="h-full bg-action transition-all" style={{ width: `${pct ?? 0}%` }} />
      </div>
    </div>
  );
}
