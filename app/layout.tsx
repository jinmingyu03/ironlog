import type { Metadata } from "next";
import Link from "next/link";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });

export const metadata: Metadata = {
  title: "IRONLOG - 피트니스 기록",
  description: "체중, 식단, 운동, 수면 컨디션, 유산소를 한 곳에서 관리하는 피트니스 기록 앱",
};

const NAV = [
  { href: "/", label: "홈" },
  { href: "/goal", label: "목표" },
  { href: "/weight", label: "체중" },
  { href: "/diet", label: "식단" },
  { href: "/workout", label: "운동" },
  { href: "/sleep", label: "컨디션" },
  { href: "/cardio", label: "유산소" },
  { href: "/calendar", label: "캘린더" },
  { href: "/backup", label: "백업" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-screen font-sans text-zinc-100">
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-zinc-950/60 backdrop-blur-2xl">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
            <Link href="/" className="group flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-400 to-rose-500 text-sm font-black text-white shadow-lg shadow-orange-500/30 transition group-hover:rotate-[-6deg]">
                IL
              </span>
              <span className="text-lg font-black tracking-tight">
                IRON<span className="bg-gradient-to-r from-orange-400 to-rose-400 bg-clip-text text-transparent">LOG</span>
              </span>
            </Link>
            <span className="hidden rounded-full border border-white/10 px-3 py-1 text-xs text-zinc-500 sm:inline">
              v1 · 로컬 저장
            </span>
          </div>
          <nav className="mx-auto max-w-6xl overflow-x-auto px-5 pb-4">
            <ul className="flex gap-1.5 text-sm">
              {NAV.map((n) => (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    className="block whitespace-nowrap rounded-full px-4 py-2 text-zinc-400 transition duration-200 hover:bg-white/[0.06] hover:text-white"
                  >
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </header>

        <main className="mx-auto max-w-6xl px-5 py-12">{children}</main>

        <footer className="mx-auto max-w-6xl px-5 pb-12 text-xs text-zinc-600">
          모든 기록은 이 브라우저에 저장됩니다. 기기를 바꾸기 전에 백업 메뉴에서 내보내세요.
        </footer>
      </body>
    </html>
  );
}
