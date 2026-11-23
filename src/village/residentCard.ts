// 주민 1명 카드 (스토리 9:16): "나는 깔깔버섯 — 이 방 웃음 담당". 방 사람마다 자기 카드를 올리게 하는 장치.
// 담기는 것: 생명체 종류·담당·숫자 통계·(가린) 이름·3D 모습. 실제 대사(인용)는 넣지 않는다 — 입력 자체에 자리가 없다.
// 인스타 스토리 위·아래 가림 영역(프로필 줄·답장 칸)을 피해 중요한 글은 가운데에 둔다.
import { roundRectPath } from "@/lib/canvas";
import type { RoleId, VillageModel } from "./analyze";
import { ACCESSORY_NAME, DUTY, SPECIES, fmt, villageName } from "./copy";
import { FONT } from "./ui";

export const RESIDENT_CARD_SIZE = [1080, 1920] as const;

type Img = CanvasImageSource & { width: number; height: number };

export interface ResidentCardInput {
  /** 뒤 배경: 마을 3D 장면 한 장 (어둡게 깔린다). 없으면 색 배경만 */
  shot: Img | null;
  /** 앞: 그 주민 생명체만 따로 그린 투명 배경 초상 (portrait.ts). 없으면 마을 장면을 그대로 보여 준다 */
  portrait: Img | null;
  hue: number;
  icon: string;
  species: string;
  /** "이 방 웃음 담당" */
  duty: string;
  tag: string;
  desc: string;
  /** 이름 칩: "민* · 우리 마을" */
  who: string;
  badge: string | null;
  stats: { value: string; label: string }[];
  footer: string;
}

/** 종마다 대표 숫자 하나 (없으면 1분 안 답장) */
function signature(role: RoleId, n: VillageModel["residents"][number]["nums"]): { value: string; label: string } | null {
  const pct = (v: number, label: string) => (v > 0 ? { value: `${Math.round(v)}%`, label } : null);
  const pick: Partial<Record<RoleId, () => { value: string; label: string } | null>> = {
    laugher: () => pct(n.laughPct, "웃음(ㅋㅋ) 비율"),
    nightowl: () => pct(n.nightPct, "새벽 메시지"),
    replier: () => pct(n.quickPct, "1분 안에 답장"),
    asker: () => pct(n.questionPct, "질문 비율"),
    sharer: () => pct(n.mediaPct, "사진·링크"),
    emoji: () => pct(n.emojiPct, "이모지"),
    starter: () => pct(n.startPct, "대화 먼저 열기"),
    writer: () => (n.avgLen > 0 ? { value: `${Math.round(n.avgLen)}자`, label: "한 번에 평균" } : null),
  };
  return pick[role]?.() ?? (n.quickPct >= 0 ? pct(n.quickPct, "1분 안에 답장") : null);
}

/**
 * 카드에 들어갈 글을 만든다. names 는 화면에 쓸 이름(가린 이름이면 가린 대로).
 * hideTitle 이면 방 이름 대신 "우리 마을". 대사·메시지 내용은 받지도 않는다.
 */
export function residentCardInput(
  model: VillageModel,
  i: number,
  names: string[],
  opts: { shot: Img | null; portrait?: Img | null; hideTitle: boolean; host: string; loner?: boolean },
): ResidentCardInput {
  const r = model.residents[i];
  const sp = SPECIES[r.role];
  const sig = signature(r.role, r.nums);
  const stats = [
    ...(sig ? [sig] : []),
    { value: fmt(r.nums.msgs), label: "보낸 메시지" },
    { value: `${Math.max(1, Math.round(r.share * 100))}%`, label: "이 방 대화 중 내 몫" },
  ];
  const second = r.second ? `${ACCESSORY_NAME[r.second]} 소품 · ${SPECIES[r.second].trait}도 잘해요` : null;
  return {
    shot: opts.shot,
    portrait: opts.portrait ?? null,
    hue: r.hue,
    icon: sp.icon,
    species: sp.name,
    duty: `이 방 ${DUTY[r.role]} 담당`,
    tag: sp.tag,
    desc: second ?? sp.desc,
    who: `${names[i] ?? "?"} · ${villageName(model, opts.hideTitle)}`,
    badge: opts.loner ? "🦗 혼잣말 장인" : null,
    stats,
    footer: `대화만 주면 마을이 생겨요 · ${opts.host}/village`,
  };
}

function fit(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxW: number, min = 20): number {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (s > min && ctx.measureText(text).width > maxW) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
  return s;
}

function centered(ctx: CanvasRenderingContext2D, text: string, y: number, W: number) {
  ctx.fillText(text, (W - ctx.measureText(text).width) / 2, y);
}

