import { NextResponse } from "next/server";
import { parseLocal } from "@/lib/foodDb";

type Body = { text?: string };

/** 텍스트를 기본 식품 사전으로 계산. 외부 AI 호출 없음. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  const text = body.text?.trim() ?? "";

  if (!text) {
    return NextResponse.json({ error: "입력된 텍스트가 없습니다." }, { status: 400 });
  }

  const items = parseLocal(text);
  return NextResponse.json({
    items,
    notice: "기본 식품 사전으로 계산한 값입니다. 실제 제품 영양성분과 다르면 아래에서 수정해 주세요.",
  });
}
