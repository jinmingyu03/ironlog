import { NextResponse } from "next/server";

export const maxDuration = 60;

// 앞에서부터 순서대로 시도. 한도 초과(429)나 미제공(404)이면 다음 모델로 넘어감
const MODELS = (process.env.GEMINI_MODELS ?? "gemini-3.8-flash,gemini-3.5-flash-lite,gemini-2.5-flash-lite,gemini-2.0-flash")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

const PROMPT = `당신은 한국 식단 영양 분석기입니다.
사용자 입력(자연어, 여러 음식을 한 줄에 나열, 오타, 줄임말 가능)이나 음식 사진을 보고, 먹은 음식을 항목별로 나눠 영양성분을 추정하세요.

규칙:
- 오타와 줄임말은 추론해서 바로잡으세요. (예: "닭가슴쌀" -> 닭가슴살, "햇반한공기" -> 햇반 1공기)
- 브랜드 제품(하림, 햇반, 편의점 제품 등)은 웹 검색으로 실제 영양성분표를 확인하세요.
- 검색으로 확인이 안 되면 일반적인 추정치를 쓰고 source를 "estimate"로 표시하세요.
- 수량이 없으면 1인분 기준으로 가정하세요.
- 사진이면 보이는 음식을 모두 항목으로 나누세요.
- 결과는 아래 JSON 형식만 출력하세요. 설명 문장과 코드 블록 표시는 쓰지 마세요.

{"items":[{"name":"음식 이름","amount":"양 예: 1공기 210g","kcal":숫자,"carbsG":숫자,"proteinG":숫자,"fatG":숫자,"source":"search 또는 estimate"}]}`;

type Body = { text?: string; imageBase64?: string; mimeType?: string };

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "서버에 GEMINI_API_KEY가 설정되지 않았습니다. Vercel 환경 변수를 확인하세요." },
      { status: 500 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as Body;
  const parts: Record<string, unknown>[] = [{ text: PROMPT }];

  if (body.text?.trim()) {
    parts.push({ text: `사용자 입력: ${body.text.trim()}` });
  }
  if (body.imageBase64) {
    parts.push({
      inline_data: { mime_type: body.mimeType ?? "image/jpeg", data: body.imageBase64 },
    });
  }
  if (parts.length === 1) {
    return NextResponse.json({ error: "입력된 텍스트나 사진이 없습니다." }, { status: 400 });
  }

  let res: Response | null = null;
  let lastStatus = 0;
  let lastDetail = "";
  for (const model of MODELS) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts }],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.2 },
      }),
    });
    if (r.ok) {
      res = r;
      break;
    }
    lastStatus = r.status;
    lastDetail = `[${model}] ${(await r.text()).slice(0, 200)}`;
    if (r.status !== 429 && r.status !== 404 && r.status !== 503) break;
  }

  if (!res) {
    return NextResponse.json(
      { error: `Gemini 호출 실패 (${lastStatus})`, detail: lastDetail },
      { status: 502 },
    );
  }

  const data = await res.json();
  const text: string =
    data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";

  const parsed = extractJson(text);
  if (!parsed || !Array.isArray(parsed.items)) {
    return NextResponse.json({ error: "분석 결과를 해석하지 못했습니다. 다시 시도해 주세요." }, { status: 502 });
  }

  return NextResponse.json({ items: parsed.items });
}

function extractJson(s: string): { items?: unknown } | null {
  const m = s.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}
