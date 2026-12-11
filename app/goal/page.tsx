"use client";

import { useEffect, useState } from "react";
import { BIRTH_YEAR_MIN, ageFromBirthYear, todayStr, useAppData, useCurrentYear, useToday, type Goal, type Sex } from "@/lib/store";
import { GOAL_LABEL, WEEKDAY_LABEL, bmr, cheatKcalTarget, pacePlan, targetKcal, targetProtein, weeklyFeedback } from "@/lib/calc";
import type { Profile } from "@/lib/store";

const GOALS: Goal[] = ["cut", "maintain", "lean_bulk", "strength"];

export default function GoalPage() {
  const { data, loaded, update } = useAppData();
  const currentYear = useCurrentYear();
  const [today] = useToday();
  const [sex, setSex] = useState<Sex>("male");
  const [birthYear, setBirthYear] = useState(1995);
  const [heightCm, setHeightCm] = useState(175);
  const [goal, setGoal] = useState<Goal>("lean_bulk");
  const [weightKg, setWeightKg] = useState(70);
  const [targetWeightKg, setTargetWeightKg] = useState<string>("");
  const [goalWeeks, setGoalWeeks] = useState<string>("");
  const [cheatWeekday, setCheatWeekday] = useState<string>(""); // "" = 치팅 안 함
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!loaded) return;
    if (data.profile) {
      setSex(data.profile.sex);
      setBirthYear(data.profile.birthYear);
      setHeightCm(data.profile.heightCm);
      setGoal(data.profile.goal);
      setTargetWeightKg(data.profile.targetWeightKg?.toString() ?? "");
      setGoalWeeks(data.profile.goalWeeks?.toString() ?? "");
      setCheatWeekday(data.profile.cheatWeekday?.toString() ?? "");
    }
    const latest = [...data.weights].sort((a, b) => b.date.localeCompare(a.date))[0];
    if (latest) setWeightKg(latest.weightKg);
  }, [loaded, data.profile, data.weights]);

  const ready = currentYear !== null;
  const birthYearValid =
    ready && Number.isInteger(birthYear) && birthYear >= BIRTH_YEAR_MIN && birthYear <= currentYear;
  const age = ready ? ageFromBirthYear(birthYear, currentYear) : 0;
  const tw = Number(targetWeightKg);
  const gw = Number(goalWeeks);
  const paceInputFilled = targetWeightKg.trim() !== "" || goalWeeks.trim() !== "";
  const paceValid =
    !paceInputFilled ||
    (targetWeightKg.trim() !== "" && goalWeeks.trim() !== "" && tw > 0 && Number.isFinite(tw) && Number.isInteger(gw) && gw > 0 && gw <= 104);
  const pacePreviewProfile: Profile = {
    sex,
    birthYear,
    heightCm,
    goal,
    targetWeightKg: paceValid && paceInputFilled ? tw : undefined,
    goalWeeks: paceValid && paceInputFilled ? gw : undefined,
    cheatWeekday: cheatWeekday === "" ? undefined : Number(cheatWeekday),
  };
  const pace = pacePlan(pacePreviewProfile, weightKg);

  const preview: Profile = { ...pacePreviewProfile, kcalAdjust: data.profile?.kcalAdjust };
  const bmrVal = ready ? Math.round(bmr(preview, weightKg, currentYear)) : null;
  const kcal = ready ? targetKcal(preview, weightKg, currentYear) : null;

  // 주간 피드백: 홈과 같은 기준. 적용 후 7일은 추천을 숨긴다
  const feedbackRaw = data.profile ? weeklyFeedback(data.profile, data.weights, today) : null;
  const appliedRecently =
    !!data.profile?.feedbackAppliedOn &&
    Date.parse(today) - Date.parse(data.profile.feedbackAppliedOn) < 7 * 86400000;
  const feedback = appliedRecently ? null : feedbackRaw;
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
  const cheatKcal = ready && cheatWeekday !== "" ? cheatKcalTarget(preview, weightKg, currentYear) : null;
  const protein = targetProtein(preview, weightKg);

  const save = () => {
    if (!birthYearValid || !paceValid) return;
    // 기존 주간 보정치(kcalAdjust)는 목표 저장 때 유지한다
    const profile: Profile = {
      sex,
      birthYear,
      heightCm,
      goal,
      kcalAdjust: data.profile?.kcalAdjust,
      feedbackAppliedOn: data.profile?.feedbackAppliedOn,
    };
    if (paceInputFilled) {
      profile.targetWeightKg = tw;
      profile.goalWeeks = gw;
    }
    if (cheatWeekday !== "") profile.cheatWeekday = Number(cheatWeekday);
    update((prev) => {
      // 체중 기록이 없으면 입력한 현재 체중을 오늘 날짜로 저장해 칼로리 목표가 비지 않게 한다
      const hasWeight = prev.weights.length > 0;
      const weights = hasWeight || !(weightKg > 0)
        ? prev.weights
        : [{ id: `goal-${Date.now().toString(36)}`, date: todayStr(), weightKg }];
      return { ...prev, profile, weights };
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div className="space-y-12">
      <section>
        <p className="eyebrow">Profile</p>
        <h1 className="page-title">Goal</h1>
        <p className="page-sub">신체 정보와 목적을 입력하면 하루 칼로리와 단백질 목표를 계산합니다.</p>
      </section>

      <section className="card grid gap-4 md:grid-cols-2">
        <div>
          <span className="label">성별</span>
          <div className="flex gap-2">
            {(["male", "female"] as Sex[]).map((s) => (
              <button key={s} onClick={() => setSex(s)} className={`btn-ghost flex-1 ${sex === s ? "!border-[#e8833a] !text-[#e8833a]" : ""}`}>
                {s === "male" ? "남성" : "여성"}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="birthYear">출생년도</label>
          <input
            id="birthYear"
            type="number"
            min={BIRTH_YEAR_MIN}
            max={currentYear ?? undefined}
            className="input"
            value={birthYear}
            onChange={(e) => setBirthYear(Number(e.target.value))}
          />
          <p className={`mt-1 text-xs ${birthYearValid ? "text-zinc-500" : "text-red-400"}`}>
            {birthYearValid
              ? `출생년도 기준 ${age}세로 계산됩니다. 해가 바뀌면 자동으로 갱신됩니다.`
              : `${BIRTH_YEAR_MIN}~${currentYear} 사이의 출생년도를 입력하세요.`}
          </p>
        </div>
        <div>
          <label className="label" htmlFor="height">키 (cm)</label>
          <input id="height" type="number" className="input" value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value))} />
        </div>
        <div>
          <label className="label" htmlFor="weight">현재 체중 (kg)</label>
          <input id="weight" type="number" step="0.1" className="input" value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} />
        </div>
        <div className="md:col-span-2 grid gap-4 border-t border-white/10 pt-4 md:grid-cols-2">
          <div>
            <label className="label" htmlFor="targetWeight">목표 체중 (kg) · 선택</label>
            <input
              id="targetWeight"
              type="number"
              step="0.1"
              placeholder="예: 75"
              className="input"
              value={targetWeightKg}
              onChange={(e) => setTargetWeightKg(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="goalWeeks">목표 기간 (주) · 선택</label>
            <input
              id="goalWeeks"
              type="number"
              placeholder="예: 12"
              className="input"
              value={goalWeeks}
              onChange={(e) => setGoalWeeks(e.target.value)}
            />
          </div>
          <div className="md:col-span-2 text-xs">
            {!paceInputFilled && (
              <p className="text-zinc-500">목표 체중과 기간을 넣으면 주간 증감 속도에 맞춰 칼로리를 계산합니다. 비워두면 목적별 기본값을 씁니다.</p>
            )}
            {paceInputFilled && !paceValid && (
              <p className="text-red-400">목표 체중과 기간(1~104주)을 모두 올바르게 입력하세요.</p>
            )}
            {paceInputFilled && paceValid && pace && (
              <div className="space-y-1">
                <p className="text-zinc-300">
                  현재 {weightKg}kg → 목표 {tw}kg ({pace.diffKg >= 0 ? "+" : ""}{pace.diffKg.toFixed(1)}kg, {gw}주)
                </p>
                <p className="text-zinc-300">
                  주당 {pace.weeklyKg >= 0 ? "+" : ""}{pace.weeklyKg.toFixed(2)}kg · 하루 칼로리 {pace.dailyDeltaKcal >= 0 ? "+" : ""}{pace.dailyDeltaKcal} kcal 보정
                </p>
                {pace.warning && <p className="text-amber-400">{pace.warning}</p>}
                <p className="text-zinc-500">체중 1kg ≈ 7,700kcal로 가정한 추정치입니다. 실제 체중 변화는 기록을 보고 조정하세요.</p>
              </div>
            )}
          </div>
        </div>

        <div className="md:col-span-2">
          <span className="label">치팅 데이 (주 1회, 선택)</span>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {[{ v: "", label: "안 함" }, ...WEEKDAY_LABEL.map((l, i) => ({ v: String(i), label: l }))].map((o) => (
              <button
                key={o.v || "none"}
                onClick={() => setCheatWeekday(o.v)}
                className={`rounded-lg border px-2 py-2 text-sm ${cheatWeekday === o.v ? "border-[#e8833a] bg-[#e8833a]/10 text-[#e8833a]" : "border-zinc-700 text-zinc-300 hover:bg-zinc-800"}`}
              >
                {o.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-zinc-500">
            {cheatWeekday === ""
              ? "치팅 데이를 쓰지 않습니다. 매일 목적에 맞춘 칼로리를 적용합니다."
              : `${WEEKDAY_LABEL[Number(cheatWeekday)]}요일은 목적과 관계없이 유지 칼로리(TDEE)로 계산하고, 단백질 목표는 그대로 둡니다.`}
          </p>
        </div>

        <div className="md:col-span-2">
          <span className="label">목적</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {GOALS.map((g) => (
              <button
                key={g}
                onClick={() => setGoal(g)}
                className={`rounded-lg border px-4 py-3 text-left text-sm ${goal === g ? "border-[#e8833a] bg-[#e8833a]/10 text-[#e8833a]" : "border-zinc-700 text-zinc-300 hover:bg-zinc-800"}`}
              >
                {GOAL_LABEL[g]}
              </button>
            ))}
          </div>
        </div>
      </section>

      {feedback && (
        <section className="card space-y-3">
          <h2 className="font-semibold">주간 피드백</h2>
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

      <section className="card">
        <h2 className="mb-4 font-semibold">계산 결과</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Result label="기초대사량 (BMR)" value={bmrVal === null ? "-" : `${bmrVal} kcal`} />
          <Result label="하루 섭취 목표 (평소)" value={kcal === null ? "-" : `${kcal} kcal`} />
          <Result
            label={cheatKcal === null ? "치팅 데이 목표 (안 함)" : `치팅 데이 목표 (${WEEKDAY_LABEL[Number(cheatWeekday)]}요일)`}
            value={cheatKcal === null ? "-" : `${cheatKcal} kcal`}
          />
          <Result label="하루 단백질 목표" value={`${protein} g`} />
        </div>
        <p className="mt-4 text-xs text-zinc-500">
          Mifflin-St Jeor 공식 기준이며 활동계수 1.55(주 3~5회 운동)를 적용했습니다. 목표 체중과 기간을 넣으면 그 속도에 맞춘 보정을, 비우면 목적별 기본 보정(커팅 -400, 린벌크 +250, 스트렝스 +150 kcal)을 씁니다.
        </p>
        <div className="mt-6 flex items-center gap-3">
          <button onClick={save} disabled={!birthYearValid || !paceValid} className="btn-primary disabled:opacity-40">저장</button>
          {saved && <span className="text-sm text-emerald-400">저장되었습니다</span>}
        </div>
      </section>
    </div>
  );
}

function Result({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-zinc-950 p-4">
      <p className="text-xs text-zinc-400">{label}</p>
      <p className="mt-1 text-xl font-bold tabular-nums">{value}</p>
    </div>
  );
}
