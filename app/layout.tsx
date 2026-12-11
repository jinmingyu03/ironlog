import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "IRONLOG - 피트니스 기록",
  description: "체중, 식단, 운동, 목표 칼로리를 한 곳에서 관리하는 피트니스 기록 앱",
};

const NAV = [
  { href: "/", label: "대시보드" },
  { href: "/goal", label: "목표 설정" },
  { href: "/weight", label: "체중" },
  { href: "/diet", label: "식단" },
  { href: "/workout", label: "운동" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">
        <header className="sticky top-0 z-10 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
            <Link href="/" className="text-lg font-black tracking-tight text-orange-500">
              IRONLOG
            </Link>
            <nav className="flex gap-1 text-sm">
              {NAV.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className="rounded-md px-3 py-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white"
                >
                  {n.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
        <footer className="mx-auto max-w-5xl px-4 pb-10 text-xs text-zinc-500">
          데이터는 이 브라우저(localStorage)에만 저장됩니다.
        </footer>
      </body>
    </html>
  );
}
