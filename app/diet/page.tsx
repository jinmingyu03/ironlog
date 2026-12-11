"use client";

import { useState } from "react";
import { useAppData, useToday, uid, type MealEntry } from "@/lib/store";
import { targetKcal, targetProtein } from "@/lib/calc";
import AiMealInput, { type ParsedMeal } from "@/components/AiMealInput";

const EMPTY = { name: "", kcal: "", carbsG: "", proteinG: "", fatG: "" };

export default function DietPage() {
  const { data, loaded, update } = useAppData();
  const [date, setDate] = useToday();
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState<string | null>(null);
  const [err, setErr] = useState("");

  if (!loaded) return <p className="text-zinc-500">遺덈윭?ㅻ뒗 以?..</p>;

  const dayMeals = data.meals.filter((m) => m.date === date);
  const sum = (k: keyof Pick<MealEntry, "kcal" | "carbsG" | "proteinG" | "fatG">) =>
    dayMeals.reduce((s, m) => s + m[k], 0);

  const latest = [...data.weights].sort((a, b) => b.date.localeCompare(a.date))[0];
  const kcalGoal = data.profile && latest ? targetKcal(data.profile, latest.weightKg) : null;
  const proteinGoal = data.profile && latest ? targetProtein(data.profile, latest.weightKg) : null;

  const setField = (k: keyof typeof EMPTY, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const saveAi = (items: ParsedMeal[]) => {
    update((prev) => ({
      ...prev,
      meals: [
        ...prev.meals,
        ...items.map((it) => ({
          id: uid(),
          date,
          name: it.name.trim() || "?대쫫 ?놁쓬",
          kcal: Math.round(it.kcal),
          carbsG: Math.round(it.carbsG),
          proteinG: Math.round(it.proteinG),
          fatG: Math.round(it.fatG),
        })),
      ],
    }));
  };

  const submit = () => {
    if (!form.name.trim()) return setErr("?뚯떇 ?대쫫???낅젰?섏꽭??");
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
        meals: [...prev.meals, { id: uid(), date, name: form.name.trim(), ...n }],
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
          <h1 className="page-title">?앸떒 湲곕줉</h1>
          <p className="page-sub">?뚯떇??吏곸젒 ?낅젰?섍퀬, ?섎せ ?낅젰?덉쑝硫??섏젙?섍굅????젣?????덉뒿?덈떎.</p>
        </div>
        <div>
          <label className="label" htmlFor="ddate">?좎쭨</label>
          <input id="ddate" type="date" className="input w-44" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </section>

      <AiMealInput onSave={saveAi} />

      <section className="card grid gap-4 sm:grid-cols-4">
        <MacroBar label="移쇰줈由? value={sum("kcal")} goal={kcalGoal} unit="kcal" />
        <MacroBar label="?⑤갚吏? value={sum("proteinG")} goal={proteinGoal} unit="g" />
        <MacroBar label="?꾩닔?붾Ъ" value={sum("carbsG")} goal={null} unit="g" />
        <MacroBar label="吏諛? value={sum("fatG")} goal={null} unit="g" />
      </section>

      <section className="card">
        <h2 className="mb-4 font-semibold">{editId ? "?뚯떇 ?섏젙" : "?뚯떇 異붽?"}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="sm:col-span-2 lg:col-span-2">
            <label className="label" htmlFor="fname">?뚯떇 ?대쫫</label>
            <input id="fname" className="input" value={form.name} onChange={(e) => setField("name", e.target.value)} placeholder="?? ?섎┝ ????댁궡 1?? />
          </div>
          <NumField id="fkcal" label="kcal" value={form.kcal} onChange={(v) => setField("kcal", v)} />
          <NumField id="fcarb" label="?꾩닔?붾Ъ(g)" value={form.carbsG} onChange={(v) => setField("carbsG", v)} />
          <NumField id="fprot" label="?⑤갚吏?g)" value={form.proteinG} onChange={(v) => setField("proteinG", v)} />
          <NumField id="ffat" label="吏諛?g)" value={form.fatG} onChange={(v) => setField("fatG", v)} />
        </div>
        {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
        <div className="mt-4 flex gap-2">
          <button onClick={submit} className="btn-primary">{editId ? "?섏젙 ??? : "異붽?"}</button>
          {editId && (
            <button onClick={() => { setEditId(null); setForm(EMPTY); }} className="btn-ghost">痍⑥냼</button>
          )}
        </div>
      </section>

      <section className="card">
        <h2 className="mb-4 font-semibold">{date} ?앸떒 紐⑸줉</h2>
        {dayMeals.length === 0 ? (
          <p className="text-sm text-zinc-500">???좎쭨??湲곕줉???놁뒿?덈떎.</p>
        ) : (
          <ul className="divide-y divide-zinc-800">
            {dayMeals.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">{m.name}</p>
                  <p className="text-xs text-zinc-500">
                    {m.kcal} kcal 쨌 ?⑤갚吏?{m.proteinG}g 쨌 ?꾩닔?붾Ъ {m.carbsG}g 쨌 吏諛?{m.fatG}g
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => startEdit(m)} className="btn-ghost">?섏젙</button>
                  <button onClick={() => remove(m.id)} className="btn-ghost !text-red-400">??젣</button>
                </div>
              </li>
            ))}
          </ul>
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
  return (
    <div>
      <p className="text-xs text-zinc-400">{label}</p>
      <p className="mt-1 text-lg font-bold tabular-nums">
        {Math.round(value)}
        <span className="text-xs text-zinc-500"> / {goal ?? "-"} {unit}</span>
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-800">
        <div className="h-full bg-action transition-all" style={{ width: `${pct ?? 0}%` }} />
      </div>
    </div>
  );
}
