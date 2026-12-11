/**
 * 기본 식단 파서 (AI 실패 시 폴백)
 * - 1회분 기준 대략적인 영양값 (kcal, 탄수화물g, 단백질g, 지방g)
 * - 정확한 값이 아니라 추정치입니다. 결과 화면에서 수정할 수 있습니다.
 */

export interface FoodRow {
  kcal: number;
  carbsG: number;
  proteinG: number;
  fatG: number;
  /** 1회분 설명 */
  serving: string;
}

export const FOOD_DB: { keys: string[]; food: FoodRow; name: string }[] = [
  { name: "계란", keys: ["계란", "달걀", "에그"], food: { kcal: 72, carbsG: 0.4, proteinG: 6.3, fatG: 4.8, serving: "1개 50g" } },
  { name: "흰쌀밥", keys: ["햇반", "공기밥", "흰쌀밥", "쌀밥", "밥"], food: { kcal: 300, carbsG: 66, proteinG: 6, fatG: 0.5, serving: "1공기 210g" } },
  { name: "닭가슴살", keys: ["닭가슴살", "닭가슴쌀", "닭 가슴살", "가슴살"], food: { kcal: 110, carbsG: 0.5, proteinG: 23, fatG: 1.5, serving: "1팩 100g" } },
  { name: "닭가슴살(하림)", keys: ["하림"], food: { kcal: 110, carbsG: 0.5, proteinG: 23, fatG: 1.5, serving: "1팩 100g" } },
  { name: "고구마", keys: ["고구마"], food: { kcal: 130, carbsG: 30, proteinG: 1.2, fatG: 0.1, serving: "1개 130g" } },
  { name: "바나나", keys: ["바나나"], food: { kcal: 105, carbsG: 27, proteinG: 1.3, fatG: 0.4, serving: "1개 110g" } },
  { name: "우유", keys: ["우유"], food: { kcal: 130, carbsG: 10, proteinG: 6.5, fatG: 7, serving: "1컵 200ml" } },
  { name: "그릭요거트", keys: ["요거트", "요구르트"], food: { kcal: 100, carbsG: 6, proteinG: 10, fatG: 3, serving: "1개 100g" } },
  { name: "두부", keys: ["두부"], food: { kcal: 90, carbsG: 3, proteinG: 9, fatG: 5, serving: "100g" } },
  { name: "제육볶음", keys: ["제육", "제육볶음"], food: { kcal: 520, carbsG: 15, proteinG: 25, fatG: 40, serving: "1인분 250g" } },
  { name: "김치찌개", keys: ["김치찌개"], food: { kcal: 250, carbsG: 12, proteinG: 16, fatG: 15, serving: "1인분 400g" } },
  { name: "된장찌개", keys: ["된장찌개"], food: { kcal: 180, carbsG: 10, proteinG: 13, fatG: 9, serving: "1인분 400g" } },
  { name: "라면", keys: ["라면"], food: { kcal: 500, carbsG: 70, proteinG: 10, fatG: 18, serving: "1봉지 120g" } },
  { name: "샐러드", keys: ["샐러드"], food: { kcal: 120, carbsG: 10, proteinG: 4, fatG: 7, serving: "1접시 150g" } },
  { name: "현미밥", keys: ["현미밥", "현미"], food: { kcal: 300, carbsG: 63, proteinG: 6, fatG: 2, serving: "1공기 210g" } },
  { name: "식빵", keys: ["식빵", "토스트"], food: { kcal: 130, carbsG: 24, proteinG: 4, fatG: 2, serving: "2장 60g" } },
  { name: "오트밀", keys: ["오트밀", "귀리"], food: { kcal: 150, carbsG: 27, proteinG: 5, fatG: 3, serving: "40g" } },
  { name: "아몬드", keys: ["아몬드"], food: { kcal: 170, carbsG: 6, proteinG: 6, fatG: 15, serving: "28g" } },
  { name: "단백질 쉐이크", keys: ["쉐이크", "프로틴"], food: { kcal: 130, carbsG: 5, proteinG: 24, fatG: 2, serving: "1스쿱 35g" } },
  { name: "소고기 구이", keys: ["소고기", "스테이크"], food: { kcal: 280, carbsG: 0, proteinG: 26, fatG: 19, serving: "150g" } },
];

const QTY: Record<string, number> = {
  한: 1, 한개: 1, 하나: 1, 한공기: 1, 한팩: 1, 한봉지: 1,
  두: 2, 두개: 2, 둘: 2, 두공기: 2, 두팩: 2,
  세: 3, 세개: 3, 셋: 3,
  네: 4, 네개: 4,
  반: 0.5,
};

/** "계란 2개", "햇반 한공기", "닭가슴살 1팩" 같은 구절에서 수량 추출 */
function findQty(segment: string): number {
  const num = segment.match(/(\d+(?:\.\d+)?)\s*(개|공기|팩|봉지|인분|장|컵|스쿱|g|ml)?/);
  if (num) return Number(num[1]);
  for (const [word, n] of Object.entries(QTY)) {
    if (segment.includes(word)) return n;
  }
  return 1;
}

export interface LocalItem {
  name: string;
  amount: string;
  kcal: number;
  carbsG: number;
  proteinG: number;
  fatG: number;
  source: "local";
}

/** 입력을 쉼표, 그리고, 랑, 와, 에 등으로 나눠 음식 사전과 매칭 */
export function parseLocal(text: string): LocalItem[] {
  const segments = text
    .split(/[,，\n]|그리고|랑|이랑|와|과|에|및|하고|도|먹었어|먹음/)
    .map((s) => s.trim())
    .filter(Boolean);

  const out: LocalItem[] = [];
  for (const seg of segments) {
    const hit = FOOD_DB.find((f) => f.keys.some((k) => seg.includes(k)));
    if (!hit) continue;
    const qty = findQty(seg);
    const f = hit.food;
    out.push({
      name: hit.name,
      amount: `${qty}회분 (${f.serving} 기준)`,
      kcal: Math.round(f.kcal * qty),
      carbsG: Math.round(f.carbsG * qty),
      proteinG: Math.round(f.proteinG * qty),
      fatG: Math.round(f.fatG * qty),
      source: "local",
    });
  }
  return out;
}
