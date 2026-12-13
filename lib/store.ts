"use client";

import { useEffect, useState, useCallback, useRef } from "react";

export type Goal = "cut" | "maintain" | "lean_bulk" | "strength";
export type Sex = "male" | "female";
export type CardioType = "run" | "stairs" | "incline" | "cycle";
export type LiftKey = "squat" | "bench" | "deadlift" | "ohp";

export interface Profile {
  sex: Sex;
  birthYear: number;
  heightCm: number;
  goal: Goal;
  /** 목표 체중(kg). 없으면 목적별 기본 칼로리 보정 사용 */
  targetWeightKg?: number;
  /** 목표 달성 기간(주). targetWeightKg과 함께 있을 때만 사용 */
  goalWeeks?: number;
  /** 치팅 요일 (0=일 ~ 6=토). 없으면 치팅 데이 없음 */
  cheatWeekday?: number;
  /** 주간 피드백에서 사용자가 적용한 칼로리 보정치 (kcal). 없으면 0 */
  kcalAdjust?: number;
  /** 마지막으로 주간 피드백을 적용한 날짜 (YYYY-MM-DD). 적용 후 7일 동안 추천을 숨긴다 */
  feedbackAppliedOn?: string;
}

export const BIRTH_YEAR_MIN = 1930;

/** 출생년도로부터 나이 계산. year는 호출 측에서 넘긴다(렌더 중 Date 호출 방지). */
export function ageFromBirthYear(birthYear: number, year: number): number {
  return year - birthYear;
}

export interface WeightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
}

export interface MealEntry {
  id: string;
  date: string;
  name: string;
  kcal: number;
  carbsG: number;
  proteinG: number;
  fatG: number;
  /** 식사 번호(1부터). 같은 번호끼리 한 끼로 묶인다. 없으면 그날 기록 순서로 본다. */
  slot?: number;
}

/** 자주 먹는 식단 묶음. 저장 시점의 음식 목록을 복사해 둔다(날짜 없음). */
export interface MealSet {
  id: string;
  name: string;
  items: Omit<MealEntry, "id" | "date">[];
}

export interface WorkoutSet {
  id: string;
  date: string;
  exercise: string;
  weightKg: number;
  reps: number;
  restSec: number;
}

export interface SleepEntry {
  id: string;
  date: string;
  hours: number;
  fatigue: number; // 1(매우 낮음) ~ 5(매우 높음)
  soreness: number; // 1(없음) ~ 5(심함)
}

export interface CardioEntry {
  id: string;
  date: string;
  type: CardioType;
  minutes: number;
  kcal: number;
}

export interface AppData {
  profile: Profile | null;
  weights: WeightEntry[];
  meals: MealEntry[];
  mealSets: MealSet[];
  sets: WorkoutSet[];
  sleep: SleepEntry[];
  cardio: CardioEntry[];
  workingWeights: Partial<Record<LiftKey, number>>; // 5x5 시작 작업 중량(kg) - 실제로 드는 무게
  failReps: Partial<Record<LiftKey, number>>; // 5x5 실패 세트의 실제 횟수 (0~4)
  /** 하루 첫 진입 체크인 팝업 사용 여부. 없으면 사용(true) */
  checkinEnabled?: boolean;
  supplements: string[]; // 등록한 영양제 이름
  supplementLog: Record<string, string[]>; // 날짜(YYYY-MM-DD)별 복용한 영양제 이름
}

export const EMPTY: AppData = {
  profile: null,
  weights: [],
  meals: [],
  mealSets: [],
  sets: [],
  sleep: [],
  cardio: [],
  workingWeights: {},
  failReps: {},
  supplements: [],
  supplementLog: {},
};

const KEY = "ironlog-v1";
const BACKUP_KEY = "ironlog-last-backup";
const BACKUP_WARN_MS = 7 * 24 * 60 * 60 * 1000;

let persistRequested = false;

/** 브라우저에 영구 저장 권한을 요청한다. 앱 로드당 한 번만 호출된다. */
export function requestPersistentStorage(): void {
  if (persistRequested || typeof navigator === "undefined") return;
  persistRequested = true;
  navigator.storage?.persist?.().catch(() => {});
}

