import Link from "next/link";

/** 아이콘은 외부 의존성 없이 인라인 SVG로 그린다 (stroke 기반, currentColor) */
const ICONS = {
  dumbbell: (
    <path d="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12" />
  ),
  barbell: (
    <path d="M2 12h20M5 8v8M8 6v12M16 6v12M19 8v8M10 9.5v5M14 9.5v5" />
  ),
  bed: (
    <path d="M3 18V8M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6M7 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4" />
  ),
  run: (
    <path d="M13 4a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM7 22l3-6 3 2 2-5-3-3 1-4M5 13l3-2M14 9l4 2 2-1" />
  ),
  scale: (
    <path d="M4 20h16M6 20l2-10h8l2 10M12 4v3M9 7h6M12 10v3" />
  ),
  plate: (
    <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM3 12h2M19 12h2" />
  ),
} as const;

const TILES: { href: string; label: string; sub: string; icon: keyof typeof ICONS }[] = [
  { href: "/workout", label: "Lifting", sub: "5x5 · 5/3/1 · 세트 기록", icon: "barbell" },
  { href: "/diet", label: "Fuel", sub: "칼로리 · 탄단지 · 식단", icon: "plate" },
  { href: "/cardio", label: "Cardio", sub: "러닝 · 계단 · 페이백", icon: "run" },
  { href: "/sleep", label: "Recovery", sub: "수면 · 피로도 · 신호등", icon: "bed" },
  { href: "/weight", label: "Weight", sub: "체중 추세 · 7일 평균", icon: "scale" },
  { href: "/goal", label: "Goal", sub: "목표 체중 · 기간 · 치팅", icon: "dumbbell" },
];

export default function LandingHero() {
  return (
    <section className="relative -mx-6 -mt-14 overflow-hidden border-b border-white/10">
      {/* 배경: 영상/사진이 생기면 여기에 교체. 지금은 CSS 그라데이션 */}
      <div className="absolute inset-0 -z-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(232,131,58,0.22),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(255,255,255,0.06),transparent_50%)]" />
        <div className="hero-sweep absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/[0.04] to-transparent" />
      </div>

      <div className="relative px-6 pb-14 pt-24 sm:pt-32">
        <p className="reveal eyebrow" style={{ animationDelay: "0ms" }}>Train · Track · Recover</p>
        <h1 className="reveal page-title max-w-4xl" style={{ animationDelay: "120ms" }}>
          Built in the<br />
          <span className="text-action">weight room.</span>
        </h1>
        <p className="reveal page-sub" style={{ animationDelay: "240ms" }}>
          운동, 식단, 컨디션, 유산소를 한 흐름으로 기록합니다. 아래에서 오늘 할 것을 고르세요.
        </p>

        <div className="reveal mt-10 grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-3" style={{ animationDelay: "360ms" }}>
          {TILES.map((t, i) => (
            <Link
              key={t.href}
              href={t.href}
              className="tile group relative flex items-center gap-5 bg-black/85 p-6 backdrop-blur-sm"
              style={{ animationDelay: `${420 + i * 70}ms` }}
            >
              <span className="tile-icon grid h-14 w-14 shrink-0 place-items-center border border-white/15 text-zinc-200 transition duration-500 group-hover:border-action group-hover:text-action">
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  {ICONS[t.icon]}
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-sm font-black uppercase tracking-[0.14em]">{t.label}</span>
                <span className="mt-1 block text-sm text-zinc-500">{t.sub}</span>
              </span>
              <span className="font-mono text-zinc-600 transition duration-300 group-hover:translate-x-1 group-hover:text-action">→</span>
              <span className="tile-bar absolute bottom-0 left-0 h-px w-0 bg-action transition-all duration-500 group-hover:w-full" />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
