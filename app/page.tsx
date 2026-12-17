"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import LandingHero from "@/components/LandingHero";
import DailyCheckin from "@/components/DailyCheckin";
import CheckMark from "@/components/CheckMark";
import { useCountUp } from "@/lib/useCountUp";
import CoachCard from "@/components/CoachCard";
import { renderWeekCard } from "@/lib/weekCard";
import { uid, useAppData, useCurrentYear, useToday, type CardioEntry, type MealEntry, type WorkoutSet } from "@/lib/store";
import {
  GOAL_LABEL,
  buildWeekReport,
  carbPaybackG,
  monthGrid,
  monthWorkoutDays,
  dayReviewItems,
  shiftDate,
  weekdayOf,
  conditionScore,
  dailyKcalTarget,
  goalStatus,
  macroTargets,
  weeklyFeedback,
  movingAverage,
  targetProtein,
  trafficLight,
  goalEta,
} from "@/lib/calc";

export default function Dashboard() {
  const { data, loaded, update } = useAppData();
  const [today] = useToday();
  const year = useCurrentYear();
  const [newSupp, setNewSupp] = useState("");
  const [weightDraft, setWeightDraft] = useState("");
  // 어제 리뷰 닫힘 여부 (localStorage에서 마운트 후 읽는다)
  const [reviewDone, setReviewDone] = useState(false);
  // 월요일 주간 리포트 닫힘 여부
  const [reportDone, setReportDone] = useState(false);
  const [reportShown, setReportShown] = useState(false);
  const reviewStorageKey = today ? `ironlog-review-${today}` : "";
  useEffect(() => {
    if (!reviewStorageKey) return;
    setReviewDone(localStorage.getItem(reviewStorageKey) === "done");
  }, [reviewStorageKey]);
  useEffect(() => {
    if (!today) return;
    // 월요일에만, 그 주(월요일 날짜) 기준으로 한 번 띄운다
    const isMonday = weekdayOf(today) === 1;
    const key = `ironlog-weekreport-${today}`;
    setReportShown(isMonday && localStorage.getItem(key) !== "done");
    setReportDone(localStorage.getItem(key) === "done");
  }, [today]);

  const { profile, weights, meals, sets, sleep, cardio, supplements, supplementLog } = data;
  const takenToday = supplementLog[today] ?? [];
  const takenCount = takenToday.filter((n) => supplements.includes(n)).length;

  // 훅은 조기 return 전에 모두 호출해야 한다
  const latest = useMemo(() => [...weights].sort((a, b) => b.date.localeCompare(a.date))[0], [weights]);
  const todayMeals = useMemo(() => meals.filter((m) => m.date === today), [meals, today]);

  if (!loaded) return <p className="font-mono text-xs uppercase tracking-widest text-zinc-600">loading...</p>;

  const toggleSupp = (name: string) => {
    update((prev) => {
      const cur = prev.supplementLog[today] ?? [];
      const next = cur.includes(name) ? cur.filter((n) => n !== name) : [...cur, name];
      return { ...prev, supplementLog: { ...prev.supplementLog, [today]: next } };
    });
  };

  const addSupp = () => {
    const name = newSupp.trim();
    if (!name || supplements.includes(name)) return;
    update((prev) => ({ ...prev, supplements: [...prev.supplements, name] }));
    setNewSupp("");
  };

  const removeSupp = (name: string) => {
    update((prev) => ({ ...prev, supplements: prev.supplements.filter((n) => n !== name) }));
  };

  const checkin = <DailyCheckin today={today} loaded={loaded} data={data} update={update} />;

  if (!profile) {
    const todaySetsNoProfile = sets.filter((s) => s.date === today);
    const exercisesNoProfile = new Set(todaySetsNoProfile.map((s) => s.exercise)).size;
    const sumMeal = (k: "kcal" | "carbsG" | "proteinG" | "fatG") => todayMeals.reduce((s, m) => s + m[k], 0);
    return (
      <div className="space-y-12">
        {checkin}
        <LandingHero />
        <section className="grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/workout" className="group bg-black p-6 transition hover:bg-white/[0.03]">
            <p className="label">오늘 운동</p>
            <p className="stat-value">{exercisesNoProfile}<span className="ml-1 text-base text-zinc-600">종목</span></p>
            <p className="mt-2 font-mono text-[11px] text-zinc-500">오늘 기록</p>
          </Link>
          <Link href="/diet" className="group bg-black p-6 transition hover:bg-white/[0.03]">
            <p className="label">오늘 칼로리</p>
            <p className="stat-value">{Math.round(sumMeal("kcal"))}<span className="ml-1 text-base text-zinc-600">kcal</span></p>
            <p className="mt-2 font-mono text-[11px] text-zinc-500">목표는 GOAL에서 설정</p>
          </Link>
          <Link href="/diet" className="group bg-black p-6 transition hover:bg-white/[0.03]">
            <p className="label">탄수화물</p>
            <p className="stat-value">{Math.round(sumMeal("carbsG"))}<span className="ml-1 text-base text-zinc-600">g</span></p>
            <p className="mt-2 font-mono text-[11px] text-zinc-500">오늘 섭취</p>
          </Link>
          <Link href="/diet" className="group bg-black p-6 transition hover:bg-white/[0.03]">
            <p className="label">단백질 · 지방</p>
            <p className="stat-value">{Math.round(sumMeal("proteinG"))}<span className="ml-1 text-base text-zinc-600">/ {Math.round(sumMeal("fatG"))}g</span></p>
            <p className="mt-2 font-mono text-[11px] text-zinc-500">오늘 섭취</p>
          </Link>
        </section>
        <section className="flex flex-wrap gap-3">
          <Link href="/goal" className="btn-primary">목표 설정하기 →</Link>
          <Link href="/backup" className="btn-ghost">데이터 가져오기</Link>
        </section>
      </div>
    );
  }

  const kcalGoal = latest && year && today ? dailyKcalTarget(profile, latest.weightKg, year, today) : null;
  const kcalEaten = todayMeals.reduce((s, m) => s + m.kcal, 0);
  const proteinEaten = todayMeals.reduce((s, m) => s + m.proteinG, 0);
  const carbsEaten = todayMeals.reduce((s, m) => s + m.carbsG, 0);
  const fatEaten = todayMeals.reduce((s, m) => s + m.fatG, 0);
  const todayCardio = cardio.filter((c) => c.date === today);
  const burned = todayCardio.reduce((s, c) => s + c.kcal, 0);
  const payback = carbPaybackG(burned);

  // 탄수화물 목표는 유산소 페이백을 더한 값
  const macros = latest && kcalGoal ? macroTargets(profile, latest.weightKg, kcalGoal) : null;
  const proteinGoal = macros ? macros.protein : latest ? targetProtein(profile, latest.weightKg) : null;
  const carbsGoal = macros ? macros.carbs + payback : null;
  const fatGoal = macros ? macros.fat : null;

  const todaySleep = sleep.find((s) => s.date === today);
  const score = todaySleep ? conditionScore(todaySleep.hours, todaySleep.fatigue, todaySleep.soreness) : null;
  const light = score !== null ? trafficLight(score) : null;

  const todaySets = sets.filter((s) => s.date === today);
  const todayExercises = new Set(todaySets.map((s) => s.exercise)).size;

  const ma = movingAverage(weights);
  const lastMa = ma.length ? ma[ma.length - 1].ma : null;
  const weekAgo = ma.length >= 8 ? ma[ma.length - 8].ma : null;
  const trend = lastMa !== null && weekAgo !== null ? Math.round((lastMa - weekAgo) * 10) / 10 : null;

  const pct = (v: number, g: number | null) => (g ? Math.min(100, Math.round((v / g) * 100)) : 0);

  // 주간 피드백: 체중 기록이 충분할 때만 추천. 적용은 버튼으로만 반영한다
  const feedbackRaw = profile && today ? weeklyFeedback(profile, weights, today) : null;

  // 어제 리뷰: 어제 식단 기록이 있을 때만 보여준다. 닫으면 그날은 다시 뜨지 않는다.
  const yesterday = today ? shiftDate(today, -1) : "";
  const yesterdayMeals = yesterday ? meals.filter((m) => m.date === yesterday) : [];
  const reviewKey = today ? `ironlog-review-${today}` : "";
  const reviewHidden = reviewDone;
  const yesterdayReview =
    profile && latest && yesterdayMeals.length > 0 && !reviewHidden
      ? dayReviewItems(
          profile,
          latest.weightKg,
          yesterday,
          {
            kcal: yesterdayMeals.reduce((s, m) => s + m.kcal, 0),
            carbs: yesterdayMeals.reduce((s, m) => s + m.carbsG, 0),
            protein: yesterdayMeals.reduce((s, m) => s + m.proteinG, 0),
            fat: yesterdayMeals.reduce((s, m) => s + m.fatG, 0),
          },
          carbPaybackG(
            cardio.filter((c) => c.date === yesterday).reduce((s, c) => s + c.kcal, 0),
          ),
        )
      : null;
  const closeReview = () => {
    if (reviewKey) localStorage.setItem(reviewKey, "done");
    setReviewDone(true);
  };

  // 오늘 체중 입력: 오늘 기록이 있으면 그 값을 고쳐 쓰고, 없으면 새로 만든다
  const todayWeight = weights.find((w) => w.date === today);
  const saveWeight = () => {
    const v = Number(weightDraft);
    if (!Number.isFinite(v) || v <= 0 || !today) return;
    update((prev) => ({
      ...prev,
      weights: [
        ...prev.weights.filter((w) => w.date !== today),
        { id: todayWeight?.id ?? uid(), date: today, weightKg: v },
      ],
    }));
    setWeightDraft("");
  };
  const toggleCheckin = () =>
    update((prev) => ({ ...prev, checkinEnabled: prev.checkinEnabled === false }));
  // 적용 후 7일 동안은 같은 추천을 다시 보여주지 않는다
  const appliedRecently =
    !!profile.feedbackAppliedOn &&
    !!today &&
    Date.parse(today) - Date.parse(profile.feedbackAppliedOn) < 7 * 86400000;
  const feedback = appliedRecently ? null : feedbackRaw;

  // 목표 도달 예상일 (목표 체중과 최근 속도로 계산. 방향이 맞을 때만 표시)
  const eta = profile && today ? goalEta(profile, weights, today) : null;

  // AI 코치에 보낼 최근 7일 요약 (숫자만)
  const coachDays = today
    ? Array.from({ length: 7 }, (_, i) => shiftDate(today, i - 6)).map((d) => {
        const dm = meals.filter((m) => m.date === d);
        const w = weights.find((x) => x.date === d);
        const sl = sleep.find((x) => x.date === d);
        return {
          date: d,
          kcal: dm.length ? Math.round(dm.reduce((s, m) => s + m.kcal, 0)) : null,
          proteinG: dm.length ? Math.round(dm.reduce((s, m) => s + m.proteinG, 0)) : null,
          weightKg: w ? w.weightKg : null,
          sleepHours: sl ? sl.hours : null,
          workoutSets: sets.filter((s) => s.date === d).length,
          cardioMin: cardio.filter((c) => c.date === d).reduce((s, c) => s + c.minutes, 0),
        };
      })
    : [];
  const applyFeedback = () => {
    if (!feedback) return;
    update((prev) => {
      if (!prev.profile) return prev;
      const cur = prev.profile.kcalAdjust ?? 0;
      return {
        ...prev,
        profile: { ...prev.profile, kcalAdjust: cur + feedback.suggestKcal, feedbackAppliedOn: today },
      };
    });
  };

  return (
    <div className="space-y-14">
      {checkin}
      <section className="grid gap-8 border-b border-white/10 pb-12 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <p className="eyebrow">{today}</p>
          <h1 className="page-title">Today</h1>
          <p className="page-sub">{GOAL_LABEL[profile.goal]}</p>
        </div>
        {light && (
          <div className="flex items-center gap-3 border border-white/15 px-5 py-3 font-mono text-xs uppercase tracking-[0.15em]">
            <span>{light.emoji}</span>
            <span>{light.label}</span>
          </div>
        )}
      </section>

      <section className="grid gap-px bg-white/10 md:grid-cols-2 xl:grid-cols-4">
        <MacroRing href="/diet" label="하루 섭취 목표" eaten={kcalEaten} goal={kcalGoal} unit="kcal" />
        <MacroRing href="/diet" label="Carbs" eaten={carbsEaten} goal={carbsGoal} unit="g" note={payback > 0 ? `유산소 +${payback}g 포함` : undefined} />
        <MacroRing href="/diet" label="Protein" eaten={proteinEaten} goal={proteinGoal} unit="g" />
        <MacroRing href="/diet" label="Fat" eaten={fatEaten} goal={fatGoal} unit="g" />
      </section>

      <section className="grid gap-px bg-white/10 md:grid-cols-3">
        <Link href="/weight" className="group bg-black p-6 transition hover:bg-white/[0.03]">
          <p className="label">Weight</p>
          <p className="stat-value">{latest ? latest.weightKg : "—"}<span className="ml-1 text-base text-zinc-600">kg</span></p>
          <p className="mt-3 font-mono text-[11px] text-zinc-500">
            {lastMa ? `7d avg ${lastMa}` : "기록 필요"}
            {trend !== null && <span className={trend <= 0 ? " text-accent" : " text-rose-400"}> · {trend > 0 ? "+" : ""}{trend}/wk</span>}
          </p>
          {eta && (
            <p className="mt-2 font-mono text-[11px] text-action">
              목표 {profile.targetWeightKg}kg · 이 속도면 {eta.date} 도달
            </p>
          )}
        </Link>
        <Link href="/sleep" className="group bg-black p-6 transition hover:bg-white/[0.03]">
          <p className="label">Recovery</p>
          <p className="stat-value">{score ?? "—"}<span className="ml-1 text-base text-zinc-600">/100</span></p>
          <p className="mt-3 font-mono text-[11px] text-zinc-500">
            {light ? `${light.emoji} ${light.adjustPct === 0 ? "목표 중량 유지" : `목표 중량 ${light.adjustPct}%`}` : "체크인 전"}
          </p>
        </Link>
        <a href="#supplements" className="group bg-black p-6 transition hover:bg-white/[0.03]">
          <p className="label">Supplements</p>
          <p className="stat-value">
            {supplements.length === 0 ? "—" : takenCount}
            {supplements.length > 0 && <span className="ml-1 text-base text-zinc-600">/{supplements.length}</span>}
          </p>
          <p className="mt-3 font-mono text-[11px] text-zinc-500">
            {supplements.length === 0 ? "아래에서 영양제를 추가하세요" : "오늘 복용"}
          </p>
        </a>
      </section>

      <CoachCard
        goal={profile.goal}
        days={coachDays}
      />

      <MonthWorkoutCalendar sets={sets} cardio={cardio} meals={meals} today={today} />

      {reportShown && !reportDone && (
        <MondayReport
          report={buildWeekReport({ meals, weights, sets, cardio, sleep }, shiftDate(today, -1))}
          onClose={() => {
            localStorage.setItem(`ironlog-weekreport-${today}`, "done");
            setReportDone(true);
          }}
        />
      )}

      {yesterdayReview && (
        <section className="space-y-3 border border-white/10 p-6">
          <div className="flex items-center justify-between">
            <p className="label">어제 리뷰 · {yesterday}</p>
            <button onClick={closeReview} className="font-mono text-[11px] uppercase tracking-[0.1em] text-zinc-500 hover:text-action">닫기</button>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {yesterdayReview.map((r) => {
              const diffPct = Math.round((r.eaten / r.goal - 1) * 100);
              return (
                <li key={r.key} className="flex items-center justify-between rounded-lg bg-zinc-950 px-4 py-3 text-sm">
                  <span className="text-zinc-400">{r.label}</span>
                  <span className="tabular-nums">
                    {Math.round(r.eaten)} / {Math.round(r.goal)} {r.unit}
                    {r.status && (
                      <span className="ml-2 font-mono text-[10px] font-bold uppercase text-action">
                        {r.status === "달성" ? "달성" : `${r.status} ${diffPct > 0 ? "+" : ""}${diffPct}%`}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {feedback && (
        <section className="space-y-3 border border-white/10 p-6">
          <p className="label">주간 피드백</p>
          <p className="text-sm text-zinc-300">{feedback.message}</p>
          <p className="font-mono text-[11px] text-zinc-500">
            지난 7일 평균 {feedback.avgKg}kg · 직전 7일 {feedback.prevAvgKg}kg
            {feedback.expectedWeeklyKg !== null && ` · 목표 ${feedback.expectedWeeklyKg > 0 ? "+" : ""}${feedback.expectedWeeklyKg}kg/주`}
          </p>
          {feedback.suggestKcal !== 0 && (
            <button onClick={applyFeedback} className="btn-primary">
              하루 {feedback.suggestKcal > 0 ? "+" : ""}{feedback.suggestKcal}kcal 적용
            </button>
          )}
        </section>
      )}

      <section id="supplements" className="space-y-4 border border-white/10 p-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
          <div className="space-y-2">
            <p className="label">오늘 체중</p>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="0.1"
                min="0"
                placeholder={todayWeight ? `${todayWeight.weightKg}kg` : "예: 70.5"}
                value={weightDraft}
                onChange={(e) => setWeightDraft(e.target.value)}
                className="input !w-32 !py-2"
                aria-label="오늘 체중 (kg)"
              />
              <button onClick={saveWeight} className="btn-ghost !py-2">{todayWeight ? "수정" : "저장"}</button>
            </div>
          </div>
          <button onClick={toggleCheckin} className="font-mono text-[11px] uppercase tracking-[0.1em] text-zinc-500 hover:text-action">
            체크인 팝업: {data.checkinEnabled === false ? "꺼짐" : "켜짐"}
          </button>
        </div>
        <div className="flex items-center justify-between">
          <p className="label">Supplements · 오늘 복용</p>
          <p className="font-mono text-[11px] text-zinc-500">
            {supplements.length === 0 ? "" : `${takenToday.filter((n) => supplements.includes(n)).length}/${supplements.length}`}
          </p>
        </div>
        {supplements.length === 0 ? (
          <p className="text-sm text-zinc-500">등록된 영양제가 없습니다. 아래에서 추가하세요.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {supplements.map((name) => {
              const done = takenToday.includes(name);
              return (
                <li key={name} className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => toggleSupp(name)}
                    className={`flex flex-1 items-center gap-3 rounded-lg border px-4 py-3 text-left text-sm transition ${done ? "border-action/60 bg-action/10 text-action" : "border-white/15 text-zinc-300 hover:bg-white/[0.03]"}`}
                  >
                    <CheckMark on={done} />
                    <span>{name}</span>
                  </button>
                  <button onClick={() => removeSupp(name)} className="font-mono text-[11px] text-zinc-600 hover:text-rose-400" aria-label={`${name} 삭제`}>
                    삭제
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex gap-2">
          <input
            value={newSupp}
            onChange={(e) => setNewSupp(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addSupp()}
            placeholder="영양제 이름 (예: 비타민D)"
            className="input flex-1"
          />
          <button onClick={addSupp} className="btn-ghost">추가</button>
        </div>
      </section>

      <section className="grid gap-px bg-white/10 md:grid-cols-2">
        <Link href="/workout" className="group bg-black p-8 transition hover:bg-white/[0.03]">
          <p className="label">Workout</p>
          <p className="mt-3 font-mono text-sm text-zinc-400">{todaySets.length === 0 ? "오늘 기록 없음" : `오늘 ${todayExercises} 종목`}</p>
          <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.15em] text-zinc-600 group-hover:text-accent">Open →</p>
        </Link>
        <Link href="/cardio" className="group bg-black p-8 transition hover:bg-white/[0.03]">
          <p className="label">Cardio · Carb payback</p>
          <p className="mt-3 font-mono text-sm text-zinc-300">
            burned <span className="text-zinc-100">{burned} kcal</span>
            {payback > 0 && <> · +<span className="text-accent">{payback} g</span> carbs</>}
          </p>
          {burned === 0 && <p className="mt-3 text-sm text-zinc-500">오늘 유산소 기록이 없습니다.</p>}
          <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.15em] text-zinc-600 group-hover:text-accent">Open →</p>
        </Link>
      </section>
    </div>
  );
}

/** 영양소 하루 할당량 카드. 가운데 링은 달성률(%), 오른쪽은 섭취/목표 */
function MacroRing({
  href,
  label,
  eaten,
  goal,
  unit,
  note,
}: {
  href: string;
  label: string;
  eaten: number;
  goal: number | null;
  unit: string;
  note?: string;
}) {
  const rounded = Math.round(eaten);
  // 표시용 퍼센트는 100%를 넘어도 그대로 보여준다. 링은 아래 Ring에서 100%까지만 채운다.
  const p = goal ? Math.round((eaten / goal) * 100) : 0;
  const status = goalStatus(eaten, goal);
  const diff = goal !== null ? Math.round(eaten - goal) : 0;
  return (
    <Link
      href={href}
      className="group relative flex items-center gap-5 overflow-hidden bg-black/80 p-6 transition duration-300 hover:bg-white/[0.04]"
    >
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-action/10 blur-2xl transition group-hover:bg-action/20" />
      <Ring pct={p} center={goal === null ? "-" : `${p}%`} />
      <div className="relative min-w-0">
        <p className="label">{label}</p>
        <p className="font-mono text-4xl font-black tabular-nums tracking-tight">{rounded}</p>
        <p className="mt-2 font-mono text-[11px] text-zinc-500">
          / {goal ?? "-"} {unit}
          {status === "초과" && <span className="text-action"> · +{diff}</span>}
          {status === "부족" && <span className="text-action"> · {diff}</span>}
        </p>
        {note && <p className="mt-1 font-mono text-[10px] text-zinc-600">{note}</p>}
        {status && (
          <p className="mt-2 inline-block bg-action/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-action">
            {status === "달성" ? "목표 달성" : status}
          </p>
        )}
      </div>
    </Link>
  );
}

/** 월요일 첫 진입 때 지난 7일 요약을 한 번 보여준다. 닫으면 그 주는 다시 뜨지 않는다. */
function MondayReport({
  report,
  onClose,
}: {
  report: ReturnType<typeof buildWeekReport>;
  onClose: () => void;
}) {
  const v = (n: number | null, unit: string) => (n === null ? "-" : `${n} ${unit}`);
  const [saving, setSaving] = useState(false);
  const saveCard = async () => {
    setSaving(true);
    try {
      const blob = await renderWeekCard(report, "주간 요약");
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
  return (
    <section className="space-y-3 border border-action/40 bg-action/5 p-6">
      <div className="flex items-center justify-between">
        <p className="label">지난 주 리포트 · {report.from} ~ {report.to}</p>
        <button onClick={onClose} className="font-mono text-[11px] uppercase tracking-[0.1em] text-zinc-500 hover:text-action">닫기</button>
      </div>
      <ul className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <li className="rounded-lg bg-zinc-950 px-4 py-3">식단 기록 {report.mealDays}일</li>
        <li className="rounded-lg bg-zinc-950 px-4 py-3">하루 평균 칼로리 <span className="tabular-nums">{v(report.avgKcal, "kcal")}</span></li>
        <li className="rounded-lg bg-zinc-950 px-4 py-3">하루 평균 탄수 <span className="tabular-nums">{v(report.avgCarbs, "g")}</span></li>
        <li className="rounded-lg bg-zinc-950 px-4 py-3">하루 평균 단백질 <span className="tabular-nums">{v(report.avgProtein, "g")}</span></li>
        <li className="rounded-lg bg-zinc-950 px-4 py-3">하루 평균 지방 <span className="tabular-nums">{v(report.avgFat, "g")}</span></li>
        <li className="rounded-lg bg-zinc-950 px-4 py-3">
          체중 변화 <span className="tabular-nums">{report.weightChangeKg === null ? "-" : `${report.weightChangeKg > 0 ? "+" : ""}${report.weightChangeKg} kg`}</span>
        </li>
        <li className="rounded-lg bg-zinc-950 px-4 py-3">운동한 날 <span className="tabular-nums">{report.workoutDays}일</span></li>
        <li className="rounded-lg bg-zinc-950 px-4 py-3">평균 컨디션 {v(report.avgCondition, "점")}</li>
      </ul>
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/report" className="font-mono text-[11px] uppercase tracking-[0.1em] text-action hover:underline">
          REPORT에서 주별로 보기 →
        </Link>
        <button onClick={saveCard} disabled={saving} className="btn-ghost !py-1 disabled:opacity-40">
          {saving ? "만드는 중..." : "카드 이미지 저장"}
        </button>
      </div>
    </section>
  );
}

/** 하루 할당량 링. pct가 100이 되면 원이 완전히 채워진다. center는 가운데 표시 문구. */
function Ring({ pct, center }: { pct: number; center: string }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-28 w-28 shrink-0">
      <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
        <circle cx="55" cy="55" r={r} fill="none" stroke="currentColor" strokeWidth="8" className="text-white/10" />
        <circle
          cx="55"
          cy="55"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
          className="ring-progress text-action"
          style={{
            "--ring-len": c,
            "--ring-off": c * (1 - Math.min(100, Math.max(0, pct)) / 100),
            filter: pct >= 100 ? "drop-shadow(0 0 6px rgba(232,131,58,0.6))" : undefined,
          } as React.CSSProperties}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center font-mono text-sm font-black leading-tight tabular-nums">
        {center}
      </div>
    </div>
  );
}

/** 이번 달 운동 달력. 운동 기록이 있는 날은 주황 점, 오늘은 테두리로 표시한다. 날짜를 누르면 그날 기록을 아래에 보여준다. */
function MonthWorkoutCalendar({
  sets,
  cardio,
  meals,
  today,
}: {
  sets: WorkoutSet[];
  cardio: CardioEntry[];
  meals: MealEntry[];
  today: string;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  if (!today) return null;
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const cells = monthGrid(year, month);
  const { count, days } = monthWorkoutDays(sets, cardio, year, month);
  const names = ["일", "월", "화", "수", "목", "금", "토"];
  const pick = selected ?? today;
  const daySets = sets.filter((s) => s.date === pick);
  const dayMeals = meals.filter((m) => m.date === pick);

  return (
    <div className="space-y-4">
    <section className="space-y-4 border border-white/10 bg-black p-6">
      <div className="flex items-baseline justify-between">
        <p className="label">{month}월 운동</p>
        <p className="font-mono text-sm text-zinc-300">
          <span className="text-2xl font-black text-action tabular-nums">{count}</span>
          <span className="ml-1 text-xs text-zinc-500">일</span>
        </p>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center font-mono text-[10px] uppercase tracking-wider text-zinc-600">
        {names.map((n) => (
          <span key={n}>{n}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((c, i) =>
          c === null ? (
            <span key={`e${i}`} />
          ) : (
            <div key={c.date} className="flex aspect-square items-center justify-center">
              <button
                onClick={() => setSelected(c.date)}
                aria-label={`${c.date} 기록 보기`}
                className={`relative flex h-8 w-8 items-center justify-center rounded-full text-xs tabular-nums transition hover:ring-1 hover:ring-action/60 ${
                  pick === c.date
                    ? "ring-2 ring-action"
                    : ""
                } ${
                  days.has(c.date)
                    ? "bg-action font-bold text-black"
                    : c.date === today
                      ? "border border-action/60 text-action"
                      : "text-zinc-500"
                }`}
              >
                {c.day}
              </button>
            </div>
          ),
        )}
      </div>
    </section>

      <section className="space-y-3 border border-white/10 bg-black p-6">
        <p className="label">{pick} 기록</p>
        {daySets.length === 0 && dayMeals.length === 0 ? (
          <p className="text-sm text-zinc-500">이 날은 운동과 식단 기록이 없습니다.</p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-zinc-500">운동</p>
              {daySets.length === 0 ? (
                <p className="mt-2 text-sm text-zinc-600">없음</p>
              ) : (
                <ul className="mt-2 space-y-1 text-sm">
                  {[...new Set(daySets.map((s) => s.exercise))].map((ex) => {
                    const list = daySets.filter((s) => s.exercise === ex);
                    return (
                      <li key={ex} className="flex justify-between">
                        <span>{ex}</span>
                        <span className="tabular-nums text-zinc-400">{list.length}세트</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-zinc-500">식단</p>
              {dayMeals.length === 0 ? (
                <p className="mt-2 text-sm text-zinc-600">없음</p>
              ) : (
                <ul className="mt-2 space-y-1 text-sm">
                  {dayMeals.map((m) => (
                    <li key={m.id} className="flex justify-between">
                      <span>{m.name}</span>
                      <span className="tabular-nums text-zinc-400">{Math.round(m.kcal)} kcal</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function Metric({ href, label, value, unit, pct }: { href: string; label: string; value: number; unit: string; pct: number }) {
  const shown = useCountUp(value);
  return (
    <Link href={href} className="group bg-black p-6 transition hover:bg-white/[0.03]">
      <p className="label">{label}</p>
      <p className="stat-value">{shown}</p>
      <p className="mt-2 font-mono text-[11px] text-zinc-500">{unit}</p>
      <div className="mt-4 h-px w-full bg-white/10">
        <div className="h-px bg-accent transition-all duration-700" style={{ width: `${pct}%` }} />
      </div>
    </Link>
  );
}
