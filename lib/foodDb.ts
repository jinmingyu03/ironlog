/**
 * 기본 식단 파서 (내장 식품 사전 기반)
 * - 문장 전체에서 음식 키워드를 찾고, 바로 뒤의 수량과 단위를 읽습니다.
 * - 구분자가 없어도 "식빵 1조각 땅콩버터 2티스푼 우유 300g"처럼 나열된 문장을 분리합니다.
 * - 영양값은 100g(ml) 기준 대략적인 추정치입니다. 결과 화면에서 수정할 수 있습니다.
 */

export interface Nutri {
  kcal: number;
  carbsG: number;
  proteinG: number;
  fatG: number;
}

export interface FoodDef {
  name: string;
  keys: string[];
  per100: Nutri;
  /** 단위별 그램 환산 */
  units: Record<string, number>;
  defaultUnit: string;
}

export const FOOD_DB: FoodDef[] = [
  { name: "통곡물 식빵", keys: ["통곡물 식빵", "통곡물식빵", "통밀 식빵", "식빵"], per100: { kcal: 250, carbsG: 45, proteinG: 9, fatG: 4 }, units: { 조각: 30, 장: 30 }, defaultUnit: "조각" },
  { name: "땅콩버터", keys: ["땅콩버터", "피넛버터"], per100: { kcal: 590, carbsG: 20, proteinG: 25, fatG: 50 }, units: { 큰술: 16, 티스푼: 5, 스푼: 5 }, defaultUnit: "큰술" },
  { name: "저지방 우유", keys: ["저지방 우유", "저지방우유"], per100: { kcal: 46, carbsG: 4.8, proteinG: 3.4, fatG: 1.5 }, units: { 컵: 200, 잔: 200 }, defaultUnit: "ml" },
  { name: "우유", keys: ["우유"], per100: { kcal: 61, carbsG: 4.8, proteinG: 3.2, fatG: 3.3 }, units: { 컵: 200, 잔: 200 }, defaultUnit: "ml" },
  { name: "웨이 프로틴", keys: ["웨이프로틴", "웨이 프로틴", "프로틴 가루", "프로틴가루", "프로틴 파우더", "프로틴", "단백질 쉐이크", "쉐이크"], per100: { kcal: 400, carbsG: 10, proteinG: 80, fatG: 5 }, units: { 스쿱: 30, 스푼: 30 }, defaultUnit: "스쿱" },
  { name: "계란", keys: ["계란", "달걀", "에그"], per100: { kcal: 143, carbsG: 0.6, proteinG: 12.6, fatG: 9.5 }, units: { 개: 50 }, defaultUnit: "개" },
  { name: "흰쌀밥", keys: ["햇반", "공기밥", "흰쌀밥", "쌀밥"], per100: { kcal: 143, carbsG: 31, proteinG: 2.5, fatG: 0.2 }, units: { 공기: 210 }, defaultUnit: "공기" },
  { name: "현미밥", keys: ["현미밥", "잡곡밥"], per100: { kcal: 150, carbsG: 32, proteinG: 2.7, fatG: 1 }, units: { 공기: 210 }, defaultUnit: "공기" },
  { name: "닭가슴살", keys: ["닭가슴살", "닭가슴쌀", "가슴살"], per100: { kcal: 110, carbsG: 0.5, proteinG: 23, fatG: 1.5 }, units: { 팩: 100, 개: 100 }, defaultUnit: "팩" },
  { name: "고구마", keys: ["고구마"], per100: { kcal: 130, carbsG: 30, proteinG: 1.2, fatG: 0.1 }, units: { 개: 130 }, defaultUnit: "개" },
  { name: "바나나", keys: ["바나나"], per100: { kcal: 95, carbsG: 23, proteinG: 1.1, fatG: 0.3 }, units: { 개: 110 }, defaultUnit: "개" },
  { name: "그릭요거트", keys: ["그릭요거트", "요거트", "요구르트"], per100: { kcal: 100, carbsG: 6, proteinG: 10, fatG: 3 }, units: { 개: 100, 컵: 150 }, defaultUnit: "개" },
  { name: "두부", keys: ["두부"], per100: { kcal: 90, carbsG: 3, proteinG: 9, fatG: 5 }, units: { 모: 300 }, defaultUnit: "g" },
  { name: "오트밀", keys: ["오트밀", "귀리"], per100: { kcal: 380, carbsG: 67, proteinG: 13, fatG: 7 }, units: { 컵: 80, 인분: 40 }, defaultUnit: "인분" },
  { name: "아몬드", keys: ["아몬드"], per100: { kcal: 600, carbsG: 22, proteinG: 21, fatG: 50 }, units: { 줌: 28, 개: 1.2 }, defaultUnit: "줌" },
  { name: "제육볶음", keys: ["제육볶음", "제육"], per100: { kcal: 210, carbsG: 6, proteinG: 10, fatG: 15 }, units: { 인분: 250 }, defaultUnit: "인분" },
  { name: "김치찌개", keys: ["김치찌개"], per100: { kcal: 60, carbsG: 3, proteinG: 4, fatG: 3.5 }, units: { 인분: 400 }, defaultUnit: "인분" },
  { name: "라면", keys: ["라면"], per100: { kcal: 420, carbsG: 60, proteinG: 9, fatG: 16 }, units: { 봉지: 120 }, defaultUnit: "봉지" },
  { name: "샐러드", keys: ["샐러드"], per100: { kcal: 80, carbsG: 7, proteinG: 3, fatG: 5 }, units: { 접시: 150, 그릇: 150 }, defaultUnit: "접시" },
  { name: "소고기", keys: ["소고기", "스테이크"], per100: { kcal: 250, carbsG: 0, proteinG: 26, fatG: 16 }, units: { 인분: 150 }, defaultUnit: "인분" },
];