export function drawResidentCard(ctx: CanvasRenderingContext2D, c: ResidentCardInput): void {
  const [W, H] = RESIDENT_CARD_SIZE;
  const h = ((c.hue % 360) + 360) % 360;
  const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
  g.addColorStop(0, `hsl(${h}, 42%, 20%)`);
  g.addColorStop(0.55, "#1a1438");
  g.addColorStop(1, "#120e27");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  for (let k = 0; k < 80; k++) ctx.fillRect(rnd() * W, rnd() * H, rnd() < 0.2 ? 3 : 2, rnd() < 0.2 ? 3 : 2);

  const M = 60;
  ctx.textBaseline = "top";

  // 머리글 (스토리 위쪽 프로필 줄 아래부터)
  ctx.fillStyle = "#a99cff";
  ctx.font = `800 28px ${FONT}`;
  centered(ctx, "INNERVERSE · 관계 마을", 196, W);
  ctx.fillStyle = "#e8e3ff";
  ctx.font = `600 46px ${FONT}`;
  centered(ctx, "나는", 252, W);
  ctx.fillStyle = "#ffffff";
  const title = `${c.icon} ${c.species}`;
  fit(ctx, title, 800, 116, W - M * 2, 60);
  centered(ctx, title, 312, W);
  ctx.fillStyle = "#ffe9a8";
  fit(ctx, `— ${c.duty}`, 800, 58, W - M * 2, 32);
  centered(ctx, `— ${c.duty}`, 446, W);

  // 3D 모습: 뒤엔 어둡게 깐 마을, 앞엔 주민 초상
  const box = { x: M, y: 540, w: W - M * 2, h: 800 };
  const cover = (img: Img) => {
    const k = Math.max(box.w / img.width, box.h / img.height);
    ctx.drawImage(img, box.x + (box.w - img.width * k) / 2, box.y + (box.h - img.height * k) / 2, img.width * k, img.height * k);
  };
  ctx.save();
  roundRectPath(ctx, box.x, box.y, box.w, box.h, 48);
  ctx.clip();
  ctx.fillStyle = `hsl(${h}, 30%, 16%)`;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  if (c.shot) cover(c.shot);
  if (c.portrait) {
    // 마을은 뒤로 물러나게 어둡게, 주민 뒤엔 은은한 빛, 발밑엔 그림자
    ctx.fillStyle = c.shot ? "rgba(14,11,32,0.58)" : "rgba(0,0,0,0)";
    ctx.fillRect(box.x, box.y, box.w, box.h);
    const cx = box.x + box.w / 2;
    const glow = ctx.createRadialGradient(cx, box.y + box.h * 0.48, 10, cx, box.y + box.h * 0.48, box.w * 0.48);
    glow.addColorStop(0, `hsla(${h}, 70%, 75%, 0.42)`);
    glow.addColorStop(1, `hsla(${h}, 70%, 60%, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.save();
    ctx.translate(cx, box.y + box.h * 0.83);
    ctx.scale(1, 0.22);
    const sh = ctx.createRadialGradient(0, 0, 0, 0, 0, box.w * 0.3);
    sh.addColorStop(0, "rgba(0,0,0,0.5)");
    sh.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.arc(0, 0, box.w * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    cover(c.portrait);
  }
  const fade = ctx.createLinearGradient(0, box.y + box.h - 160, 0, box.y + box.h);
  fade.addColorStop(0, "rgba(13,11,28,0)");
  fade.addColorStop(1, "rgba(13,11,28,0.8)");
  ctx.fillStyle = fade;
  ctx.fillRect(box.x, box.y + box.h - 160, box.w, 160);
  // 이름 칩
  ctx.font = `700 34px ${FONT}`;
  fit(ctx, c.who, 700, 34, box.w - 100, 22);
  const cw = ctx.measureText(c.who).width + 48;
  roundRectPath(ctx, box.x + 30, box.y + box.h - 96, cw, 64, 32);
  ctx.fillStyle = "rgba(20,16,43,0.72)";
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(c.who, box.x + 54, box.y + box.h - 96 + 15);
  // 혼잣말 장인 같은 배지
  if (c.badge) {
    ctx.font = `800 32px ${FONT}`;
    const bw = ctx.measureText(c.badge).width + 44;
    roundRectPath(ctx, box.x + 30, box.y + 30, bw, 60, 30);
    ctx.fillStyle = "rgba(255,233,168,0.92)";
    ctx.fill();
    ctx.fillStyle = "#2a2140";
    ctx.fillText(c.badge, box.x + 52, box.y + 44);
  }
  ctx.restore();

  // 종 설명
  ctx.fillStyle = "#ffffff";
  fit(ctx, c.tag, 800, 40, W - M * 2, 24);
  centered(ctx, c.tag, 1374, W);
  ctx.fillStyle = "#cfc8f5";
  fit(ctx, c.desc, 600, 32, W - M * 2, 20);
  centered(ctx, c.desc, 1428, W);

  // 숫자 타일
  const stats = c.stats.slice(0, 3);
  const gap = 16;
  const tw = (W - M * 2 - gap * (stats.length - 1)) / Math.max(1, stats.length);
  stats.forEach((s, j) => {
    const x = M + j * (tw + gap);
    roundRectPath(ctx, x, 1496, tw, 164, 28);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    fit(ctx, s.value, 800, 62, tw - 32, 30);
    ctx.fillText(s.value, x + (tw - ctx.measureText(s.value).width) / 2, 1520);
    ctx.fillStyle = "#cfc8f5";
    fit(ctx, s.label, 600, 26, tw - 28, 16);
    ctx.fillText(s.label, x + (tw - ctx.measureText(s.label).width) / 2, 1606);
  });

  // 받은 사람에게 묻는 한 줄 + 주소
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 44px ${FONT}`;
  centered(ctx, "너는 무슨 생명체?", 1704, W);
  ctx.fillStyle = "#a99cff";
  fit(ctx, c.footer, 700, 30, W - M * 2, 20);
  centered(ctx, c.footer, 1764, W);
}

export async function renderResidentCard(c: ResidentCardInput): Promise<Blob> {
  const [W, H] = RESIDENT_CARD_SIZE;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  if (!ctx) throw new Error("canvas");
  const fonts = typeof document !== "undefined" ? document.fonts : undefined;
  if (fonts?.load) {
    const text = [c.species, c.duty, c.tag, c.desc, c.who, c.footer, "너는 무슨 생명체? 나는"].join(" ");
    await Promise.race([Promise.all([600, 700, 800].map((w) => fonts.load(`${w} 32px ${FONT}`, text))), new Promise((r) => setTimeout(r, 2500))]).catch(() => undefined);
  }
  drawResidentCard(ctx, c);
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/png"));
}
