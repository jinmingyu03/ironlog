import type { WeekReport } from "./calc";

/** 주간 요약을 1080x1080 캔버스에 그려 PNG Blob으로 돌려준다. 외부 라이브러리를 쓰지 않는다. */
export async function renderWeekCard(report: WeekReport, goalLabel: string): Promise<Blob> {
  const W = 1080;
  const H = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("캔버스를 만들 수 없습니다.");

  const ACCENT = "#e8833a";
  const FONT = `"Malgun Gothic", "Apple SD Gothic Neo", sans-serif`;

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, W, H);

  // 상단 강조선
  ctx.fillStyle = ACCENT;
  ctx.fillRect(80, 90, 120, 8);

  ctx.fillStyle = "#71717a";
  ctx.font = `36px ${FONT}`;
  ctx.fillText("IRONLOG · WEEKLY", 80, 180);

  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 84px ${FONT}`;
  ctx.fillText("지난 7일 요약", 80, 280);

  ctx.fillStyle = "#a1a1aa";
  ctx.font = `36px ${FONT}`;
  ctx.fillText(`${report.from} ~ ${report.to}`, 80, 340);

  // 목표 라벨은 별도 줄(강조색)에 둔다. 카드 영역(y 480~)과 겹치지 않는 높이다.
  ctx.fillStyle = ACCENT;
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText(goalLabel, 80, 402);

  const v = (n: number | null, unit: string) => (n === null ? "-" : `${n}${unit}`);
  const wc = report.weightChangeKg === null ? "-" : `${report.weightChangeKg > 0 ? "+" : ""}${report.weightChangeKg}kg`;
  const items: { label: string; value: string }[] = [
    { label: "하루 평균 칼로리", value: v(report.avgKcal, " kcal") },
    { label: "하루 평균 단백질", value: v(report.avgProtein, " g") },
    { label: "체중 변화(주간 평균)", value: wc },
    { label: "운동한 날", value: `${report.workoutDays}일` },
    { label: "식단 기록일", value: `${report.mealDays}일` },
    { label: "평균 컨디션", value: v(report.avgCondition, "점") },
  ];

  // 2열 3행 그리드. 카드 높이 160, 세로 간격 20. 맨 위 카드는 y=480에서 시작한다.
  const colX = [80, 560];
  const CARD_W = 440;
  const CARD_H = 160;
  const GAP = 20;
  const TOP = 480;
  items.forEach((it, i) => {
    const x = colX[i % 2];
    const top = TOP + Math.floor(i / 2) * (CARD_H + GAP);
    ctx.fillStyle = "#18181b";
    ctx.fillRect(x, top, CARD_W, CARD_H);
    ctx.fillStyle = "#a1a1aa";
    ctx.font = `30px ${FONT}`;
    ctx.fillText(it.label, x + 30, top + 52);
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold 52px ${FONT}`;
    ctx.fillText(it.value, x + 30, top + 122);
  });

  ctx.fillStyle = "#52525b";
  ctx.font = `28px ${FONT}`;
  ctx.fillText("ironlog-jinmingyu.vercel.app", 80, 1040);

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("이미지 생성 실패"))), "image/png");
  });
}
