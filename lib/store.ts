"use client";

import { useEffect, useState, useCallback } from "react";

export type Goal = "cut" | "maintain" | "lean_bulk" | "strength";
export type Sex = "male" | "female";
export type CardioType = "run" | "stairs" | "incline" | "cycle";
export type LiftKey = "squat" | "bench" | "deadlift" | "ohp";

export interface Profile {
  sex: Sex;
  age: number;
  heightCm: number;
  goal: Goal;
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
  sets: WorkoutSet[];
  sleep: SleepEntry[];
  cardio: CardioEntry[];
  maxes: Partial<Record<LiftKey, number>>; // 1RM 입력값(kg)
  programName: "sl5x5" | "531";
  program531Week: 1 | 2 | 3 | 4;
}

export const EMPTY: AppData = {
  profile: null,
  weights: [],
  meals: [],
  sets: [],
  sleep: [],
  cardio: [],
  maxes: {},
  programName: "sl5x5",
  program531Week: 1,
};

const KEY = "ironlog-v1";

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

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function useAppData() {
  const [data, setData] = useState<AppData>(EMPTY);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setData({ ...EMPTY, ...JSON.parse(raw) });
    } catch {
      // 손상된 데이터는 무시하고 빈 상태로 시작
    }
    setLoaded(true);
  }, []);

  const update = useCallback((fn: (prev: AppData) => AppData) => {
    setData((prev) => {
      const next = fn(prev);
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return { data, loaded, update };
}