/** 마지막 JSON 백업 일시(ms). 없으면 null. */
export function getLastBackupAt(): number | null {
  try {
    const raw = localStorage.getItem(BACKUP_KEY);
    const n = raw === null ? NaN : Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export function markBackupNow(): void {
  try {
    localStorage.setItem(BACKUP_KEY, String(Date.now()));
  } catch {
    // 저장 실패는 무시 (백업 파일 다운로드 자체는 성공)
  }
}

/** 마지막 백업이 7일 이상 지났거나 한 번도 없으면 true */
export function isBackupStale(lastBackupAt: number | null, now: number): boolean {
  return lastBackupAt === null || now - lastBackupAt >= BACKUP_WARN_MS;
}

export function todayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** 프리렌더 시 현재 시각을 고정하지 않도록 마운트 후에 오늘 날짜를 채움 */
export function useToday(): [string, (d: string) => void] {
  const [date, setDate] = useState("");
  useEffect(() => {
    setDate(todayStr());
  }, []);
  return [date, setDate];
}

/** 현재 연도. 프리렌더 시 고정되지 않도록 마운트 후에 채워지며, 준비 전에는 null. */
export function useCurrentYear(): number | null {
  const [year, setYear] = useState<number | null>(null);
  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);
  return year;
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/**
 * 저장/가져온 데이터를 현재 스키마로 맞춘다.
 * 구버전 프로필(age만 있음)은 출생년도로 변환해 기존 기록을 보존한다.
 */
export function normalizeData(input: Partial<AppData> & Record<string, unknown>): AppData {
  // 현재 스키마에 없는 키(예: 5/3/1 시절 maxes, programName)는 버린다
  const known = Object.keys(EMPTY) as (keyof AppData)[];
  const picked: Partial<AppData> = {};
  for (const k of known) {
    if (k in input) (picked as Record<string, unknown>)[k] = input[k];
  }
  const merged: AppData = { ...EMPTY, ...picked };
  const p = merged.profile as (Profile & { age?: number }) | null;
  if (p && typeof p === "object") {
    const { age, ...rest } = p;
    if (typeof rest.birthYear !== "number" && typeof age === "number") {
      rest.birthYear = new Date().getFullYear() - age; // 이벤트/로드 시점에만 호출됨
    }
    merged.profile = rest as Profile;
  }
  return merged;
}

/* ---------- 저장 실패 알림 ---------- */

type SaveListener = (failed: boolean) => void;
const saveListeners = new Set<SaveListener>();
let saveFailed = false;

function publishSave(failed: boolean) {
  saveFailed = failed;
  saveListeners.forEach((fn) => fn(failed));
}

/** 저장 실패 상태를 구독한다. 화면 상단 경고 배너가 쓴다. */
export function useSaveFailed(): boolean {
  const [failed, setFailed] = useState(saveFailed);
  useEffect(() => {
    saveListeners.add(setFailed);
    return () => {
      saveListeners.delete(setFailed);
    };
  }, []);
  return failed;
}

/** localStorage에 저장한다. 성공이면 true. 용량 초과 등으로 실패하면 false. */
function saveData(data: AppData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    if (saveFailed) publishSave(false);
    return true;
  } catch {
    publishSave(true);
    return false;
  }
}

export function useAppData() {
  const [data, setData] = useState<AppData>(EMPTY);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    requestPersistentStorage();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setData(normalizeData(JSON.parse(raw)));
    } catch {
      // 손상된 데이터는 무시하고 빈 상태로 시작
    }
    setLoaded(true);
  }, []);

  // 저장은 상태 변경 후 effect에서 한 번만 수행한다. 업데이터 함수 안의 부작용을 없앤다.
  const dirty = useRef(false);
  useEffect(() => {
    if (!dirty.current) return;
    dirty.current = false;
    saveData(data);
  }, [data]);

  const update = useCallback((fn: (prev: AppData) => AppData) => {
    dirty.current = true;
    setData((prev) => fn(prev));
  }, []);

  return { data, loaded, update };
}
