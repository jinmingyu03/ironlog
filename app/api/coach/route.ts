import { NextResponse } from "next/server";

/** 클라이언트가 보내는 최근 7일 요약. 원본 전체가 아니라 요약 숫자만 받는다. */
interface CoachBody {
  goal?: string;
  days?: {
    date: string;
    kcal: number | null;
    proteinG: number | null;
    weightKg: number | null;
    sleepHours: number | null;
    workoutSets: number;
    cardioMin: number;
  }[];
}

const SYSTEM = `너는 피트니스 기록을 보고 코멘트하는 코치다.
규칙:
- 한국어 한 문장, 60자 이내.
- 오늘 할 일 하나를 구체적으로 말한다. 예: "단백질이 목표보다 부족하니 저녁에 닭가슴살 한 팩을 추가하세요."
- 기록이 없는 항목은 추측하지 말고 무시한다.
- 의학적 조언은 하지 않는다.
- 응답은 문장 텍스트만 출력한다. JSON이나 따옴표 없이.`;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as CoachBody;
  const days = Array.isArray(body.days) ? body.days.slice(-7) : [];
  if (days.length === 0) {
    return NextResponse.json({ error: "분석할 기록이 없습니다." }, { status: 400 });
  }

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "AI 코치를 쓸 수 없습니다(서버 설정 없음)." }, { status: 503 });
  }

  const userMsg = `목적: ${body.goal ?? "미설정"}\n최근 기록(날짜별 요약):\n${JSON.stringify(days)}`;

  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
        temperature: 0.3,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: userMsg },
        ],
      }),
    });
    if (!res.ok) {
      return NextResponse.json({ error: "AI 응답을 받지 못했습니다." }, { status: 502 });
    }
    const json = await res.json();
    const text = json?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      return NextResponse.json({ error: "AI 응답이 비어 있습니다." }, { status: 502 });
    }
    return NextResponse.json({ message: text.trim().replace(/^["']|["']$/g, "") });
  } catch {
    return NextResponse.json({ error: "AI 연결 중 오류가 났습니다." }, { status: 502 });
  }
}
