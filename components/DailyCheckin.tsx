"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { conditionScore, trafficLight } from "@/lib/calc";
import type { AppData, SleepEntry } from "@/lib/store";
import CheckMark from "@/components/CheckMark";

/**
 * 하루 첫 진입 때 한 번 띄우는 체크인 창.
 * 수면, 피로도, 근육통과 오늘 복용한 영양제를 묻는다. 건너뛰면 이 날은 다시 묻지 않는다.
 * 이미 오늘 체크인이 있으면 띄우지 않는다.
 */
export default function DailyCheckin({
  today,
  loaded,
  data,
  update,
}: {
  today: string;
  loaded: boolean;
  data: AppData;
  update: (fn: (prev: AppData) => AppData) => void;
}) {
  const storageKey = `ironlog-checkin-${today}`;
  const [open, setOpen] = useState(false);
  const [hours, setHours] = useState("7");
  const [fatigue, setFatigue] = useState(2);
  const [soreness, setSoreness] = useState(2);
  const [taken, setTaken] = useState<string[]>([]);
  const [newName, setNewName] = useState("");

  // 데이터 로드와 날짜 확정 후 한 번만 판단한다
  useEffect(() => {
    if (!today || !loaded) return;
    if (data.checkinEnabled === false) return;
    const already = data.sleep.some((s) => s.date === today);
    const skipped = localStorage.getItem(storageKey) === "done";
    if (!already && !skipped) {
      setTaken(data.supplementLog[today] ?? []);
      setOpen(true);
    }
    // 데이터 변경마다 다시 열지 않도록 날짜와 로드 여부만 의존한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, loaded]);

  if (!open) return null;

  const h = Number(hours) || 0;
  const score = conditionScore(h, fatigue, soreness);
  const light = trafficLight(score);

  const close = () => {
    localStorage.setItem(storageKey, "done");
    setOpen(false);
  };

  const save = () => {
    const entry: SleepEntry = {
      id: `${today}-checkin`,
      date: today,
      hours: h,
      fatigue,
      soreness,
    };
    update((prev) => ({
      ...prev,
      sleep: [...prev.sleep.filter((s) => s.date !== today), entry],
      supplementLog: { ...prev.supplementLog, [today]: taken },
    }));
    close();
  };

  const toggle = (name: string) =>
    setTaken((cur) => (cur.includes(name) ? cur.filter((n) => n !== name) : [...cur, name]));

  /** 등록 목록에 추가하고 바로 오늘 복용으로 체크한다 */
  const addSupp = () => {
    const name = newName.trim();
    if (!name) return;
    if (!data.supplements.includes(name)) {
      update((prev) => ({ ...prev, supplements: [...prev.supplements, name] }));
    }
    setTaken((cur) => (cur.includes(name) ? cur : [...cur, name]));
    setNewName("");
  };

  // page-enter 래퍼에 남는 transform 때문에 fixed가 화면이 아니라 래퍼 기준이 된다.
  // body에 직접 붙여 항상 화면 전체를 덮도록 포털로 렌더링한다.
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-label="오늘 체크인" className="fade-in max-h-[90vh] w-full max-w-md space-y-6 overflow-y-auto rounded-2xl border border-white/10 bg-zinc-950 p-6 shadow-2xl">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500">{today} · 오늘 체크인</p>
          <h2 className="mt-2 text-xl font-bold">컨디션과 영양제부터 확인하세요</h2>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <span className="label">수면 (시간)</span>
            <input type="number" step="0.5" min="0" max="24" className="input" value={hours} onChange={(e) => setHours(e.target.value)} />
          </label>
          <div className="flex items-end">
            <p className="text-sm text-zinc-400">예상 <span className="font-bold text-zinc-100">{score}</span> {light.emoji}</p>
          </div>
        </div>

        <ScaleRow label="피로도" value={fatigue} onChange={setFatigue} />
        <ScaleRow label="근육통" value={soreness} onChange={setSoreness} />

        <div className="space-y-2">
          <p className="label">오늘 복용한 영양제</p>
          {data.supplements.length === 0 ? (
            <p className="text-sm text-zinc-500">등록된 영양제가 없습니다. 아래에서 추가하면 다음부터 체크할 수 있습니다.</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {data.supplements.map((name) => {
                const on = taken.includes(name);
                return (
                  <li key={name}>
                    <button
                      onClick={() => toggle(name)}
                      className={`flex w-full items-center gap-3 rounded-lg border px-4 py-2.5 text-left text-sm transition ${on ? "border-action/60 bg-action/10 text-action" : "border-white/15 text-zinc-300"}`}
                    >
                      <CheckMark on={on} />
                      {name}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex gap-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addSupp()}
              placeholder="영양제 이름 (예: 비타민D)"
              className="input flex-1"
            />
            <button onClick={addSupp} className="btn-ghost !py-2">추가</button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          <button onClick={close} className="text-xs text-zinc-500 hover:underline">나중에 하기</button>
          <button onClick={save} className="btn-primary">저장하고 시작</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function ScaleRow({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <p className="label">{label} · 1 낮음 ~ 5 높음</p>
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            onClick={() => onChange(n)}
            className={`rounded-xl border py-2.5 text-sm font-semibold transition ${value === n ? "border-action bg-action/15 text-action" : "border-zinc-700 text-zinc-400 hover:border-zinc-500"}`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
