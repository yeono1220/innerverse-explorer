// 공유 카드 이미지 (인스타 피드 4:5 · 스토리 9:16). 3D 장면을 찍은 그림 + 관계 3줄 + 주민 칩.
// 대화 원문은 들어가지 않는다. ctx.roundRect 대신 roundRectPath (옛 사파리).
import { roundRectPath } from "@/lib/canvas";
import { FONT } from "./ui";

export type CardFormat = "feed" | "story";
export const CARD_SIZE: Record<CardFormat, readonly [number, number]> = { feed: [1080, 1350], story: [1080, 1920] };

export interface CardInput {
  format: CardFormat;
  shot: CanvasImageSource & { width: number; height: number };
  title: string;
  subtitle: string;
  vibeLine: string;
  relations: { icon: string; title: string; who: string }[];
  residents: { icon: string; name: string; species: string }[];
  footer: string;
}

function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxW: number): number {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (s > 18 && ctx.measureText(text).width > maxW) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
  return s;
}

export function drawShareCard(ctx: CanvasRenderingContext2D, input: CardInput): void {
  const [W, H] = CARD_SIZE[input.format];
  const story = input.format === "story";
  const g = ctx.createLinearGradient(0, 0, W * 0.3, H);
  g.addColorStop(0, "#14102b");
  g.addColorStop(1, "#231a4d");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // 별 점점
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  for (let i = 0; i < 70; i++) ctx.fillRect(rnd() * W, rnd() * H, rnd() < 0.2 ? 3 : 2, rnd() < 0.2 ? 3 : 2);

  const M = 60;
  let y = story ? 120 : 76;
  ctx.textBaseline = "top";
  ctx.fillStyle = "#a99cff";
  ctx.font = `800 28px ${FONT}`;
  ctx.fillText("INNERVERSE · 관계 마을", M, y);
  y += 48;
  ctx.fillStyle = "#ffffff";
  const ts = fitText(ctx, input.title, 800, story ? 74 : 64, W - M * 2);
  ctx.fillText(input.title, M, y);
  y += ts + 16;
  ctx.fillStyle = "#cfc8f5";
  ctx.font = `600 30px ${FONT}`;
  ctx.fillText(input.subtitle, M, y);
  y += 54;

  // 3D 장면 (cover)
  const imgH = story ? 860 : 520;
  const box = { x: M - 6, y, w: W - (M - 6) * 2, h: imgH };
  ctx.save();
  roundRectPath(ctx, box.x, box.y, box.w, box.h, 40);
  ctx.clip();
  ctx.fillStyle = "#0d0b1c";
  ctx.fillRect(box.x, box.y, box.w, box.h);
  const sw = input.shot.width;
  const sh = input.shot.height;
  const k = Math.max(box.w / sw, box.h / sh);
  const dw = sw * k;
  const dh = sh * k;
  ctx.drawImage(input.shot, box.x + (box.w - dw) / 2, box.y + (box.h - dh) / 2, dw, dh);
  const fade = ctx.createLinearGradient(0, box.y + box.h - 120, 0, box.y + box.h);
  fade.addColorStop(0, "rgba(13,11,28,0)");
  fade.addColorStop(1, "rgba(13,11,28,0.75)");
  ctx.fillStyle = fade;
  ctx.fillRect(box.x, box.y + box.h - 120, box.w, 120);
  ctx.fillStyle = "#ffe9a8";
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText(input.vibeLine, box.x + 34, box.y + box.h - 58);
  ctx.restore();
  y += imgH + (story ? 50 : 30);

  // 관계 3줄
  for (const r of input.relations.slice(0, 3)) {
    roundRectPath(ctx, M - 6, y, W - (M - 6) * 2, story ? 96 : 76, 26);
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `400 ${story ? 44 : 38}px ${FONT}`;
    ctx.fillText(r.icon, M + 22, y + (story ? 22 : 16));
    ctx.font = `800 ${story ? 36 : 31}px ${FONT}`;
    ctx.fillText(r.title, M + 92, y + (story ? 27 : 20));
    const tw = ctx.measureText(r.title).width;
    ctx.fillStyle = "#cfc8f5";
    fitText(ctx, r.who, 600, story ? 34 : 30, W - M * 2 - 140 - tw);
    ctx.fillText(r.who, M + 92 + tw + 22, y + (story ? 29 : 22));
    y += story ? 112 : 88;
  }

  // 주민 칩
  y += story ? 20 : 10;
  let x = M - 6;
  const chipH = story ? 64 : 56;
  for (const p of input.residents.slice(0, story ? 12 : 9)) {
    ctx.font = `700 ${story ? 28 : 25}px ${FONT}`;
    const label = `${p.icon} ${p.name}`;
    const w = ctx.measureText(label).width + 36;
    if (x + w > W - M + 6) {
      x = M - 6;
      y += chipH + 12;
    }
    if (y + chipH > H - (story ? 170 : 110)) break;
    roundRectPath(ctx, x, y, w, chipH, chipH / 2);
    ctx.fillStyle = "rgba(139,127,240,0.28)";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(label, x + 18, y + (chipH - (story ? 28 : 25)) / 2);
    x += w + 12;
  }

  // 아래 안내
  ctx.fillStyle = "#a99cff";
  ctx.font = `700 ${story ? 32 : 28}px ${FONT}`;
  const fy = H - (story ? 120 : 70);
  ctx.fillText(input.footer, M, fy);
}

/** 캔버스는 글꼴을 스스로 받지 않는다 — 웹 글꼴이 있는 화면(일기 앱 안)에서는 그리기 전에 받아 둔다. 느리면 2.5초 뒤 그냥 그린다.
 *  마을 사이트는 시스템 글꼴이라 받을 게 없어 바로 끝난다. (글자 묶음별 웹 글꼴은 쓰지 않는다: 이름에 든 글자가 글꼴 서버에 드러나므로) */
export async function loadCardFonts(input: CardInput): Promise<void> {
  const fonts = typeof document !== "undefined" ? document.fonts : undefined;
  if (!fonts?.load) return;
  const text = ["INNERVERSE · 관계 마을", input.title, input.subtitle, input.vibeLine, input.footer, ...input.relations.flatMap((r) => [r.icon, r.title, r.who]), ...input.residents.flatMap((r) => [r.name, r.species])].join(" ");
  const all = Promise.all([400, 600, 700, 800].map((w) => fonts.load(`${w} 32px ${FONT}`, text)));
  await Promise.race([all, new Promise((r) => setTimeout(r, 2500))]).catch(() => undefined);
}

export async function renderShareCard(input: CardInput): Promise<Blob> {
  const [W, H] = CARD_SIZE[input.format];
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("canvas");
  await loadCardFonts(input);
  drawShareCard(ctx, input);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/png"));
}
