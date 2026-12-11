"use client";

import { useState } from "react";
import { useAppData, useToday, uid, type SleepEntry } from "@/lib/store";
import { conditionScore, trafficLight } from "@/lib/calc";

export default function SleepPage() {
  const { data, loaded, update } = useAppData();
  const [date, setDate] = useToday();
  const [hours, setHours] = useState("7");
  const [fatigue, setFatigue] = useState(3);
  const [soreness, setSoreness] = useState(2);

  if (!loaded) return <p className="text-zinc-500">遺덈윭?ㅻ뒗 以?..</p>;

  const existing = data.sleep.find((s) => s.date === date);
  const h = Number(hours) || 0;
  const preview = conditionScore(h, fatigue, soreness);
  const light = trafficLight(preview);

  const save = () => {
    update((prev) => {
      const others = prev.sleep.filter((s) => s.date !== date);
      const entry: SleepEntry = { id: existing?.id ?? uid(), date, hours: h, fatigue, soreness };
      return { ...prev, sleep: [...others, entry] };
    });
  };

  const recent = [...data.sleep].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);

  return (
    <div className="space-y-8">
      <section>
        <h1 className="page-title">而⑤뵒??泥댄겕??/h1>
        <p className="page-sub">?섎㈃怨??쇰줈?꾨? ?낅젰?섎㈃ 而⑤뵒???먯닔? ?좏샇?깆쑝濡??뱀씪 ?덈젴 媛뺣룄瑜??쒖븞?⑸땲??</p>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="card space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="sdate">?좎쭨</label>
              <input id="sdate" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="shours">?섎㈃ ?쒓컙 (?쒓컙)</label>
              <input id="shours" type="number" step="0.5" min="0" max="24" className="input" value={hours} onChange={(e) => setHours(e.target.value)} />
            </div>
          </div>

          <Scale label="?쇰줈?? hint="1 = 嫄곗쓽 ?놁쓬, 5 = 留ㅼ슦 ?쇨낀" value={fatigue} onChange={setFatigue} />
          <Scale label="洹쇱쑁?? hint="1 = ?놁쓬, 5 = ?ы븿" value={soreness} onChange={setSoreness} />

          <div className="flex items-center gap-3">
            <button onClick={save} className="btn-primary">{existing ? "?ㅻ뒛 泥댄겕???섏젙" : "?ㅻ뒛 泥댄겕?????}</button>
            {existing && <span className="text-xs text-zinc-500">???좎쭨???대? 湲곕줉???덉뒿?덈떎</span>}
          </div>
        </div>

        <div className="card flex flex-col items-center justify-center text-center">
          <p className="text-xs text-zinc-400">?덉긽 而⑤뵒???먯닔</p>
          <p className="mt-2 text-6xl font-black tabular-nums">{preview}</p>
          <p className="mt-4 text-3xl">{light.emoji}</p>
          <p className="mt-2 text-sm font-semibold">{light.label}</p>
          <p className="mt-3 text-xs leading-relaxed text-zinc-500">
            {light.adjustPct === 0
              ? "怨꾪쉷??以묐웾 洹몃?濡?吏꾪뻾?섏꽭??"
              : `紐⑺몴 以묐웾 ${light.adjustPct}%, ?댁떇 +${light.restExtraSec}珥덈? 沅뚯옣?⑸땲??`}
          </p>
        </div>
      </section>

      <section className="card">
        <h2 className="section-title">理쒓렐 湲곕줉</h2>
        {recent.length === 0 ? (
          <p className="text-sm text-zinc-500">?꾩쭅 泥댄겕??湲곕줉???놁뒿?덈떎.</p>
        ) : (
          <ul className="divide-y divide-zinc-800">
            {recent.map((s) => {
              const sc = conditionScore(s.hours, s.fatigue, s.soreness);
              const l = trafficLight(sc);
              return (
                <li key={s.id} className="flex items-center justify-between py-3 text-sm">
                  <span className="text-zinc-400">{s.date}</span>
                  <span>?섎㈃ {s.hours}h 쨌 ?쇰줈 {s.fatigue} 쨌 洹쇱쑁??{s.soreness}</span>
                  <span className="font-semibold">{l.emoji} {sc}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function Scale({ label, hint, value, onChange }: { label: string; hint: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-xs text-zinc-500">{hint}</span>
      </div>
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            onClick={() => onChange(n)}
            className={`rounded-xl border py-3 text-sm font-semibold transition ${
              value === n ? "border-action bg-action/15 text-action" : "border-zinc-700 text-zinc-400 hover:border-zinc-500"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
