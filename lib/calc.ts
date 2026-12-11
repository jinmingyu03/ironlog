import type { Goal, Profile, WeightEntry } from "./store";

/** Mifflin-St Jeor 기초대사량(BMR) */
export function bmr(p: Profile, weightKg: number): number {
  const base = 10 * weightKg + 6.25 * p.heightCm - 5 * p.age;
  return p.sex === "male" ? base + 5 : base - 161;
}

/** 목적별 칼로리 보정치 (kcal/day). 기준 TDEE 대비 조정 */
const GOAL_DELTA: Record<Goal, number> = {
  cut: -400,
  maintain: 0,
  lean_bulk: 250,
  strength: 150,
};

/** 활동계수 1.55 (주 3~5회 운동 가정) */
export function targetKcal(p: Profile, weightKg: number): number {
  const tdee = bmr(p, weightKg) * 1.55;
  return Math.round(tdee + GOAL_DELTA[p.goal]);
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

/** 7일 이동평균. 날짜 오름차순 정렬된 배열을 가정 */
export function movingAverage(entries: WeightEntry[], window = 7) {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((e, i) => {
    const slice = sorted.slice(Math.max(0, i - window + 1), i + 1);
    const avg = slice.reduce((s, x) => s + x.weightKg, 0) / slice.length;
    return { date: e.date, weight: e.weightKg, ma: Math.round(avg * 10) / 10 };
  });
}

/** Epley 공식 기반 추정 1RM */
export function e1rm(weightKg: number, reps: number): number {
  if (reps <= 1) return weightKg;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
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
