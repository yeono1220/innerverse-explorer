// 마을 배치: 가까운 사이일수록 집이 가깝게 (힘-방향 배치, 결정적).
// 가운데는 광장, 집은 광장을 바라본다. 길은 가까운 사이에만 낸다(굵기 = 가까움).
import { makeRng } from "@/specimen/rng";
import type { Bond } from "./analyze";

export interface P2 {
  x: number;
  z: number;
}

export const PLAZA_R = 1.05;
export const HOUSE_GAP = 1.15;

/** 집이 놓이는 고리 반지름 (광장 둘레) */
export function ringRadius(n: number): number {
  return PLAZA_R + 0.9 + Math.max(1, n) * 0.06;
}

/** 섬 반지름 = 집 고리 + 숲 한 겹 */
export function villageRadius(n: number): number {
  return Math.max(2.9, ringRadius(n) + 1.35);
}

/** 집 자리 (집 중심). 같은 입력 → 같은 배치. */
export function villageLayout(n: number, bonds: Bond[], seed: number): P2[] {
  if (n <= 0) return [];
  const R = villageRadius(n);
  const ring = ringRadius(n);
  const w = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (const b of bonds) {
    w[b.a][b.b] = b.w;
    w[b.b][b.a] = b.w;
  }

  // 처음 순서: 가장 가까운 사이를 이웃으로 잇는 사슬 → 원 위에 놓는다
  const order: number[] = [];
  const left = new Set(Array.from({ length: n }, (_, i) => i));
  let cur = bonds.length ? bonds[0].a : 0;
  while (left.size) {
    left.delete(cur);
    order.push(cur);
    let next = -1;
    let best = -1;
    for (const j of left) {
      if (w[cur][j] > best) {
        best = w[cur][j];
        next = j;
      }
    }
    if (next < 0) break;
    cur = next;
  }
  const rng = makeRng(seed ^ 0x5bd1e995);
  const p: P2[] = new Array(n);
  order.forEach((i, k) => {
    const a = (k / n) * Math.PI * 2 + rng.range(-0.08, 0.08);
    p[i] = { x: Math.sin(a) * ring, z: Math.cos(a) * ring };
  });
  if (n === 1) return [{ x: 0, z: ring }];

  // 힘-방향: 모두 서로 밀고, 가까운 사이는 당긴다. 광장 안·섬 밖으로는 못 나간다.
  const k = HOUSE_GAP * 1.15;
  const outer = R - 0.75;
  const inner = PLAZA_R + 0.55;
  for (let it = 0; it < 320; it++) {
    const temp = 0.12 * (1 - it / 320) + 0.01;
    const f: P2[] = p.map(() => ({ x: 0, z: 0 }));
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        let dx = p[i].x - p[j].x;
        let dz = p[i].z - p[j].z;
        let d = Math.hypot(dx, dz);
        if (d < 1e-4) {
          dx = rng.range(-1, 1) * 1e-3;
          dz = rng.range(-1, 1) * 1e-3;
          d = Math.hypot(dx, dz);
        }
        const rep = (k * k) / d;
        const att = w[i][j] > 0.12 ? (w[i][j] * d * d) / k : 0;
        const mag = (rep - att) / d;
        f[i].x += dx * mag;
        f[i].z += dz * mag;
        f[j].x -= dx * mag;
        f[j].z -= dz * mag;
      }
    for (let i = 0; i < n; i++) {
      const r = Math.hypot(p[i].x, p[i].z) || 1e-4;
      // 고리 쪽으로 살짝 당겨 마을이 퍼지지 않게
      f[i].x += (-p[i].x / r) * (r - ring) * 0.35;
      f[i].z += (-p[i].z / r) * (r - ring) * 0.35;
      const len = Math.hypot(f[i].x, f[i].z);
      const step = Math.min(len, temp * 4);
      if (len > 1e-9) {
        p[i].x += (f[i].x / len) * step;
        p[i].z += (f[i].z / len) * step;
      }
      clampRing(p[i], inner, outer);
    }
  }

  // 마무리: 겹치는 집 떼어 놓기
  for (let it = 0; it < 80; it++) {
    let moved = false;
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const dx = p[i].x - p[j].x;
        const dz = p[i].z - p[j].z;
        const d = Math.hypot(dx, dz) || 1e-4;
        if (d < HOUSE_GAP) {
          const push = (HOUSE_GAP - d) / 2 + 1e-3;
          p[i].x += (dx / d) * push;
          p[i].z += (dz / d) * push;
          p[j].x -= (dx / d) * push;
          p[j].z -= (dz / d) * push;
          moved = true;
        }
      }
    p.forEach((q) => clampRing(q, inner, outer));
    if (!moved) break;
  }

  // 가장 가까운 두 집이 카메라 쪽(+z)에 오도록 돌린다
  if (bonds.length) {
    const a = p[bonds[0].a];
    const b = p[bonds[0].b];
    const ang = Math.atan2((a.x + b.x) / 2, (a.z + b.z) / 2);
    const c = Math.cos(-ang);
    const s = Math.sin(-ang);
    for (const q of p) {
      const x = q.x * c + q.z * s;
      const z = -q.x * s + q.z * c;
      q.x = x;
      q.z = z;
    }
  }
  return p.map((q) => ({ x: Math.round(q.x * 1000) / 1000, z: Math.round(q.z * 1000) / 1000 }));
}

