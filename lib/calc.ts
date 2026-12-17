import { ageFromBirthYear, type CardioType, type Goal, type LiftKey, type Profile, type WeightEntry, type WorkoutSet } from "./store";

/* ---------- 기초대사 / 목표 칼로리 ---------- */

/** Mifflin-St Jeor 기초대사량(BMR). year: 나이 계산 기준 연도 */
export function bmr(p: Profile, weightKg: number, year: number): number {
  const base = 10 * weightKg + 6.25 * p.heightCm - 5 * ageFromBirthYear(p.birthYear, year);
  return p.sex === "male" ? base + 5 : base - 161;
}

/** 목적별 기본 칼로리 보정치 (kcal/day). 목표 체중이 없을 때 사용 */
const GOAL_DELTA: Record<Goal, number> = {
  cut: -400,
  maintain: 0,
  lean_bulk: 250,
  strength: 150,
};

/** 체지방 1kg 상당 에너지 (근사치). 증가분에도 같은 값을 써서 단순화한 추정치 */
export const KCAL_PER_KG = 7700;

/** 주간 체중 변화율 권장 상한 (체중 대비 %). 초과 시 경고 */
const MAX_WEEKLY_PCT = { loss: 1.0, gain: 0.5 } as const;

export interface PacePlan {
  weeks: number;
  diffKg: number; // 목표 - 현재 (+증량 / -감량)
  weeklyKg: number;
  dailyDeltaKcal: number;
  warning: string | null;
}

/** 목표 체중과 기간으로 주간 변화량과 하루 칼로리 조정치를 계산. 입력이 없으면 null */
export function pacePlan(p: Profile, currentKg: number): PacePlan | null {
  if (!p.targetWeightKg || !p.goalWeeks || p.goalWeeks <= 0 || currentKg <= 0) return null;
  const weeks = p.goalWeeks;
  const diffKg = p.targetWeightKg - currentKg;
  const weeklyKg = diffKg / weeks;
  const dailyDeltaKcal = Math.round((diffKg * KCAL_PER_KG) / (weeks * 7));

  const weeklyPct = (Math.abs(weeklyKg) / currentKg) * 100;
  const isLoss = diffKg < 0;
  let warning: string | null = null;
  if (diffKg === 0) {
    warning = null;
  } else if (isLoss && weeklyPct > MAX_WEEKLY_PCT.loss) {
    warning = `주당 감량률이 체중의 ${weeklyPct.toFixed(2)}%입니다. 권장 상한 ${MAX_WEEKLY_PCT.loss}%를 넘어 근손실 위험이 큽니다. 기간을 늘리세요.`;
  } else if (!isLoss && weeklyPct > MAX_WEEKLY_PCT.gain) {
    warning = `주당 증량률이 체중의 ${weeklyPct.toFixed(2)}%입니다. 권장 상한 ${MAX_WEEKLY_PCT.gain}%를 넘어 지방 증가가 늘 수 있습니다. 기간을 늘리세요.`;
  }
  return { weeks, diffKg, weeklyKg, dailyDeltaKcal, warning };
}

/** 활동계수 1.55 (주 3~5회 운동 가정). 목표 기간이 있으면 그 속도에 맞춘 보정 사용 */
export function targetKcal(p: Profile, weightKg: number, year: number): number {
  const tdee = bmr(p, weightKg, year) * 1.55;
  const pace = pacePlan(p, weightKg);
  const delta = pace ? pace.dailyDeltaKcal : GOAL_DELTA[p.goal];
  return Math.round(tdee + delta) + (p.kcalAdjust ?? 0);
}

/* ---------- 월간 운동 달력 ---------- */

export interface MonthCell {
  date: string; // YYYY-MM-DD, 이번 달에 속한 날만
  day: number;
  weekday: number; // 0=일 ~ 6=토
}

