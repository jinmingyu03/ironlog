import { describe, expect, it } from "vitest";
import {
  FEEDBACK_MAX_STEP,
  buildWeekReport,
  goalEta,
  goalStatus,
  monthGrid,
  monthWorkoutDays,
  shiftDate,
  weekRange,
  weeklyFeedback,
  workoutDaySet,
} from "./calc";
import type { Profile } from "./store";

describe("goalStatus (목표 ±10%)", () => {
  it("목표가 없으면 null", () => {
    expect(goalStatus(100, null)).toBeNull();
    expect(goalStatus(100, 0)).toBeNull();
  });

  it("목표의 ±10% 안은 달성", () => {
    expect(goalStatus(1000, 1000)).toBe("달성");
    expect(goalStatus(1100, 1000)).toBe("달성");
    expect(goalStatus(900, 1000)).toBe("달성");
  });

  it("10% 넘으면 초과, 10% 아래면 부족", () => {
    expect(goalStatus(1101, 1000)).toBe("초과");
    expect(goalStatus(899, 1000)).toBe("부족");
  });
});

describe("monthGrid (월간 달력)", () => {
  it("2026년 12월 1일은 화요일이라 앞에 빈칸 2개", () => {
    const cells = monthGrid(2026, 12);
    expect(cells[0]).toBeNull();
    expect(cells[1]).toBeNull();
    expect(cells[2]).toEqual({ date: "2026-12-01", day: 1, weekday: 2 });
  });

  it("31일까지 채우고 7의 배수로 맞춘다", () => {
    const cells = monthGrid(2026, 12);
    const days = cells.filter((c) => c !== null);
    expect(days).toHaveLength(31);
    expect(cells.length % 7).toBe(0);
  });

  it("2월 윤년 처리(2028년 2월은 29일)", () => {
    const days = monthGrid(2028, 2).filter((c) => c !== null);
    expect(days).toHaveLength(29);
    expect(days[days.length - 1]?.date).toBe("2028-02-29");
  });
});

describe("운동한 날 (웨이트 또는 유산소)", () => {
  it("웨이트와 유산소가 같은 날이면 한 번만 센다", () => {
    const days = workoutDaySet([{ date: "2026-12-01" }], [{ date: "2026-12-01" }]);
    expect(days.size).toBe(1);
  });

  it("유산소만 있는 날도 운동한 날", () => {
    const days = workoutDaySet([], [{ date: "2026-12-03" }]);
    expect([...days]).toEqual(["2026-12-03"]);
  });

  it("월간 집계는 해당 월만 센다", () => {
    const { count, days } = monthWorkoutDays(
      [{ date: "2026-12-01" }, { date: "2026-11-30" }],
      [{ date: "2026-12-05" }],
      2026,
      12,
    );
    expect(count).toBe(2);
    expect(days.has("2026-11-30")).toBe(false);
  });
});

