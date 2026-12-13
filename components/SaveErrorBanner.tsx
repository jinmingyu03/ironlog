"use client";

import { useSaveFailed } from "@/lib/store";

/** 기록 저장이 실패하면 화면 상단에 경고를 띄운다. 저장이 다시 되면 사라진다. */
export default function SaveErrorBanner() {
  const failed = useSaveFailed();
  if (!failed) return null;
  return (
    <div role="alert" className="border-b border-red-900/60 bg-red-950/80 px-6 py-3 text-center text-sm text-red-200">
      기록을 브라우저에 저장하지 못했습니다. 저장 공간이 부족할 수 있습니다. 지금 DATA 메뉴에서 백업 파일을 받아 두세요.
    </div>
  );
}