/** 해당 연·월의 날짜 목록. month는 1~12. 달력 앞쪽 빈칸은 null로 채운다(일요일 시작). */
export function monthGrid(year: number, month: number): (MonthCell | null)[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = first.getUTCDay();
  const cells: (MonthCell | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= lastDay; d++) {
    const date = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const weekday = new Date(Date.UTC(year, month - 1, d)).getUTCDay();
    cells.push({ date, day: d, weekday });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** 운동한 날: 웨이트 세트 또는 유산소 기록이 있는 날짜 집합. [from, to] 범위로 거를 수 있다(양 끝 포함). */
export function workoutDaySet(
  sets: { date: string }[],
  cardio: { date: string }[],
  from?: string,
  to?: string,
): Set<string> {
  const ok = (d: string) => (from === undefined || d >= from) && (to === undefined || d <= to);
  const days = new Set<string>();
  for (const s of sets) if (ok(s.date)) days.add(s.date);
  for (const c of cardio) if (ok(c.date)) days.add(c.date);
  return days;
}

/** 이번 달에 운동한 날짜 수와 집합 */
export function monthWorkoutDays(
  sets: { date: string }[],
  cardio: { date: string }[],
  year: number,
  month: number,
): { count: number; days: Set<string> } {
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  const days = workoutDaySet(sets, cardio);
  const inMonth = new Set([...days].filter((d) => d.startsWith(prefix)));
  return { count: inMonth.size, days: inMonth };
}

/* ---------- 하루 리뷰 (어제 기록 요약) ---------- */

/** "YYYY-MM-DD"에서 days일 뒤(음수면 앞) 날짜를 구한다. 시간대 영향을 피하려고 UTC로 계산한다. */
export function shiftDate(dateStr: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return dateStr;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days));
  return d.toISOString().slice(0, 10);
}

export interface DayTotals {
  kcal: number;
  carbs: number;
  protein: number;
  fat: number;
}

export interface DayReviewItem {
  key: "kcal" | "carbs" | "protein" | "fat";
  label: string;
  unit: string;
  eaten: number;
  goal: number;
  status: GoalStatus | null;
}

/**
 * 하루 기록과 그날 목표를 비교한다. 목표는 그 날짜 기준으로 계산하므로 치팅 요일도 반영된다.
 * 탄수화물 목표에는 그날 유산소 페이백을 더한다. 새로운 추정은 하지 않는다.
 */
export function dayReviewItems(
  p: Profile,
  weightKg: number,
  date: string,
  totals: DayTotals,
  paybackG: number,
): DayReviewItem[] {
  const year = Number(date.slice(0, 4));
  const kcalGoal = dailyKcalTarget(p, weightKg, year, date);
  const macros = macroTargets(p, weightKg, kcalGoal);
  const rows: Omit<DayReviewItem, "status">[] = [
    { key: "kcal", label: "칼로리", unit: "kcal", eaten: totals.kcal, goal: kcalGoal },
    { key: "carbs", label: "탄수화물", unit: "g", eaten: totals.carbs, goal: macros.carbs + paybackG },
    { key: "protein", label: "단백질", unit: "g", eaten: totals.protein, goal: macros.protein },
    { key: "fat", label: "지방", unit: "g", eaten: totals.fat, goal: macros.fat },
  ];
  return rows.map((r) => ({ ...r, status: goalStatus(r.eaten, r.goal) }));
}

/* ---------- 주간 리포트 (지난 7일 요약) ---------- */

export interface WeekReport {
  /** 시작일(월요일)과 끝일(일요일). 입력 날짜 기준으로 지난 7일을 쓴다 */
  from: string;
  to: string;
  /** 식단 기록이 있는 날 수 */
  mealDays: number;
  /** 식단 기록일 기준 하루 평균 (기록이 없으면 null) */
  avgKcal: number | null;
  avgCarbs: number | null;
  avgProtein: number | null;
  avgFat: number | null;
  /** 주간 체중 변화 (kg). 양쪽 주에 기록이 부족하면 null */
  weightChangeKg: number | null;
  /** 운동한 날 수. 웨이트 세트나 유산소 기록이 하나라도 있는 날 */
  workoutDays: number;
  /** 체크인 기록 평균 컨디션 점수 (없으면 null) */
  avgCondition: number | null;
}

/** 기준일 직전 7일(from ~ to, 양 끝 포함). 기준일 자체는 포함하지 않는다. */
export function weekRange(endDate: string): { from: string; to: string } {
  return { from: shiftDate(endDate, -7), to: shiftDate(endDate, -1) };
}

/**
 * 지난 7일 요약. 식단 평균은 기록이 있는 날만 나눈다.
 * 체중 변화는 직전 7일과 그 전 7일 평균 차이(주간 피드백과 같은 기준)를 쓴다.
 */
