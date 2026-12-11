"use client";

import { useEffect, useRef, useState } from "react";

export default function RestTimer({ defaultSec }: { defaultSec: number }) {
  const [total, setTotal] = useState(defaultSec);
  const [remain, setRemain] = useState(0);
  const [running, setRunning] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!running) return;
    timer.current = setInterval(() => {
      setRemain((r) => {
        if (r <= 1) {
          setRunning(false);
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [running]);

  const start = () => {
    setRemain(total);
    setRunning(true);
  };

  const adjust = (delta: number) => {
    setTotal((t) => Math.max(10, t + delta));
    if (running) setRemain((r) => Math.max(0, r + delta));
  };

  const mm = String(Math.floor(remain / 60)).padStart(2, "0");
  const ss = String(remain % 60).padStart(2, "0");

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
      <h3 className="mb-3 text-sm font-semibold text-zinc-400">휴식 타이머</h3>
      <div className="mb-4 text-center font-mono text-5xl font-bold tabular-nums">
        {mm}:{ss}
      </div>
      <div className="mb-3 flex justify-center gap-2 text-sm">
        <button onClick={() => adjust(-30)} className="btn-ghost">-30s</button>
        <span className="self-center text-zinc-400">기본 {total}초</span>
        <button onClick={() => adjust(30)} className="btn-ghost">+30s</button>
      </div>
      <button onClick={start} className="btn-primary w-full">
        {running ? "다시 시작" : "시작"}
      </button>
    </div>
  );
}