const KOREAN_NUM: Record<string, number> = {
  한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 네: 4, 넷: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10, 반: 0.5,
};

const UNIT_GRAM_FALLBACK: Record<string, number> = {
  큰술: 15, 티스푼: 5, 스푼: 5, 스쿱: 30, g: 1, ml: 1,
};

interface Hit {
  def: FoodDef;
  start: number;
  end: number;
}

/** 긴 키워드부터 매칭하고 겹치는 구간은 건너뜀 */
function findHits(text: string): Hit[] {
  const candidates: { def: FoodDef; key: string; idx: number }[] = [];
  for (const def of FOOD_DB) {
    for (const key of def.keys) {
      let idx = text.indexOf(key);
      while (idx !== -1) {
        candidates.push({ def, key, idx });
        idx = text.indexOf(key, idx + key.length);
      }
    }
  }
  candidates.sort((a, b) => b.key.length - a.key.length || a.idx - b.idx);

  const taken: Hit[] = [];
  for (const c of candidates) {
    const start = c.idx;
    const end = c.idx + c.key.length;
    if (taken.some((t) => start < t.end && end > t.start)) continue;
    taken.push({ def: c.def, start, end });
  }
  return taken.sort((a, b) => a.start - b.start);
}

/** 음식 키워드 뒤, 다음 음식 전까지에서 수량과 단위를 읽음 */
function readQuantity(segment: string, def: FoodDef): { qty: number; unit: string } {
  const numMatch = segment.match(/(\d+(?:\.\d+)?)\s*(조각|장|큰술|티스푼|스푼|스쿱|공기|개|컵|잔|팩|인분|봉지|접시|그릇|모|줌|g|ml|그램|밀리)?/);
  if (numMatch) {
    const unit = numMatch[2] ?? def.defaultUnit;
    return { qty: Number(numMatch[1]), unit: unit === "그램" ? "g" : unit === "밀리" ? "ml" : unit };
  }
  for (const [word, n] of Object.entries(KOREAN_NUM)) {
    const m = segment.match(new RegExp(`${word}\\s*(조각|장|큰술|티스푼|스푼|스쿱|공기|개|컵|잔|팩|인분|봉지|접시|그릇|모|줌)?`));
    if (m) return { qty: n, unit: m[1] ?? def.defaultUnit };
  }
  return { qty: 1, unit: def.defaultUnit };
}

function gramsOf(def: FoodDef, qty: number, unit: string): number {
  if (unit === "g" || unit === "ml") return qty;
  const g = def.units[unit] ?? UNIT_GRAM_FALLBACK[unit];
  return g ? qty * g : qty * (def.units[def.defaultUnit] ?? 100);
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

export function parseLocal(text: string): LocalItem[] {
  const hits = findHits(text);
  const out: LocalItem[] = [];
  let prevDef: FoodDef | null = null;

  hits.forEach((h, i) => {
    const nextStart = i + 1 < hits.length ? hits[i + 1].start : text.length;
    const after = text.slice(h.end, nextStart);
    const hasNumber = /\d/.test(after) || Object.keys(KOREAN_NUM).some((w) => after.includes(w));

    // 같은 제품의 별칭이 연속으로 잡히고(예: "프로틴 가루 2스쿱 웨이프로틴") 뒤 항목에 수량이 없으면 중복으로 보고 합침
    if (prevDef === h.def && !hasNumber) return;

    const { qty, unit } = readQuantity(after, h.def);
    const grams = gramsOf(h.def, qty, unit);
    const r = grams / 100;
    const n = h.def.per100;
    out.push({
      name: h.def.name,
      amount: `${qty}${unit} (약 ${Math.round(grams)}g)`,
      kcal: Math.round(n.kcal * r),
      carbsG: Math.round(n.carbsG * r),
      proteinG: Math.round(n.proteinG * r),
      fatG: Math.round(n.fatG * r),
      source: "local",
    });
    prevDef = h.def;
  });
  return out;
}