export function buildWeekReport(
  input: {
    meals: { date: string; kcal: number; carbsG: number; proteinG: number; fatG: number }[];
    weights: { date: string; weightKg: number }[];
    sets: { date: string; weightKg: number; reps: number }[];
    cardio: { date: string; minutes: number }[];
    sleep: { date: string; hours: number; fatigue: number; soreness: number }[];
  },
  endDate: string,
): WeekReport {
  const { from, to } = weekRange(endDate);
  const inRange = (d: string, a: string, b: string) => d >= a && d <= b;

  const meals = input.meals.filter((m) => inRange(m.date, from, to));
  const days = new Set(meals.map((m) => m.date)).size;
  const sum = (k: "kcal" | "carbsG" | "proteinG" | "fatG") => meals.reduce((s, m) => s + m[k], 0);
  const avg = (v: number) => (days > 0 ? Math.round(v / days) : null);

  const sets = input.sets.filter((s) => inRange(s.date, from, to));
  const cardio = input.cardio.filter((c) => inRange(c.date, from, to));
  const sleep = input.sleep.filter((s) => inRange(s.date, from, to));
  const condScores = sleep.map((s) => conditionScore(s.hours, s.fatigue, s.soreness));
  const avgCondition = condScores.length
    ? Math.round(condScores.reduce((a, b) => a + b, 0) / condScores.length)
    : null;

  // 체중 변화: 이번 주 평균 - 지난 주 평균 (주간 피드백과 같은 구간 기준)
  const prevFrom = shiftDate(from, -7);
  const prevTo = shiftDate(to, -7);
  const wAvg = (a: string, b: string) => {
    const xs = input.weights.filter((w) => inRange(w.date, a, b));
    return xs.length >= FEEDBACK_MIN_DAYS ? xs.reduce((s, w) => s + w.weightKg, 0) / xs.length : null;
  };
  const thisW = wAvg(from, to);
  const prevW = wAvg(prevFrom, prevTo);
  const weightChangeKg = thisW !== null && prevW !== null ? Math.round((thisW - prevW) * 100) / 100 : null;

  return {
    from,
    to,
    mealDays: days,
    avgKcal: avg(sum("kcal")),
    avgCarbs: avg(sum("carbsG")),
    avgProtein: avg(sum("proteinG")),
    avgFat: avg(sum("fatG")),
    weightChangeKg,
    workoutDays: workoutDaySet(input.sets, input.cardio, from, to).size,
    avgCondition,
  };
}

/* ---------- 주간 피드백 ---------- */

/** 주간 피드백 최소 데이터: 최근 7일과 그 전 7일 각각 체중 기록이 있어야 한다 */
export const FEEDBACK_MIN_DAYS = 2;
/** 한 번에 조정하는 최대 폭 (kcal) */
export const FEEDBACK_MAX_STEP = 200;
/** 조정 단위 (kcal) */
export const FEEDBACK_STEP = 100;

export interface WeeklyFeedback {
  /** 지난 7일 평균 체중 */
  avgKg: number;
  /** 직전 7일 평균 체중 */
  prevAvgKg: number;
  /** 실제 주간 변화 (kg, 양수=증가) */
  actualWeeklyKg: number;
  /** 목표 속도 대비 주간 변화 (kg). 목표 기간이 없으면 목적 방향만 본다 */
  expectedWeeklyKg: number | null;
  /** 추천 칼로리 조정 (kcal, 0이면 유지). 적용 버튼을 눌러야 반영 */
  suggestKcal: number;
  message: string;
}

/**
 * 주간 체중 피드백.
 * 체중은 주간 평균으로 비교한다. 데이터가 부족하면 null.
 * 실제 변화가 목표 속도보다 느리면 섭취를 늘리고, 빠르면 줄인다. 조정은 100kcal 단위, 최대 ±200kcal.
 */