function clampRing(q: P2, inner: number, outer: number): void {
  const r = Math.hypot(q.x, q.z) || 1e-4;
  if (r < inner) {
    q.x *= inner / r;
    q.z *= inner / r;
  } else if (r > outer) {
    q.x *= outer / r;
    q.z *= outer / r;
  }
}

/** 집이 광장을 바라보는 방향 (문이 +z 인 집을 이만큼 돌린다) */
export function facePlaza(p: P2): number {
  return Math.atan2(-p.x, -p.z);
}

/** 집 문 앞 (광장 쪽으로 d 만큼) */
export function doorOf(p: P2, d = 0.48): P2 {
  const r = Math.hypot(p.x, p.z) || 1;
  return { x: p.x - (p.x / r) * d, z: p.z - (p.z / r) * d };
}

export interface PathSpec {
  a: number;
  b: number;
  w: number;
  /** 문 앞 a → 문 앞 b 를 잇는 굽은 길 (걷는 경로도 이것) */
  pts: P2[];
}

/** 길을 낼 사이: 각자 가장 가까운 2명 + 전체 상위 몇 쌍 (w 가 너무 약하면 뺀다) */
export function choosePaths(n: number, bonds: Bond[], pos: P2[]): PathSpec[] {
  const keep = new Map<string, Bond>();
  const k = (b: Bond) => `${b.a}-${b.b}`;
  for (let i = 0; i < n; i++) {
    bonds
      .filter((b) => (b.a === i || b.b === i) && b.w >= 0.18)
      .slice(0, 2)
      .forEach((b) => keep.set(k(b), b));
  }
  bonds
    .filter((b) => b.w >= 0.3)
    .slice(0, n)
    .forEach((b) => keep.set(k(b), b));
  return [...keep.values()]
    .sort((x, y) => y.w - x.w)
    .map((b) => ({ a: b.a, b: b.b, w: b.w, pts: curve(doorOf(pos[b.a]), doorOf(pos[b.b]), b.a * 31 + b.b) }));
}

/** 두 문 앞을 잇는 2차 곡선 — 가운데 광장을 스치듯 안쪽으로 휘되 광장 한가운데는 지나지 않게 */
function curve(a: P2, b: P2, salt: number, seg = 18): P2[] {
  const mx = (a.x + b.x) / 2;
  const mz = (a.z + b.z) / 2;
  let cx = mx * 0.62;
  let cz = mz * 0.62;
  const minR = PLAZA_R + 0.25;
  const r = Math.hypot(cx, cz);
  if (r < minR) {
    // 지름 방향으로 마주 본 두 집: 광장 테두리를 돌아가게 옆으로 민다
    let px = -(b.z - a.z);
    let pz = b.x - a.x;
    const pl = Math.hypot(px, pz) || 1;
    px /= pl;
    pz /= pl;
    const side = salt % 2 ? 1 : -1;
    cx = px * minR * 1.35 * side;
    cz = pz * minR * 1.35 * side;
  }
  const pts: P2[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const u = 1 - t;
    pts.push({ x: u * u * a.x + 2 * u * t * cx + t * t * b.x, z: u * u * a.z + 2 * u * t * cz + t * t * b.z });
  }
  return pts;
}

export function polylineLength(pts: P2[]): number {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  return L;
}

/** 경로 위 거리 s 지점 */
export function pointAt(pts: P2[], s: number): P2 {
  let left = s;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    if (left <= seg || i === pts.length - 1) {
      const t = seg > 0 ? Math.min(1, left / seg) : 0;
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, z: pts[i - 1].z + (pts[i].z - pts[i - 1].z) * t };
    }
    left -= seg;
  }
  return pts[pts.length - 1];
}
