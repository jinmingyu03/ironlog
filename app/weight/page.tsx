"use client";

import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAppData, useToday, uid } from "@/lib/store";
import { movingAverage } from "@/lib/calc";
import EmptyState from "@/components/EmptyState";

export default function WeightPage() {
  const { data, loaded, update } = useAppData();
  const [date, setDate] = useToday();
  const [kg, setKg] = useState("");
  const [err, setErr] = useState("");

  if (!loaded) return <p className="text-zinc-500">불러오는 중...</p>;

  const series = movingAverage(data.weights);
  const sortedDesc = [...data.weights].sort((a, b) => b.date.localeCompare(a.date));

  const add = () => {
    const v = Number(kg);
    if (!v || v < 20 || v > 300) {
      setErr("20~300 kg 사이의 값을 입력하세요.");
      return;
    }
    setErr("");
    update((prev) => {
      const others = prev.weights.filter((w) => w.date !== date);
      return { ...prev, weights: [...others, { id: uid(), date, weightKg: v }] };
    });
    setKg("");
  };

  const remove = (id: string) =>
    update((prev) => ({ ...prev, weights: prev.weights.filter((w) => w.id !== id) }));

  return (
    <div className="space-y-10">
      <section>
        <span className="eyebrow">WEIGHT</span>
        <h1 className="page-title">체중 기록</h1>
        <p className="page-sub">날짜별로 체중을 기록하면 7일 이동평균 추세선을 보여 줍니다. 같은 날짜는 덮어씁니다.</p>
      </section>

      <section className="card grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="wdate">날짜</label>
          <input id="wdate" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="wkg">체중 (kg)</label>
          <input id="wkg" type="number" step="0.1" className="input" value={kg} onChange={(e) => setKg(e.target.value)} placeholder="예: 72.4" />
        </div>
        <button onClick={add} className="btn-primary">기록</button>
        {err && <p className="text-sm text-red-400 sm:col-span-3">{err}</p>}
      </section>

      <section className="card">
        <h2 className="mb-4 font-semibold">추세 그래프</h2>
        {series.length === 0 ? (
          <EmptyState title="체중 기록 없음" hint="날짜와 체중을 입력하면 추세선이 그려집니다." />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer>
              <LineChart data={series}>
                <CartesianGrid stroke="#27272a" strokeDasharray="3 3" />
                <XAxis dataKey="date" stroke="#71717a" fontSize={12} />
                <YAxis domain={["dataMin - 1", "dataMax + 1"]} stroke="#71717a" fontSize={12} />
                <Tooltip contentStyle={{ background: "#18181b", border: "1px solid #3f3f46" }} />
                <Line type="monotone" dataKey="weight" name="체중" stroke="#71717a" dot={{ r: 3 }} />
                <Line type="monotone" dataKey="ma" name="7일 평균" stroke="#f97316" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="card">
        <h2 className="mb-4 font-semibold">기록 목록</h2>
        {sortedDesc.length === 0 ? (
          <EmptyState title="기록 없음" hint="위에서 오늘 체중을 기록해 보세요." />
        ) : (
          <ul className="divide-y divide-zinc-800">
            {sortedDesc.map((w) => (
              <li key={w.id} className="flex items-center justify-between py-3 text-sm">
                <span className="text-zinc-400">{w.date}</span>
                <span className="font-semibold tabular-nums">{w.weightKg} kg</span>
                <button onClick={() => remove(w.id)} className="text-xs text-red-400 hover:underline">삭제</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
