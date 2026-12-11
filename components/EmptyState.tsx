/** 기록이 없을 때 쓰는 공통 빈 상태. 무엇이 비었는지와 다음 행동을 한 줄씩 보여준다. */
export default function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="fade-in flex flex-col items-start gap-2 rounded-xl border border-dashed border-white/10 px-5 py-6">
      <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-zinc-400">{title}</p>
      {hint && <p className="text-sm text-zinc-500">{hint}</p>}
    </div>
  );
}
