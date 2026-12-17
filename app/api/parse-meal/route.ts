import { NextResponse } from "next/server";

type Body = { text?: string };

interface LlmItem {
  name: string;
  amount: string;
  meal: string;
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
- meal은 식사 시간이다. 아침/점심/저녁/간식 중 하나로 적고, 언급이 없으면 "" 로 둔다.
  같은 식사에 속한 음식(예: "아침에 계란이랑 햇반")은 모두 같은 meal 값을 준다.
- 영양은 한국 식품 기준 대략값이다. kcal, 탄수화물(g), 단백질(g), 지방(g)을 정수로 준다.
- 반드시 JSON만 출력한다: {"items":[{"name":"","amount":"","meal":"","kcal":0,"carbsG":0,"proteinG":0,"fatG":0}]}`;

async function parseWithLlm(text: string): Promise<LlmItem[] | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;

  // Gemini OpenAI 호환 엔드포인트 (무료 티어 키 사용 가능)
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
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

/** Gemini로 문맥을 읽어 분석한다. 키가 없거나 실패하면 조용히 넘기지 않고 오류를 돌려준다. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  const text = body.text?.trim() ?? "";

  if (!text) {
    return NextResponse.json({ error: "입력된 텍스트가 없습니다." }, { status: 400 });
  }
  // 실패 메시지는 사용자가 다음에 무엇을 할지 알 수 있게 쓴다. 모두 수동 입력으로 우회할 수 있다.
  const MANUAL = "아래 수동 입력으로 직접 적어 저장할 수 있습니다.";

  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { error: `AI 분석을 쓸 수 없습니다(서버 설정 없음). ${MANUAL}` },
      { status: 503 },
    );
  }

  let llm: LlmItem[] | null;
  try {
    llm = await parseWithLlm(text);
  } catch {
    return NextResponse.json(
      { error: `AI 분석 중 연결 오류가 났습니다. 잠시 뒤 다시 누르거나, ${MANUAL}` },
      { status: 502 },
    );
  }
  if (!llm) {
    return NextResponse.json(
      { error: `AI 응답을 받지 못했습니다. 잠시 뒤 다시 누르거나, ${MANUAL}` },
      { status: 502 },
    );
  }
  if (llm.length === 0) {
    return NextResponse.json(
      { error: `음식을 찾지 못했습니다. 다르게 적거나, ${MANUAL}` },
      { status: 422 },
    );
  }

  return NextResponse.json({
    items: llm.map((it) => ({ ...it, source: "llm" })),
    notice: "AI가 문맥을 읽어 계산한 추정치입니다. 실제 제품 영양성분과 다르면 아래에서 수정해 주세요.",
  });
}
