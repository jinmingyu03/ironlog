"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string };

/** 현재 경로에 해당하는 메뉴를 강조한다. 홈(/)은 정확히 일치할 때만 활성화 */
export default function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <ul className="flex gap-7 font-mono text-sm font-bold uppercase tracking-[0.12em]">
      {items.map((n) => {
        const active = isActive(n.href);
        return (
          <li key={n.href} className="relative">
            <Link
              href={n.href}
              aria-current={active ? "page" : undefined}
              className={`block whitespace-nowrap pb-1 transition ${active ? "text-action" : "text-zinc-400 hover:text-accent"}`}
            >
              {n.label}
            </Link>
            <span
              className={`absolute inset-x-0 -bottom-px h-[2px] origin-left bg-action transition-transform duration-300 ${active ? "scale-x-100" : "scale-x-0"}`}
            />
          </li>
        );
      })}
    </ul>
  );
}
