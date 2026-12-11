"use client";

import { useState } from "react";
import { useAppData, useToday, uid } from "@/lib/store";
import type { CardioType } from "@/lib/store";
import { CARDIO_LABEL, CARDIO_MET, carbPaybackG, cardioKcal } from "@/lib/calc";

const TYPES: CardioType[] = ["run", "stairs", "incline", "cycle"];

export default function CardioPage() {
  const { data, loaded, update } = useAppData();
  const [date, setDate] = useToday();
  const [type, setType] = useState<CardioType>("stairs");
  const [minutes, setMinutes] = useState("20");
  const [err, setErr] = useState("");

  if (!loaded) return <p className="text-zinc-500">遺덈윭?ㅻ뒗 以?..</p>;

  const weightKg = data.weights.length
    ? [...data.weights].sort((a, b) => b.date.localeCompare(a.date))[0].weightKg
    : 70;
  const min = Number(minutes) || 0;
  const previewKcal = cardioKcal(type, min, weightKg);

  const add = () => {
    if (min <= 0) return setErr("?쒓컙???낅젰?섏꽭??");
    setErr("");
    update((prev) => ({
      ...prev,
      cardio: [...prev.cardio, { id: uid(), date, type, minutes: min, kcal: cardioKcal(type, min, weightKg) }],
    }));
  };

  const remove = (id: string) =>
    update((prev) => ({ ...prev, cardio: prev.cardio.filter((c) => c.id !== id) }));

  const dayItems = data.cardio.filter((c) => c.date === date);
  const dayKcal = dayItems.reduce((s, c) => s + c.kcal, 0);

  return (
    <div className="space-y-8">
      <section>
        <h1 className="page-title">?좎궛??/h1>
        <p className="page-sub">
          METs 怨듭떇(?뚮え kcal = METs 횞 泥댁쨷 횞 ?쒓컙)?쇰줈 怨꾩궛?⑸땲?? ?뚮え 移쇰줈由ъ쓽 50%???꾩닔?붾Ъ ?덉궛?쇰줈 ?뚮젮?쒕┰?덈떎.
          怨꾩궛 泥댁쨷? 理쒓렐 湲곕줉 泥댁쨷({weightKg}kg)?낅땲??
        </p>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="card space-y-5">
          <div>
            <span className="label">?대룞 醫낅쪟</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TYPES.map((t) => (
                <button
                  key={t}
                  onClick={() => setType(t)}
                  className={`rounded-xl border px-3 py-4 text-left transition ${
                    type === t ? "border-action bg-action/10" : "border-zinc-700 hover:border-zinc-500"
                  }`}
                >
                  <p className="text-sm font-semibold">{CARDIO_LABEL[t]}</p>
                  <p className="mt-1 text-xs text-zinc-500">{CARDIO_MET[t]} METs</p>
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="cdate">?좎쭨</label>
              <input id="cdate" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="cmin">?쒓컙 (遺?</label>
              <input id="cmin" type="number" min="1" className="input" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
            </div>
            <div className="flex items-end">
              <button onClick={add} className="btn-primary w-full">湲곕줉 異붽?</button>
            </div>
          </div>
          {err && <p className="text-sm text-red-400">{err}</p>}
          <p className="text-sm text-zinc-400">
            ?덉긽 ?뚮え <span className="font-semibold text-zinc-100">{previewKcal} kcal</span> 쨌 ?꾩닔?붾Ъ ?섏씠諛?" "}
            <span className="font-semibold text-emerald-400">+{carbPaybackG(previewKcal)}g</span>
          </p>
        </div>

        <div className="card">
          <h2 className="section-title">{date} ?⑷퀎</h2>
          <p className="stat-value">{dayKcal}<span className="ml-1 text-base text-zinc-500">kcal</span></p>
          <p className="mt-2 text-xs text-zinc-500">?섏씠諛??꾩닔?붾Ъ +{carbPaybackG(dayKcal)}g</p>
        </div>
      </section>

      <section className="card">
        <h2 className="section-title">{date} 湲곕줉</h2>
        {dayItems.length === 0 ? (
          <p className="text-sm text-zinc-500">???좎쭨???좎궛??湲곕줉???놁뒿?덈떎.</p>
        ) : (
          <ul className="divide-y divide-zinc-800">
            {dayItems.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-3 text-sm">
                <span className="font-medium">{CARDIO_LABEL[c.type]}</span>
                <span className="tabular-nums text-zinc-400">{c.minutes}遺?쨌 {c.kcal} kcal</span>
                <button onClick={() => remove(c.id)} className="text-xs text-red-400 hover:underline">??젣</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
