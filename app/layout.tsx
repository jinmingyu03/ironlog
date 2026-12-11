import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: "IRONLOG",
  description: "체중, 식단, 운동, 컨디션, 유산소를 한 곳에서 기록하는 피트니스 앱",
};

const NAV = [
  { href: "/", label: "HOME" },
  { href: "/goal", label: "GOAL" },
  { href: "/weight", label: "WEIGHT" },
  { href: "/diet", label: "DIET" },
  { href: "/workout", label: "WORKOUT" },
  { href: "/sleep", label: "RECOVERY" },
  { href: "/cardio", label: "CARDIO" },
  { href: "/calendar", label: "CALENDAR" },
  { href: "/backup", label: "DATA" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${geist.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-screen font-sans text-zinc-100">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-black/80 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link href="/" className="group flex items-baseline gap-2">
              <span className="font-black text-2xl tracking-[-0.03em]">IRON</span>
              <span className="font-mono text-2xl font-bold text-accent transition group-hover:translate-x-0.5">/LOG</span>
            </Link>
            <span className="hidden font-mono text-xs font-bold uppercase tracking-[0.2em] text-zinc-500 sm:inline">
              local · v1
            </span>
          </div>
          <nav className="mx-auto max-w-6xl overflow-x-auto px-6 pb-3">
            <ul className="flex gap-7 font-mono text-sm font-bold uppercase tracking-[0.12em]">
              {NAV.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className="block whitespace-nowrap text-zinc-400 transition hover:text-accent">
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </header>

        <main className="mx-auto max-w-6xl px-6 py-14">{children}</main>

        <footer className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 border-t border-white/10 px-6 py-6 font-mono text-[10px] uppercase tracking-[0.15em] text-zinc-600">
          <span>데이터는 이 브라우저에 저장됩니다</span>
          <span>백업은 DATA 메뉴에서</span>
        </footer>
      </body>
    </html>
  );
}