describe("날짜 계산", () => {
  it("shiftDate는 월말·연말 경계를 넘긴다", () => {
    expect(shiftDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDate("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("weekRange는 기준일 직전 7일(기준일 제외)", () => {
    expect(weekRange("2026-12-08")).toEqual({ from: "2026-12-01", to: "2026-12-07" });
  });
});

describe("buildWeekReport (주간 리포트)", () => {
  const meals = [
    { date: "2026-12-01", kcal: 2000, carbsG: 200, proteinG: 150, fatG: 60 },
    { date: "2026-12-03", kcal: 2400, carbsG: 300, proteinG: 120, fatG: 80 },
    // 기준일 당일 기록은 범위 밖
    { date: "2026-12-08", kcal: 9999, carbsG: 0, proteinG: 0, fatG: 0 },
  ];

  it("식단 평균은 기록이 있는 날만 나눈다", () => {
    const r = buildWeekReport(
      { meals, weights: [], sets: [], cardio: [], sleep: [] },
      "2026-12-08",
    );
    expect(r.mealDays).toBe(2);
    expect(r.avgKcal).toBe(2200);
    expect(r.avgCarbs).toBe(250);
    expect(r.avgProtein).toBe(135);
    expect(r.avgFat).toBe(70);
  });

  it("기준일 당일 기록은 제외한다", () => {
    const r = buildWeekReport(
      { meals, weights: [], sets: [], cardio: [], sleep: [] },
      "2026-12-08",
    );
    expect(r.avgKcal).not.toBe(9999);
  });

  it("운동한 날은 웨이트와 유산소를 합쳐 센다", () => {
    const r = buildWeekReport(
      {
        meals: [],
        weights: [],
        sets: [{ date: "2026-12-02", weightKg: 60, reps: 5 }],
        cardio: [{ date: "2026-12-02", minutes: 30 }, { date: "2026-12-04", minutes: 20 }],
        sleep: [],
      },
      "2026-12-08",
    );
    expect(r.workoutDays).toBe(2);
  });

  it("기록이 없으면 평균은 null", () => {
    const r = buildWeekReport(
      { meals: [], weights: [], sets: [], cardio: [], sleep: [] },
      "2026-12-08",
    );
    expect(r.avgKcal).toBeNull();
    expect(r.mealDays).toBe(0);
  });
});

describe("weeklyFeedback (주간 체중 피드백)", () => {
  const cut: Profile = {
    sex: "male",
    birthYear: 1995,
    heightCm: 175,
    goal: "cut",
  };

  it("두 구간 각각 2일 이상 기록이 없으면 null", () => {
    expect(weeklyFeedback(cut, [{ date: "2026-12-10", weightKg: 80 }], "2026-12-13")).toBeNull();
  });

  it("목적(감량)과 반대로 찌면 칼로리를 줄이라고 추천", () => {
    const weights = [
      { date: "2026-12-04", weightKg: 80 },
      { date: "2026-12-05", weightKg: 80 },
      { date: "2026-12-11", weightKg: 81 },
      { date: "2026-12-12", weightKg: 81 },
    ];
    const f = weeklyFeedback(cut, weights, "2026-12-13");
    expect(f).not.toBeNull();
    expect(f!.actualWeeklyKg).toBeGreaterThan(0);
    expect(f!.suggestKcal).toBeLessThan(0);
  });

  it("추천 조정은 최대 폭을 넘지 않는다", () => {
    const weights = [
      { date: "2026-12-04", weightKg: 70 },
      { date: "2026-12-05", weightKg: 70 },
      { date: "2026-12-11", weightKg: 90 },
      { date: "2026-12-12", weightKg: 90 },
    ];
    const f = weeklyFeedback(cut, weights, "2026-12-13");
    expect(Math.abs(f!.suggestKcal)).toBeLessThanOrEqual(FEEDBACK_MAX_STEP);
  });
});

describe("goalEta (목표 도달 예상일)", () => {
  const cutTarget: Profile = {
    sex: "male",
    birthYear: 1990,
    heightCm: 175,
    goal: "cut",
    targetWeightKg: 70,
    goalWeeks: 10,
  };

  it("감량 속도가 목표 방향이면 예상일을 계산한다", () => {
    // 지난 7일 평균 80, 직전 7일 평균 81 → 주당 -1kg, 80→70 남은 10kg이라 10주(70일) 후
    const weights = [
      { date: "2026-12-04", weightKg: 81 },
      { date: "2026-12-05", weightKg: 81 },
      { date: "2026-12-11", weightKg: 80 },
      { date: "2026-12-12", weightKg: 80 },
    ];
    const eta = goalEta(cutTarget, weights, "2026-12-13");
    expect(eta).not.toBeNull();
    expect(eta!.weeksLeft).toBeCloseTo(10, 1);
    expect(eta!.date).toBe("2027-02-21");
  });

  it("속도가 목표와 반대 방향이면 null", () => {
    const weights = [
      { date: "2026-12-04", weightKg: 80 },
      { date: "2026-12-05", weightKg: 80 },
      { date: "2026-12-11", weightKg: 81 },
      { date: "2026-12-12", weightKg: 81 },
    ];
    expect(goalEta(cutTarget, weights, "2026-12-13")).toBeNull();
  });

  it("목표 체중이 없거나 데이터가 부족하면 null", () => {
    expect(goalEta({ ...cutTarget, targetWeightKg: undefined }, [], "2026-12-13")).toBeNull();
    expect(goalEta(cutTarget, [{ date: "2026-12-12", weightKg: 80 }], "2026-12-13")).toBeNull();
  });
});
