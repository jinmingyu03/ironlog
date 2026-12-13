"use client";

import { useEffect, useRef, useState } from "react";
import {
  EMPTY,
  getLastBackupAt,
  isBackupStale,
  markBackupNow,
  normalizeData,
  useAppData,
  type AppData,
} from "@/lib/store";
import { buildCsvFiles, buildZip } from "@/lib/csv";

export default function BackupPage() {
  const { data, loaded, update } = useAppData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(null);

  useEffect(() => {
    setLastBackupAt(getLastBackupAt());
  }, []);

  if (!loaded) return <p className="text-zinc-500">불러오는 중...</p>;

  const hasRecords =
    data.weights.length + data.meals.length + data.sets.length + data.sleep.length + data.cardio.length > 0;
  const showBackupNotice = hasRecords && isBackupStale(lastBackupAt, Date.now());

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ironlog-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    markBackupNow();
    setLastBackupAt(Date.now());
  };

  const exportCsv = () => {
    const blob = buildZip(buildCsvFiles(data));
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ironlog-csv-${new Date().toISOString().slice(0, 10)}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as Partial<AppData>;
      if (!parsed || typeof parsed !== "object") throw new Error("형식 오류");
      const next = normalizeData(parsed);
      update(() => next);
      setMsg({ ok: true, text: "백업을 불러왔습니다. 현재 데이터는 파일 내용으로 교체되었습니다." });
    } catch {
      setMsg({ ok: false, text: "올바른 IRONLOG 백업 파일이 아닙니다." });
    }
  };

  const reset = () => {
    if (!confirm("모든 기록을 삭제할까요? 먼저 백업을 받아 두세요.")) return;
    update(() => EMPTY);
    setMsg({ ok: true, text: "모든 기록을 삭제했습니다." });
  };

  const counts = [
    ["체중", data.weights.length],
    ["식단", data.meals.length],
    ["운동 세트", data.sets.length],
    ["컨디션", data.sleep.length],
    ["유산소", data.cardio.length],
  ] as const;

  return (
    <div className="space-y-8">
      <section>
        <h1 className="page-title">백업 · 데이터</h1>
        <p className="page-sub">데이터는 브라우저에 저장됩니다. 기기를 바꾸거나 브라우저 데이터를 지우기 전에 내보내 두세요.</p>
      </section>

      {showBackupNotice && (
        <p className="text-xs text-amber-400">
          {lastBackupAt === null
            ? "아직 JSON 백업을 받은 적이 없습니다. 기록 보호를 위해 백업을 권장합니다."
            : `마지막 백업이 ${new Date(lastBackupAt).toLocaleDateString("ko-KR")}입니다. 7일 이상 지나 백업을 권장합니다.`}
        </p>
      )}

      <section className="grid gap-4 sm:grid-cols-5">
        {counts.map(([label, n]) => (
          <div key={label} className="card text-center">
            <p className="text-xs text-zinc-400">{label}</p>
            <p className="mt-2 text-2xl font-black tabular-nums">{n}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="card">
          <h2 className="section-title">내보내기</h2>
          <p className="mb-4 text-sm text-zinc-400">모든 기록을 JSON 파일로 저장합니다. 복원할 때 쓰는 백업입니다.</p>
          <button onClick={exportJson} className="btn-primary">JSON 내려받기</button>
        </div>

        <div className="card">
          <h2 className="section-title">CSV 내보내기</h2>
          <p className="mb-4 text-sm text-zinc-400">
            엑셀에서 열어 보기 위한 파일입니다. 식단, 체중, 운동 세트, 컨디션, 유산소 CSV 다섯 개를 ZIP 하나로 받습니다.
          </p>
          <button onClick={exportCsv} className="btn-ghost">CSV ZIP 내려받기</button>
        </div>

        <div className="card">
          <h2 className="section-title">가져오기</h2>
          <p className="mb-4 text-sm text-zinc-400">백업 파일을 선택하면 현재 데이터를 파일 내용으로 교체합니다.</p>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importJson(f);
              e.target.value = "";
            }}
          />
          <button onClick={() => fileRef.current?.click()} className="btn-ghost">파일 선택</button>
        </div>
      </section>

      {msg && (
        <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-red-400"}`}>{msg.text}</p>
      )}

      <section className="card border-red-900/50">
        <h2 className="section-title text-red-400">전체 삭제</h2>
        <p className="mb-4 text-sm text-zinc-400">이 브라우저에 저장된 모든 기록을 지웁니다. 되돌릴 수 없습니다.</p>
        <button onClick={reset} className="btn-ghost !border-red-900 !text-red-400">전체 삭제</button>
      </section>
    </div>
  );
}