export function weeklyFeedback(
  p: Profile,
  weights: { date: string; weightKg: number }[],
  today: string,
): WeeklyFeedback | null {
  const dayNum = (s: string) => Date.parse(s) / 86400000;
  const t = dayNum(today);
  if (!Number.isFinite(t)) return null;
  const inRange = (from: number, to: number) =>
    weights.filter((w) => {
      const d = dayNum(w.date);
      return d > from && d <= to;
    });
  const recent = inRange(t - 7, t);
  const prev = inRange(t - 14, t - 7);
  if (recent.length < FEEDBACK_MIN_DAYS || prev.length < FEEDBACK_MIN_DAYS) return null;

  const avg = (xs: { weightKg: number }[]) => xs.reduce((s, x) => s + x.weightKg, 0) / xs.length;
  const avgKg = Math.round(avg(recent) * 100) / 100;
  const prevAvgKg = Math.round(avg(prev) * 100) / 100;
  const actualWeeklyKg = Math.round((avgKg - prevAvgKg) * 100) / 100;

  // 목표 속도: 목표 체중과 기간이 있으면 그 속도, 없으면 목적 방향(감량/유지/증량)
  const pace = p.targetWeightKg !== undefined && p.goalWeeks ? pacePlan(p, avgKg) : null;
  const expectedWeeklyKg = pace ? Math.round(pace.weeklyKg * 100) / 100 : null;

  let suggestKcal = 0;
  let message: string;
  if (expectedWeeklyKg !== null) {
    const gap = actualWeeklyKg - expectedWeeklyKg; // 양수면 목표보다 많이 늘었거나 덜 빠진 것
    // 1kg ≈ 7700kcal. 주간 차이를 하루 칼로리로 환산해 반대로 보정한다
    const dailyGap = (gap * 7700) / 7;
    const raw = -dailyGap;
    suggestKcal = Math.round(clamp(raw, -FEEDBACK_MAX_STEP, FEEDBACK_MAX_STEP) / FEEDBACK_STEP) * FEEDBACK_STEP;
    message =
      Math.abs(gap) < 0.2
        ? "목표 속도와 비슷합니다. 칼로리를 유지하세요."
        : `목표 속도 ${expectedWeeklyKg > 0 ? "+" : ""}${expectedWeeklyKg}kg/주 대비 실제 ${actualWeeklyKg > 0 ? "+" : ""}${actualWeeklyKg}kg/주.`;
  } else {
    const wantDir = p.goal === "cut" ? -1 : p.goal === "maintain" ? 0 : 1;
    const dirOk = wantDir === 0 ? Math.abs(actualWeeklyKg) < 0.3 : Math.sign(actualWeeklyKg) === wantDir;
    // 목적과 반대로 가면 목적 방향의 반대로 보정한다. 감량(-1)인데 찌면 칼로리를 줄이고(음수), 증량(+1)인데 빠지면 늘린다(양수).
    suggestKcal = dirOk ? 0 : Math.round(clamp(wantDir * FEEDBACK_STEP * 2, -FEEDBACK_MAX_STEP, FEEDBACK_MAX_STEP) / FEEDBACK_STEP) * FEEDBACK_STEP;
    message = dirOk ? "목적 방향으로 잘 가고 있습니다." : `목적과 반대로 ${actualWeeklyKg > 0 ? "+" : ""}${actualWeeklyKg}kg/주 변화 중입니다.`;
  }

  if (suggestKcal !== 0) {
    message += ` 하루 ${suggestKcal > 0 ? "+" : ""}${suggestKcal}kcal 조정을 추천합니다.`;
  }
  return { avgKg, prevAvgKg, actualWeeklyKg, expectedWeeklyKg, suggestKcal, message };
}

/* ---------- 목표 도달 예상일 ---------- */

export interface GoalEta {
  /** 예상 도달일 (YYYY-MM-DD) */
  date: string;
  /** 오늘부터 도달까지 남은 주 수 (소수) */
  weeksLeft: number;
  /** 최근 주간 평균 변화 (kg/주) */
  weeklyKg: number;
}

/**
 * 최근 주간 변화 속도가 목표 방향일 때만 예상일을 계산한다.
 * 현재 체중은 지난 7일 평균, 속도는 주간 피드백과 같은 기준(지난 7일 vs 직전 7일)을 쓴다.
 * 방향이 반대이거나 거의 변화가 없으면 null.
 */
export function goalEta(p: Profile, weights: { date: string; weightKg: number }[], today: string): GoalEta | null {
  if (!p.targetWeightKg) return null;
  const fb = weeklyFeedback(p, weights, today);
  if (!fb) return null;
  const diff = p.targetWeightKg - fb.avgKg;
  if (Math.abs(diff) < 0.1) return { date: today, weeksLeft: 0, weeklyKg: fb.actualWeeklyKg };
  const rate = fb.actualWeeklyKg;
  if (Math.abs(rate) < 0.05 || Math.sign(rate) !== Math.sign(diff)) return null;
  const weeksLeft = diff / rate;
  return { date: shiftDate(today, Math.round(weeksLeft * 7)), weeksLeft, weeklyKg: rate };
}

export const WEEKDAY_LABEL = ["일", "월", "화", "수", "목", "금", "토"];

/** "YYYY-MM-DD" 문자열의 요일(0=일 ~ 6=토). 잘못된 값이면 -1 */
export function weekdayOf(dateStr: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return -1;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getDay();
}

