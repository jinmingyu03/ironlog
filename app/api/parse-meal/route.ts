import { NextResponse } from "next/server";
import { parseLocal } from "@/lib/foodDb";

type Body = { text?: string };

interface LlmItem {
  name: string;
  amount: string;
  kcal: number;
  carbsG: number;
  proteinG: number;
  fatG: number;
}

const SYSTEM = `너는 한국어 식단 기록을 영양 값으로 바꾸는 도우미다.
사용자가 적은 문장을 읽고 먹은 음식을 항목별로 나눠라.
- 문맥을 읽어라. "계란 하나만 들어있음", "고기 없고" 같은 표현은 그대로 반영한다.
- 음식 안에 들어있는 재료는 따로 세지 않는다. 예: "돌솥비빔밥(계란 1개 포함)"은 돌솥비빔밥 한 항목이다.
- 양이 없으면 보통 1인분으로 보고 amount에 "1인분 (추정)"이라고 적는다.
- 영양은 한국 식품 기준 대략값이다. kcal, 탄수화물(g), 단백질(g), 지방(g)을 정수로 준다.
- 반드시 JSON만 출력한다: {"items":[{"name":"","amount":"","kcal":0,"carbsG":0,"proteinG":0,"fatG":0}]}`;

async function parseWithLlm(text: string): Promise<LlmItem[] | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;

  // Gemini OpenAI 호환 엔드포인트 (무료 티어 키 사용 가능)
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
      response_format: { type: "json_object" },
      temperature: 0,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: text },
      ],
    }),
  });
  if (!res.ok) return null;

  const json = await res.json();
  const content = json?.choices?.[0]?.message?.content;
  if (typeof content !== "string") return null;
  const parsed = JSON.parse(content) as { items?: LlmItem[] };
  if (!Array.isArray(parsed.items)) return null;
  return parsed.items.filter((it) => it && typeof it.name === "string");
}

/** LLM 키가 있으면 문맥을 읽어 분석하고, 없거나 실패하면 내장 사전으로 계산한다. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  const text = body.text?.trim() ?? "";

  if (!text) {
    return NextResponse.json({ error: "입력된 텍스트가 없습니다." }, { status: 400 });
  }

  try {
    const llm = await parseWithLlm(text);
    if (llm && llm.length > 0) {
      return NextResponse.json({
        items: llm.map((it) => ({ ...it, source: "llm" })),
        notice: "AI가 문맥을 읽어 계산한 추정치입니다. 실제 제품 영양성분과 다르면 아래에서 수정해 주세요.",
      });
    }
  } catch {
    // 실패하면 내장 사전으로 넘어간다
  }

  const items = parseLocal(text);
  return NextResponse.json({
    items,
    notice: "AI 분석을 쓸 수 없어 기본 식품 사전으로 계산했습니다. 사전에 없는 음식은 빠질 수 있으니 확인해 주세요.",
  });
}
