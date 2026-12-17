"use client";

import { useEffect, useRef, useState } from "react";

export interface CoachDay {
  date: string;
  kcal: number | null;
  proteinG: number | null;
  weightKg: number | null;
  sleepHours: number | null;
  workoutSets: number;
  cardioMin: number;
}

/** 최근 7일 요약으로 AI 코치 한마디를 받아 보여준다. days가 바뀌면 다시 받지 않고 버튼으로만 갱신한다. */
export default function CoachCard({ goal, days }: { goal: string; days: CoachDay[] }) {
  const [message, setMessage] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const fetchedKey = useRef<string>("");
  const key = JSON.stringify({ goal, days });

  const ask = async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal, days }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "코치 응답을 받지 못했습니다.");
      setMessage(json.message as string);
      fetchedKey.current = key;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "코치 응답을 받지 못했습니다.");
    } finally {
      setLoading(false);
    }
  };

  // 처음 진입할 때 한 번만 받는다. 기록이 없으면 호출하지 않는다.
  useEffect(() => {
    if (days.length === 0 || fetchedKey.current !== "") return;
    ask();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <section className="space-y-3 border border-white/10 p-6">
      <div className="flex items-center justify-between">
        <p className="label">AI 코치 · 오늘의 한마디</p>
        <button onClick={ask} disabled={loading || days.length === 0} className="font-mono text-[11px] uppercase tracking-[0.1em] text-zinc-500 hover:text-action disabled:opacity-40">
          {loading ? "생각 중..." : "다시 받기"}
        </button>
      </div>
      {message && <p className="text-base text-zinc-100">{message}</p>}
      {err && <p className="text-sm text-zinc-500">{err}</p>}
      {!message && !err && !loading && <p className="text-sm text-zinc-500">기록이 쌓이면 코치가 한마디 해 드립니다.</p>}
    </section>
  );
}
