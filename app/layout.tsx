import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "IRONLOG - 피트니스 기록",
  description: "체중, 식단, 운동, 수면 컨디션, 유산소를 한 곳에서 관리하는 피트니스 기록 앱",
};

const NAV = [
  { href: "/", label: "대시보드" },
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
    <html lang="ko">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">
        <header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
            <Link href="/" className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-orange-500 text-sm font-black text-white">IL</span>
              <span className="text-lg font-black tracking-tight">IRON<span className="text-orange-500">LOG</span></span>
            </Link>
          </div>
          <nav className="mx-auto max-w-6xl overflow-x-auto px-5 pb-3">
            <ul className="flex gap-1 text-sm">
              {NAV.map((n) => (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    className="block whitespace-nowrap rounded-full px-3.5 py-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
                  >
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-5 py-10">{children}</main>
        <footer className="mx-auto max-w-6xl px-5 pb-12 text-xs text-zinc-600">
          모든 기록은 이 브라우저(localStorage)에 저장됩니다. 기기를 바꾸려면 백업 메뉴에서 내보내세요.
        </footer>
      </body>
    </html>
  );
}