export function isCheatDay(p: Profile, dateStr: string): boolean {
  if (p.cheatWeekday === undefined || p.cheatWeekday === null) return false;
  return weekdayOf(dateStr) === p.cheatWeekday;
}

/** 치팅 데이 칼로리 = 유지 칼로리(TDEE). 목적과 무관 */
export function cheatKcalTarget(p: Profile, weightKg: number, year: number): number {
  return Math.round(bmr(p, weightKg, year) * 1.55);
}

/**
 * 해당 날짜의 칼로리 목표.
 * 치팅 요일은 목적에 관계없이 유지 칼로리(TDEE)로 잡는다.
 * 단백질 목표는 치팅 요일에도 그대로 둔다.
 */
export function dailyKcalTarget(p: Profile, weightKg: number, year: number, dateStr: string): number {
  if (isCheatDay(p, dateStr)) return cheatKcalTarget(p, weightKg, year);
  return targetKcal(p, weightKg, year);
}

/** 목적별 단백질 권장량 (g/kg) */
const PROTEIN_PER_KG: Record<Goal, number> = {
  cut: 2.2,
  maintain: 1.8,
  lean_bulk: 2.0,
  strength: 2.0,
};

export function targetProtein(p: Profile, weightKg: number): number {
  return Math.round(weightKg * PROTEIN_PER_KG[p.goal]);
}

/** 목적별 지방 비율 (칼로리 대비). 제작자 설정값이며 엄밀한 근거 수치는 아님 */
const FAT_PCT: Record<Goal, number> = {
  cut: 0.25,
  maintain: 0.25,
  lean_bulk: 0.25,
  strength: 0.22,
};

/**
 * 탄수화물/지방 목표 (g).
 * 단백질은 체중당 g 고정, 지방은 목적별 칼로리 비율, 탄수화물은 남은 칼로리로 계산.
 */
