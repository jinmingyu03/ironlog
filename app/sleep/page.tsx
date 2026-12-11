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

  if (!loaded) return <p className="text-zinc-500">불러오는 중...</p>;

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
        <h1 className="page-title">컨디션 체크인</h1>
        <p className="page-sub">수면과 피로도를 입력하면 컨디션 점수와 신호등으로 당일 훈련 강도를 제안합니다.</p>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="card space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="sdate">날짜</label>
              <input id="sdate" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="shours">수면 시간 (시간)</label>
              <input id="shours" type="number" step="0.5" min="0" max="24" className="input" value={hours} onChange={(e) => setHours(e.target.value)} />
            </div>
          </div>

          <Scale label="피로도" hint="1 = 거의 없음, 5 = 매우 피곤" value={fatigue} onChange={setFatigue} />
          <Scale label="근육통" hint="1 = 없음, 5 = 심함" value={soreness} onChange={setSoreness} />

          <div className="flex items-center gap-3">
            <button onClick={save} className="btn-primary">{existing ? "오늘 체크인 수정" : "오늘 체크인 저장"}</button>
            {existing && <span className="text-xs text-zinc-500">이 날짜에 이미 기록이 있습니다</span>}
          </div>
        </div>

        <div className="card flex flex-col items-center justify-center text-center">
          <p className="text-xs text-zinc-400">예상 컨디션 점수</p>
          <p className="mt-2 text-6xl font-black tabular-nums">{preview}</p>
          <p className="mt-4 text-3xl">{light.emoji}</p>
          <p className="mt-2 text-sm font-semibold">{light.label}</p>
          <p className="mt-3 text-xs leading-relaxed text-zinc-500">
            {light.adjustPct === 0
              ? "계획한 중량 그대로 진행하세요."
              : `목표 중량 ${light.adjustPct}%, 휴식 +${light.restExtraSec}초를 권장합니다.`}
          </p>
        </div>
      </section>

      <section className="card">
        <h2 className="section-title">최근 기록</h2>
        {recent.length === 0 ? (
          <p className="text-sm text-zinc-500">아직 체크인 기록이 없습니다.</p>
        ) : (
          <ul className="divide-y divide-zinc-800">
            {recent.map((s) => {
              const sc = conditionScore(s.hours, s.fatigue, s.soreness);
              const l = trafficLight(sc);
              return (
                <li key={s.id} className="flex items-center justify-between py-3 text-sm">
                  <span className="text-zinc-400">{s.date}</span>
                  <span>수면 {s.hours}h · 피로 {s.fatigue} · 근육통 {s.soreness}</span>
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
              value === n ? "border-orange-500 bg-orange-500/15 text-orange-300" : "border-zinc-700 text-zinc-400 hover:border-zinc-500"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
