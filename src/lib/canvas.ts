// 캔버스 2D 도우미.
// ctx.roundRect 는 Safari 16 미만에 없어서, 쓰면 그 브라우저에서 TypeError 로 3D 이름표가 통째로 깨진다.
// 대신 arcTo 로 같은 모양의 경로를 만든다 (모든 브라우저 지원).
export function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
