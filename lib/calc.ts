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
  return Math.round(tdee + delta);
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

export interface PlannedSet {
  exercise: string;
  weightKg: number;
  reps: number;
  note?: string;
}

/** 2.5kg 단위로 반올림 */
export function roundPlate(kg: number): number {
  return Math.round(kg / 2.5) * 2.5;
}

/** StrongLifts 5x5: 종목당 5세트 x 5회, 작업 중량 기준 */
export function sl5x5Plan(workingWeights: Partial<Record<LiftKey, number>>): PlannedSet[] {
  const lifts: LiftKey[] = ["squat", "bench", "deadlift", "ohp"];
  const out: PlannedSet[] = [];
  for (const k of lifts) {
    const w = workingWeights[k];
    if (!w) continue;
    for (let i = 0; i < 5; i++) {
      out.push({ exercise: LIFT_LABEL[k], weightKg: roundPlate(w), reps: 5, note: `${i + 1}/5 세트` });
    }
  }
  return out;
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

/** Wendler 5/3/1: 훈련 맥스(1RM의 90%) 기준 주차별 세트 */
const WENDLER: Record<1 | 2 | 3 | 4, { pct: number; reps: number; note: string }[]> = {
  1: [
    { pct: 0.65, reps: 5, note: "준비 5회" },
    { pct: 0.75, reps: 5, note: "준비 5회" },
    { pct: 0.85, reps: 5, note: "본세트 5회+" },
  ],
  2: [
    { pct: 0.7, reps: 3, note: "준비 3회" },
    { pct: 0.8, reps: 3, note: "준비 3회" },
    { pct: 0.9, reps: 3, note: "본세트 3회+" },
  ],
  3: [
    { pct: 0.75, reps: 5, note: "준비 5회" },
    { pct: 0.85, reps: 3, note: "준비 3회" },
    { pct: 0.95, reps: 1, note: "본세트 1회+" },
  ],
  4: [
    { pct: 0.4, reps: 5, note: "디로드" },
    { pct: 0.5, reps: 5, note: "디로드" },
    { pct: 0.6, reps: 5, note: "디로드" },
  ],
};

export function wendlerPlan(oneRm: Partial<Record<LiftKey, number>>, week: 1 | 2 | 3 | 4): PlannedSet[] {
  const lifts: LiftKey[] = ["squat", "bench", "deadlift", "ohp"];
  const out: PlannedSet[] = [];
  for (const k of lifts) {
    const max = oneRm[k];
    if (!max) continue;
    const tm = max * 0.9;
    for (const s of WENDLER[week]) {
      out.push({
        exercise: LIFT_LABEL[k],
        weightKg: roundPlate(tm * s.pct),
        reps: s.reps,
        note: s.note,
      });
    }
  }
  return out;
}
