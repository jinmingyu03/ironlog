"use client";

import { useState } from "react";
import EmptyState from "@/components/EmptyState";
import { useAppData, useCurrentYear, useToday } from "@/lib/store";
import { GOAL_LABEL, buildWeekReport, targetKcal, goalStatus, macroTargets, shiftDate, targetProtein, weekRange, weeklyKcalTarget } from "@/lib/calc";
import { renderWeekCard } from "@/lib/weekCard";

/** 주 단위 리포트. 기준일 직전 7일을 보여주고, 이전 주로 넘겨 볼 수 있다. 추천은 하지 않는다. */
export default function ReportPage() {
  const { data, loaded } = useAppData();
  const [today] = useToday();
  const [weeksBack, setWeeksBack] = useState(0);
  const [saving, setSaving] = useState(false);
  const year = useCurrentYear();

  if (!loaded) return <p className="text-zinc-500">불러오는 중...</p>;
  if (!today) return null;

  const endDate = shiftDate(today, -7 * weeksBack);
  const latestW = [...data.weights].sort((a, b) => b.date.localeCompare(a.date))[0];
  const profile = data.profile;
  // 목표 기준: 주의 마지막 날 기준 목표 칼로리, 최신 체중 기준 단백질·탄·지
  const kcalGoal =
    profile && latestW && year ? targetKcal(profile, latestW.weightKg, year) : null;
  const proteinGoal = profile && latestW ? targetProtein(profile, latestW.weightKg) : null;
  const macros =
    profile && latestW && kcalGoal !== null ? macroTargets(profile, latestW.weightKg, kcalGoal) : null;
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
    report.mealDays > 0 || report.workoutDays > 0 || report.weightChangeKg !== null || report.avgCondition !== null;

  const saveCard = async () => {
    setSaving(true);
    try {
      const goalLabel = profile ? GOAL_LABEL[profile.goal] : "목표 미설정";
      const blob = await renderWeekCard(report, goalLabel);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ironlog-week-${report.to}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setSaving(false);
    }
  };

  const macroRows = [
    { label: "칼로리", avg: report.avgKcal, goal: kcalGoal, unit: "kcal" },
    { label: "탄수화물", avg: report.avgCarbs, goal: macros?.carbs ?? null, unit: "g" },
    { label: "단백질", avg: report.avgProtein, goal: proteinGoal, unit: "g" },
    { label: "지방", avg: report.avgFat, goal: macros?.fat ?? null, unit: "g" },
  ];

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
      <div className="flex justify-end">
        <button onClick={saveCard} disabled={saving || !hasAny} className="btn-ghost disabled:opacity-40">
          {saving ? "만드는 중..." : "카드 이미지 저장"}
        </button>
      </div>

      {!hasAny ? (
        <EmptyState title="이 기간의 기록이 없습니다" hint="식단, 체중, 운동, 체크인을 기록하면 여기에 주간 요약이 나옵니다." />
      ) : (
        <>
          <section className="grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="식단 기록일" value={`${report.mealDays}일`} />
            <Stat
              label="체중 변화 (주간 평균)"
              value={report.weightChangeKg === null ? "-" : `${report.weightChangeKg > 0 ? "+" : ""}${report.weightChangeKg} kg`}
            />
            <Stat label="운동한 날" value={`${report.workoutDays}일`} />
            <Stat label="평균 컨디션" value={report.avgCondition === null ? "-" : `${report.avgCondition}점`} />
          </section>

          {kcalGoal !== null && (
            <section className="grid gap-px bg-white/10">
              <Stat
                label="주간 칼로리 (합계)"
                value={`${report.totalKcal.toLocaleString()} kcal`}
                note={(() => {
                  const weeklyGoal = weeklyKcalTarget(kcalGoal);
                  const diff = Math.round(report.totalKcal - weeklyGoal);
                  return (
                    <span className="text-action">
                      주간 목표 {weeklyGoal.toLocaleString()} kcal · {diff > 0 ? `${diff.toLocaleString()} kcal 초과` : `${(-diff).toLocaleString()} kcal 남음`}
                    </span>
                  );
                })()}
              />
            </section>
          )}

          <section className="grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
            {macroRows.map((r) => {
              const status = r.avg === null ? null : goalStatus(r.avg, r.goal);
              const diff = r.avg !== null && r.goal !== null ? Math.round(r.avg - r.goal) : 0;
              return (
                <Stat
                  key={r.label}
                  label={`하루 평균 ${r.label}`}
                  value={r.avg === null ? "-" : `${r.avg} ${r.unit}`}
                  note={
                    r.goal === null ? (
                      <span className="text-zinc-500">목표 미설정</span>
                    ) : (
                      <>
                        <span className="text-action">목표 {Math.round(r.goal)} {r.unit}</span>
                        {status && (
                          <span className="ml-2 text-sm font-black">
                            {status === "달성" ? "달성" : `${status} ${diff > 0 ? "+" : ""}${diff}${r.unit}`}
                          </span>
                        )}
                      </>
                    )
                  }
                />
              );
            })}
          </section>

          <section className="space-y-3 border border-white/10 p-6">
            <p className="label">주간 피드백</p>
            {!profile ? (
              <p className="text-sm text-zinc-500">목표를 설정하면 잘한 점과 부족한 점을 여기서 알려드립니다.</p>
            ) : report.mealDays === 0 ? (
              <p className="text-sm text-zinc-500">이 주에 식단 기록이 없어 비교할 수 없습니다.</p>
            ) : (
              <ul className="space-y-2 text-sm text-zinc-300">
                {feedbackLines(
                  { avgKcal: report.avgKcal, avgCarbs: report.avgCarbs, avgProtein: report.avgProtein, avgFat: report.avgFat },
                  kcalGoal,
                  macros,
                  proteinGoal,
                ).map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

/** 주간 피드백 문장. 달성·초과·미달 순서로 말하고, 상태 단어에 색을 입힌다. */
function feedbackLines(
  report: { avgKcal: number | null; avgCarbs: number | null; avgProtein: number | null; avgFat: number | null },
  kcalGoal: number | null,
  macros: { carbs: number; fat: number } | null,
  proteinGoal: number | null,
): React.ReactNode[] {
  const rows = [
    { label: "칼로리", s: goalStatus(report.avgKcal ?? NaN, kcalGoal) },
    { label: "탄수화물", s: goalStatus(report.avgCarbs ?? NaN, macros?.carbs ?? null) },
    { label: "단백질", s: goalStatus(report.avgProtein ?? NaN, proteinGoal) },
    { label: "지방", s: goalStatus(report.avgFat ?? NaN, macros?.fat ?? null) },
  ].filter((r) => r.s !== null);
  if (rows.length === 0) return ["비교할 목표가 없습니다."];

  const ok = rows.filter((r) => r.s === "달성").map((r) => r.label);
  const over = rows.filter((r) => r.s === "초과").map((r) => r.label);
  const under = rows.filter((r) => r.s === "부족").map((r) => r.label);
  const lines: React.ReactNode[] = [];
  if (ok.length)
    lines.push(
      <>{listWithJosa(ok)} 목표를 달성하였습니다.</>,
    );
  if (over.length)
    lines.push(
      <>{listWithJosa(over)} 목표를 초과하였습니다.</>,
    );
  if (under.length)
    lines.push(
      <>{listWithJosa(under)} 목표에 미달하였습니다.</>,
    );
  return lines;
}

/** 마지막 글자 받침 유무에 맞춰 은/는을 붙인다. 목록이면 쉼표로 잇고 마지막 항목에만 붙인다. */
function listWithJosa(words: string[]): string {
  const last = words[words.length - 1];
  const code = last.charCodeAt(last.length - 1);
  const hasBatchim = (code - 0xac00) % 28 !== 0;
  return `${words.join(", ")}${hasBatchim ? "은" : "는"}`;
}

function Stat({ label, value, note }: { label: string; value: string; note?: React.ReactNode }) {
  return (
    <div className="bg-black p-6">
      <p className="label">{label}</p>
      <p className="mt-2 font-mono text-2xl font-black tabular-nums">{value}</p>
      {note && <p className="mt-2 font-mono text-[11px]">{note}</p>}
    </div>
  );
}
