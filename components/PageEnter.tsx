"use client";

import { usePathname } from "next/navigation";

/** 경로가 바뀔 때마다 key가 바뀌어 래퍼가 다시 마운트되고, page-enter 애니메이션이 다시 실행된다. */
export default function PageEnter({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-enter">
      {children}
    </div>
  );
}
