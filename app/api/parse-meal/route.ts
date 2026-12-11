import { NextResponse } from "next/server";
import { parseLocal } from "@/lib/foodDb";

export const maxDuration = 60;

/**
 * 앞에서부터 순서대로 시도. 한도 초과(429), 미제공(404), 서버 과부하(503)면 다음 모델로 넘어감.
 * 환경 변수 GEMINI_MODELS로 쉼표 구분 목록을 덮어쓸 수 있음.
 */
const MODELS = (
  process.env.GEMINI_MODELS ??
  "gemini-3.8-flash,gemini-3.5-flash-lite,gemini-3.5-flash,gemini-2.5-flash-lite,gemini-2.5-flash,gemini-2.0-flash,gemini-flash-latest"
)
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

const RETRYABLE = new Set([404, 429, 500, 503]);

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
  const body = (await req.json().catch(() => ({}))) as Body;
  const text = body.text?.trim() ?? "";
  const hasImage = Boolean(body.imageBase64);

  if (!text && !hasImage) {
    return NextResponse.json({ error: "입력된 텍스트나 사진이 없습니다." }, { status: 400 });
  }

  const key = process.env.GEMINI_API_KEY;
  const notes: string[] = [];

  if (key) {
    const ai = await tryGemini(key, text, body);
    if (ai.ok) {
      return NextResponse.json({ items: ai.items, mode: "gemini", notice: null });
    }
    notes.push(ai.reason);
  } else {
    notes.push("GEMINI_API_KEY가 없어 AI 분석을 건너뛰었습니다.");
  }

  // 폴백: 로컬 식품 사전 파서 (텍스트만 가능)
  if (text) {
    const local = parseLocal(text);
    const notice = hasImage
      ? "AI 분석이 일시적으로 쉬고 있어 텍스트만 기본 식품 사전으로 계산했습니다. 사진 분석은 AI가 복구되면 가능합니다."
      : "기본 식품 사전으로 계산한 값입니다. 실제 제품 영양성분과 다르면 아래에서 수정해 주세요.";
    return NextResponse.json({ items: local, mode: "local", notice, debug: notes });
  }

  return NextResponse.json({
    items: [],
    mode: "local",
    notice: "AI를 사용할 수 없어 사진을 분석하지 못했습니다. 음식 이름을 텍스트로 입력해 주세요.",
    debug: notes,
  });
}

type TryResult =
  | { ok: true; items: unknown[] }
  | { ok: false; reason: string };

async function tryGemini(key: string, text: string, body: Body): Promise<TryResult> {
  const parts: Record<string, unknown>[] = [{ text: PROMPT }];
  if (text) parts.push({ text: `사용자 입력: ${text}` });
  if (body.imageBase64) {
    parts.push({ inline_data: { mime_type: body.mimeType ?? "image/jpeg", data: body.imageBase64 } });
  }

  const reasons: string[] = [];
  for (const model of MODELS) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ parts }],
          tools: [{ google_search: {} }],
          generationConfig: { temperature: 0.2 },
        }),
      });

      if (!r.ok) {
        reasons.push(`${model}:${r.status}`);
        if (RETRYABLE.has(r.status)) continue;
        break;
      }

      const data = await r.json();
      const raw: string =
        data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
      const parsed = extractJson(raw);
      if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
        return { ok: true, items: parsed.items };
      }
      reasons.push(`${model}:parse-fail`);
    } catch {
      reasons.push(`${model}:network`);
    }
  }
  return { ok: false, reason: `Gemini 후보 모두 실패 (${reasons.join(", ")})` };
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