export function macroTargets(p: Profile, weightKg: number, kcal: number): { protein: number; fat: number; carbs: number } {
  const protein = targetProtein(p, weightKg);
  const fat = Math.round((kcal * FAT_PCT[p.goal]) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { protein, fat, carbs };
}

export const GOAL_LABEL: Record<Goal, string> = {
  cut: "커팅 (체지방 감량)",
  maintain: "유지 (바디 리컴프)",
  lean_bulk: "린벌크 (근육 증가)",
  strength: "스트렝스 (최대 중량 증가)",
};

export const REST_DEFAULT: Record<Goal, number> = {
  cut: 90,
  maintain: 90,
  lean_bulk: 120,
  strength: 180,
};

/* ---------- 체중 추세 ---------- */

/** 7일 이동평균. 날짜 오름차순으로 정렬해 계산 */
export function movingAverage(entries: WeightEntry[], window = 7) {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((e, i) => {
    const slice = sorted.slice(Math.max(0, i - window + 1), i + 1);
    const avg = slice.reduce((s, x) => s + x.weightKg, 0) / slice.length;
    return { date: e.date, weight: e.weightKg, ma: Math.round(avg * 10) / 10 };
  });
}

/* ---------- 1RM / 컨디션 ---------- */

/** Epley 공식 기반 추정 1RM */
export function e1rm(weightKg: number, reps: number): number {
  if (reps <= 1) return weightKg;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

/**
 * 컨디션 점수 (0~100)
 * - 수면 50점: 8시간 이상이면 만점
 * - 피로도 25점, 근육통 25점: 낮을수록 높은 점수
 */
export function conditionScore(hours: number, fatigue: number, soreness: number): number {
  const sleepPart = Math.min(hours / 8, 1) * 50;
  const fatiguePart = ((5 - clamp(fatigue, 1, 5)) / 4) * 25;
  const sorePart = ((5 - clamp(soreness, 1, 5)) / 4) * 25;
  return Math.round(sleepPart + fatiguePart + sorePart);
}

export type Light = {
  color: "green" | "yellow" | "red";
  emoji: string;
  label: string;
  /** 목표 중량 조정 비율 (음수면 감량) */
  adjustPct: number;
  restExtraSec: number;
};

export function trafficLight(score: number): Light {
  if (score >= 70)
    return { color: "green", emoji: "🟢", label: "컨디션 좋음", adjustPct: 0, restExtraSec: 0 };
  if (score >= 50)
    return { color: "yellow", emoji: "🟡", label: "보통 · 중량 조금 낮추기", adjustPct: -5, restExtraSec: 30 };
  return { color: "red", emoji: "🔴", label: "회복 필요 · 디로드 권장", adjustPct: -10, restExtraSec: 60 };
}

/** 목표 대비 상태. 목표의 ±10% 안이면 달성, 넘으면 초과, 아래면 부족. 목표가 없으면 null. */
export type GoalStatus = "달성" | "초과" | "부족";
export const GOAL_TOLERANCE = 0.1;

export function goalStatus(eaten: number, goal: number | null | undefined): GoalStatus | null {
  if (goal === null || goal === undefined || goal <= 0) return null;
  const ratio = eaten / goal;
  if (ratio > 1 + GOAL_TOLERANCE) return "초과";
  if (ratio < 1 - GOAL_TOLERANCE) return "부족";
  return "달성";
}

export function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

/* ---------- 유산소 ---------- */

export const CARDIO_LABEL: Record<CardioType, string> = {
  run: "러닝",
  stairs: "천국의 계단",
  incline: "인클라인 워킹",
  cycle: "실내 사이클",
};

/** METs 값 (Compendium 근사치) */
export const CARDIO_MET: Record<CardioType, number> = {
  run: 9.8,
  stairs: 9.0,
  incline: 6.0,
  cycle: 7.5,
};

/** kcal = METs × 체중(kg) × 시간(h) */
export function cardioKcal(type: CardioType, minutes: number, weightKg: number): number {
  return Math.round(CARDIO_MET[type] * weightKg * (minutes / 60));
}

/** 유산소 소모 칼로리의 50%를 탄수화물 예산으로 페이백 (1g = 4kcal) */
export function carbPaybackG(kcal: number): number {
  return Math.round((kcal * 0.5) / 4);
}

/* ---------- 프로그램 생성 ---------- */

export const LIFT_LABEL: Record<LiftKey, string> = {
  squat: "스쿼트",
  bench: "벤치프레스",
  deadlift: "데드리프트",
  ohp: "오버헤드 프레스",
};

/** 2.5kg 단위로 반올림 */
export function roundPlate(kg: number): number {
  return Math.round(kg / 2.5) * 2.5;
}

/** 5x5 종목별 증량 폭 (kg) */
const SL_INCREMENT: Record<LiftKey, number> = { squat: 5, bench: 2.5, deadlift: 5, ohp: 2.5 };

export interface ProgressionSuggestion {
  next: number;
  reason: string;
}

/**
 * StrongLifts 5x5 다음 작업 중량 제안.
 * - 최근 세션이 5세트 모두 5회 이상 성공 → 증량
 * - 실패 → 같은 무게 유지, 3회 연속 실패 → 10% 감량
 * 현재 작업 중량과 같은 무게의 기록만 본다. 기록이 없으면 null.
 */
export function sl5x5Suggest(
  lift: LiftKey,
  currentKg: number,
  sets: Pick<WorkoutSet, "date" | "exercise" | "weightKg" | "reps">[],
): ProgressionSuggestion | null {
  const target = roundPlate(currentKg);
  const name = LIFT_LABEL[lift];
  const byDate = new Map<string, { weightKg: number; reps: number }[]>();
  for (const s of sets) {
    if (s.exercise !== name || roundPlate(s.weightKg) !== target) continue;
    const arr = byDate.get(s.date) ?? [];
    arr.push(s);
    byDate.set(s.date, arr);
  }
  const sessions = [...byDate.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([, v]) => v);
  if (sessions.length === 0) return null;

  const passed = (s: { reps: number }[]) => s.length >= 5 && s.every((x) => x.reps >= 5);

  if (passed(sessions[0])) {
    const inc = SL_INCREMENT[lift];
    return { next: roundPlate(target + inc), reason: `최근 5×5 성공 → +${inc}kg` };
  }
  let fails = 0;
  for (const s of sessions) {
    if (passed(s)) break;
    fails++;
  }
  if (fails >= 3) return { next: roundPlate(target * 0.9), reason: "3회 연속 실패 → 10% 감량" };
  return { next: target, reason: `최근 ${fails}회 실패 → 같은 무게 유지` };
}

/**
 * 1RM의 몇 %를 5x5 작업 중량으로 쓸지. 80%는 흔히 쓰는 시작점이며
 * 공식 출처가 있는 값은 아니다. 사용자가 직접 입력한 작업 중량이 우선이다.
 */
export const WORKING_PCT = 0.8;

/** 1RM으로 5x5 작업 중량을 계산한다 (2.5kg 단위) */
export function workingFromOneRm(oneRmKg: number): number {
  return roundPlate(oneRmKg * WORKING_PCT);
}
