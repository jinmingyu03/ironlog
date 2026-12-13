"use client";

import { useState } from "react";
import EmptyState from "@/components/EmptyState";
import { useAppData, useToday } from "@/lib/store";
import { buildWeekReport, shiftDate, weekRange } from "@/lib/calc";

/** 주 단위 리포트. 기준일 직전 7일을 보여주고, 이전 주로 넘겨 볼 수 있다. 추천은 하지 않는다. */
export default function ReportPage() {
  const { data, loaded } = useAppData();
  const [today] = useToday();
  const [weeksBack, setWeeksBack] = useState(0);

  if (!loaded) return <p className="text-zinc-500">불러오는 중...</p>;
  if (!today) return null;

  const endDate = shiftDate(today, -7 * weeksBack);
  const report = buildWeekReport(
    {
      meals: data.meals,
      weights: data.weights,
      sets: data.sets,
      cardio: data.cardio,
      sleep: data.sleep,
    },
    endDate,
  );
  const { from, to } = weekRange(endDate);
  const hasAny =
    report.mealDays > 0 || report.workoutSets > 0 || report.cardioMinutes > 0 || report.weightChangeKg !== null || report.avgCondition !== null;

  return (
    <div className="space-y-8">
      <section>
        <p className="eyebrow">Report</p>
        <h1 className="page-title">주간 리포트</h1>
        <p className="page-sub">지난 7일의 식단, 체중, 운동, 컨디션을 한 번에 봅니다. 목표 변경은 하지 않고 기록만 보여줍니다.</p>
      </section>

      <div className="flex items-center justify-between gap-4">
        <button onClick={() => setWeeksBack((n) => n + 1)} className="btn-ghost">← 이전 주</button>
        <p className="font-mono text-xs text-zinc-400">{from} ~ {to}</p>
        <button onClick={() => setWeeksBack((n) => Math.max(0, n - 1))} disabled={weeksBack === 0} className="btn-ghost disabled:opacity-30">다음 주 →</button>
      </div>

      {!hasAny ? (
        <EmptyState title="이 기간의 기록이 없습니다" hint="식단, 체중, 운동, 체크인을 기록하면 여기에 주간 요약이 나옵니다." />
      ) : (
        <section className="grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="식단 기록일" value={`${report.mealDays}일`} />
          <Stat label="하루 평균 칼로리" value={report.avgKcal === null ? "-" : `${report.avgKcal} kcal`} />
          <Stat label="하루 평균 탄수화물" value={report.avgCarbs === null ? "-" : `${report.avgCarbs} g`} />
          <Stat label="하루 평균 단백질" value={report.avgProtein === null ? "-" : `${report.avgProtein} g`} />
          <Stat label="하루 평균 지방" value={report.avgFat === null ? "-" : `${report.avgFat} g`} />
          <Stat
            label="체중 변화 (주간 평균)"
            value={report.weightChangeKg === null ? "-" : `${report.weightChangeKg > 0 ? "+" : ""}${report.weightChangeKg} kg`}
          />
          <Stat label="운동 세트" value={`${report.workoutSets}세트`} />
          <Stat label="유산소" value={`${report.cardioMinutes}분`} />
          <Stat label="평균 컨디션" value={report.avgCondition === null ? "-" : `${report.avgCondition}점`} />
        </section>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-black p-6">
      <p className="label">{label}</p>
      <p className="mt-2 font-mono text-2xl font-black tabular-nums">{value}</p>
    </div>
  );
}
