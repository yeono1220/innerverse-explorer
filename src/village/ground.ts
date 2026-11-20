// 마을 땅: 떠 있는 섬 + 가운데 광장(분위기별 상징물) + 가까운 사이를 잇는 길 + 나무·꽃·돌.
// 길 굵기 = 가까움, 아주 가까운 세 쌍의 길엔 등불, 약한 사이는 징검돌.
import * as THREE from "three";
import { Assembler, G, col, makeRng, mix, shade, type BuiltParts } from "@/specimen/assembler";
import { EMO_HEX } from "@/specimen/parts";
import { edgeFactor, islandBase } from "@/island/terrain";
import type { VibeId } from "./analyze";
import { PLAZA_R, pointAt, polylineLength, type P2, type PathSpec } from "./layout";

const SAND = "#e9d7a8";
const STONE = "#a7a3b5";

/** 바닥에 눕힌 띠 (길) — 위를 보는 삼각형들 */
function ribbon(pts: P2[], width: number, y: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const nrm: number[] = [];
  const side = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b.x - a.x;
    let dz = b.z - a.z;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    return { lx: p.x - dz * width * 0.5, lz: p.z + dx * width * 0.5, rx: p.x + dz * width * 0.5, rz: p.z - dx * width * 0.5 };
  });
  for (let i = 0; i < pts.length - 1; i++) {
    const s0 = side[i];
    const s1 = side[i + 1];
    // 위에서 봤을 때 반시계 → 법선 +y
    pos.push(s0.lx, y, s0.lz, s0.rx, y, s0.rz, s1.lx, y, s1.lz, s1.lx, y, s1.lz, s0.rx, y, s0.rz, s1.rx, y, s1.rz);
    for (let k = 0; k < 6; k++) nrm.push(0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  return g;
}

function distToPolyline(x: number, z: number, pts: P2[]): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l2 = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    best = Math.min(best, Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)));
  }
  return best;
}

export const pathWidth = (w: number) => 0.05 + 0.13 * w;

/** 광장 상징물 (마을 분위기) */
function landmark(a: Assembler, vibe: VibeId): void {
  const y0 = 0.02;
  const r = a.rng;
  switch (vibe) {
    case "tree": {
      a.add(G.cyl(0.07, 0.1, 0.52, 7), "#7a5a40", [0, y0 + 0.26, 0]);
      const greens = ["#6fae5f", "#80c06a", "#5d9c55"];
      for (let k = 0; k < 5; k++) {
        const ang = k * 1.3;
        a.add(G.ball(0.26 - k * 0.02, 0), greens[k % 3], [Math.sin(ang) * 0.12, y0 + 0.62 + k * 0.05, Math.cos(ang) * 0.12]);
      }
      for (let k = 0; k < 9; k++) a.add(G.ball(0.014, 0), "#fff6a8", [r.range(-0.45, 0.45), y0 + r.range(0.4, 1.0), r.range(-0.45, 0.45)], [0, 0, 0], 1, true);
      for (let k = 0; k < 3; k++) {
        const ang = (k / 3) * Math.PI * 2 + 0.5;
        a.add(G.box(0.3, 0.035, 0.1), "#b3875c", [Math.sin(ang) * 0.6, y0 + 0.12, Math.cos(ang) * 0.6], [0, ang, 0]);
        for (const s of [-1, 1]) a.add(G.box(0.03, 0.1, 0.08), "#7a5a40", [Math.sin(ang) * 0.6 + Math.cos(ang) * s * 0.11, y0 + 0.05, Math.cos(ang) * 0.6 - Math.sin(ang) * s * 0.11], [0, ang, 0]);
      }
      break;
    }
    case "fountain": {
      a.add(G.cyl(0.45, 0.5, 0.14, 16), "#c9c4d6", [0, y0 + 0.07, 0]);
      a.add(G.torus(0.45, 0.04, 4, 24), "#dcd7e6", [0, y0 + 0.14, 0], [Math.PI / 2, 0, 0]);
      a.add(G.cyl(0.42, 0.42, 0.01, 16), "#8fd8ff", [0, y0 + 0.13, 0], [0, 0, 0], 1, true);
      a.add(G.cyl(0.06, 0.08, 0.36, 8), "#dcd7e6", [0, y0 + 0.3, 0]);
      a.add(G.bowl(0.16, 10), "#dcd7e6", [0, y0 + 0.5, 0]);
      a.add(G.cyl(0.15, 0.15, 0.01, 10), "#8fd8ff", [0, y0 + 0.495, 0], [0, 0, 0], 1, true);
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        a.add(G.cone(0.02, 0.12, 4), "#bdeaff", [Math.sin(ang) * 0.2, y0 + 0.42, Math.cos(ang) * 0.2], [Math.cos(ang) * 2.6, 0, -Math.sin(ang) * 2.6], 1, true);
      }
      a.add(G.ball(0.035, 0), "#e8f8ff", [0, y0 + 0.62, 0], [0, 0, 0], 1, true);
      break;
    }
    case "campfire": {
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        a.add(G.rock(1), shade(col(STONE), r.range(-0.08, 0.04)), [Math.sin(ang) * 0.24, y0 + 0.03, Math.cos(ang) * 0.24], [0, ang, 0], [0.07, 0.05, 0.06]);
      }
      for (let k = 0; k < 3; k++) a.add(G.cyl(0.025, 0.025, 0.32, 6), "#7a5a40", [0, y0 + 0.05, 0], [Math.PI / 2, (k * Math.PI) / 3, 0.25]);
      a.add(G.cone(0.12, 0.3, 5), "#ff8a3d", [0, y0 + 0.2, 0], [0, 0.3, 0], 1, true);
      a.add(G.cone(0.08, 0.22, 5), "#ffd25a", [0.02, y0 + 0.2, 0.01], [0, 1.1, 0], 1, true);
      a.add(G.cone(0.045, 0.14, 4), "#fff3b0", [-0.02, y0 + 0.19, -0.01], [0, 0.6, 0], 1, true);
      for (let k = 0; k < 6; k++) a.add(G.ball(0.01, 0), "#ffcf70", [r.range(-0.15, 0.15), y0 + r.range(0.38, 0.75), r.range(-0.15, 0.15)], [0, 0, 0], 1, true);
      for (let k = 0; k < 3; k++) {
        const ang = (k / 3) * Math.PI * 2 + 0.6;
        a.add(G.cyl(0.07, 0.07, 0.36, 7), "#9a7350", [Math.sin(ang) * 0.62, y0 + 0.07, Math.cos(ang) * 0.62], [0, ang, Math.PI / 2]);
      }
      break;
    }
    case "board": {
      for (const s of [-1, 1]) a.add(G.cyl(0.025, 0.03, 0.62, 6), "#7a5a40", [s * 0.36, y0 + 0.31, 0]);
      a.add(G.box(0.78, 0.46, 0.04), "#b3875c", [0, y0 + 0.42, 0]);
      a.add(G.box(0.88, 0.05, 0.12), "#7a5a40", [0, y0 + 0.68, 0], [0.12, 0, 0]);
      const pics = ["#ffd98a", "#ffb0c8", "#a8e0ff", "#c8f0a8", "#e0c8ff", "#ffffff"];
      for (let k = 0; k < 6; k++) {
        const x = -0.26 + (k % 3) * 0.26 + r.range(-0.03, 0.03);
        const y = y0 + (k < 3 ? 0.52 : 0.32) + r.range(-0.02, 0.02);
        a.add(G.box(0.17, 0.13, 0.008), pics[k], [x, y, 0.026], [0, 0, r.range(-0.15, 0.15)], 1, k % 2 === 0);
        a.add(G.ball(0.012, 0), "#ff6f91", [x, y + 0.055, 0.032]);
      }
      a.segment([0.36, y0 + 0.62, 0], [0.5, y0 + 0.72, 0.05], 0.008, 0.008, "#5a4636", 4);
      a.add(G.ball(0.035, 0), "#fff1c4", [0.52, y0 + 0.68, 0.06], [0, 0, 0], 1, true);
      break;
    }
    case "bell": {
      for (const [x, z] of [
        [-0.2, -0.2],
        [0.2, -0.2],
        [-0.2, 0.2],
        [0.2, 0.2],
      ])
        a.add(G.cyl(0.025, 0.03, 0.62, 6), "#8a6a4f", [x, y0 + 0.31, z]);
      a.add(G.cone(0.42, 0.26, 4), "#c86a5a", [0, y0 + 0.75, 0], [0, Math.PI / 4, 0]);
      a.add(G.bowl(0.12, 10), "#ffcf5a", [0, y0 + 0.52, 0], [Math.PI, 0, 0], 1, true);
      a.add(G.ball(0.025, 0), "#a9772f", [0, y0 + 0.42, 0]);
      a.add(G.box(0.5, 0.04, 0.5), "#8a6a4f", [0, y0 + 0.62, 0]);
      break;
    }
  }
}

/** 광장 오락기 — 대화방의 게임·알림 봇은 주민이 아니라 이걸로 남는다 */
function arcade(a: Assembler, x: number, z: number): void {
  a.within([x, 0.02, z], [0, -0.35, 0], 1, () => {
    a.add(G.box(0.22, 0.42, 0.2), "#4b3fa3", [0, 0.21, 0]);
    a.add(G.box(0.25, 0.06, 0.23), "#6a5ad8", [0, 0.45, 0]);
    a.add(G.box(0.17, 0.12, 0.01), "#7cf2d0", [0, 0.32, 0.102], [-0.12, 0, 0], 1, true);
    a.add(G.box(0.21, 0.03, 0.11), "#2e2670", [0, 0.2, 0.12], [0.5, 0, 0]);
    a.add(G.ball(0.015, 0), "#ff5c8a", [-0.045, 0.218, 0.145], [0, 0, 0], 1, true);
    a.add(G.ball(0.015, 0), "#ffd25a", [-0.005, 0.218, 0.145], [0, 0, 0], 1, true);
    a.segment([0.05, 0.215, 0.135], [0.05, 0.265, 0.15], 0.006, 0.004, "#2a2935", 4);
    a.add(G.ball(0.017, 0), "#ff5c5c", [0.05, 0.27, 0.152]);
    a.add(G.box(0.12, 0.035, 0.01), "#ffe08a", [0, 0.4, 0.102], [0, 0, 0], 1, true);
  });
}

export interface GroundInput {
  R: number;
  seed: number;
  houses: P2[];
  paths: PathSpec[];
  vibe: VibeId;
  /** 봇이 있었으면 광장에 오락기를 둔다 */
  arcade?: boolean;
}

export function buildVillageGround({ R, seed, houses, paths, vibe, arcade: withArcade = false }: GroundInput): BuiltParts {
  const a = new Assembler(makeRng(seed));
  const r = a.rng;
  const { ph, amp } = islandBase(a, R);

  // 광장
  a.add(G.cyl(PLAZA_R, PLAZA_R * 1.03, 0.04, 30), "#d9cfbd", [0, 0, 0]);
  a.add(G.torus(PLAZA_R * 0.72, 0.012, 3, 40), "#c4b8a2", [0, 0.021, 0], [Math.PI / 2, 0, 0]);
  a.add(G.torus(PLAZA_R * 0.98, 0.02, 3, 44), "#bfb39c", [0, 0.02, 0], [Math.PI / 2, 0, 0]);
  landmark(a, vibe);
  if (withArcade) arcade(a, 0.66, -0.5);

  // 길 (광장 밑으로 들어가는 부분은 광장 판이 덮는다)
  const sand = col(SAND);
  const strongest = new Set(paths.slice(0, 3).map((p) => `${p.a}-${p.b}`));
  paths.forEach((pth, k) => {
    const w = pathWidth(pth.w);
    if (pth.w >= 0.35) {
      a.addMatrix(ribbon(pth.pts, w, 0.004 + k * 0.0007), mix(sand, col("#d8c08a"), (k % 3) * 0.15), new THREE.Matrix4());
    } else {
      const L = polylineLength(pth.pts);
      for (let s = 0.12; s < L - 0.08; s += 0.17) {
        const q = pointAt(pth.pts, s);
        if (Math.hypot(q.x, q.z) < PLAZA_R) continue;
        a.add(G.rock(1), shade(col(STONE), r.range(-0.05, 0.05)), [q.x, 0.008, q.z], [0, r.next() * 6, 0], [0.05, 0.012, 0.04]);
      }
    }
    if (strongest.has(`${pth.a}-${pth.b}`)) {
      const L = polylineLength(pth.pts);
      for (let s = 0.45; s < L - 0.35; s += 0.75) {
        const q = pointAt(pth.pts, s);
        if (Math.hypot(q.x, q.z) < PLAZA_R + 0.1) continue;
        const q2 = pointAt(pth.pts, s + 0.02);
        let nx = -(q2.z - q.z);
        let nz = q2.x - q.x;
        const nl = Math.hypot(nx, nz) || 1;
        nx /= nl;
        nz /= nl;
        const x = q.x + nx * (w / 2 + 0.07);
        const z = q.z + nz * (w / 2 + 0.07);
        a.segment([x, 0, z], [x, 0.26, z], 0.01, 0.009, "#5a4636", 4);
        a.add(G.cone(0.032, 0.03, 6), "#5a4636", [x, 0.3, z]);
        a.add(G.ball(0.026, 1), "#ffe3a0", [x, 0.27, z], [0, 0, 0], 1, true);
      }
    }
  });

  // 집 앞 작은 마당 (집 자리는 비우고 테두리만 살짝)
  houses.forEach((h) => a.add(G.cyl(0.44, 0.46, 0.012, 12), mix(col("#7fae6a"), col("#9cc47e"), 0.6), [h.x, 0.003, h.z]));

  // 나무·꽃·돌 — 집·길·광장은 피한다
  const free = (x: number, z: number, pad: number) =>
    Math.hypot(x, z) > PLAZA_R + 0.25 + pad &&
    houses.every((h) => Math.hypot(x - h.x, z - h.z) > 0.52 + pad) &&
    paths.every((p) => distToPolyline(x, z, p.pts) > pathWidth(p.w) / 2 + 0.06 + pad);
  const inside = (t: number, f: number) => R * f * edgeFactor(t, ph, amp);

  const trees = Math.round(R * 4.2);
  let placed = 0;
  for (let k = 0; k < trees * 4 && placed < trees; k++) {
    const t = r.next() * Math.PI * 2;
    const rr = inside(t, r.range(0.62, 0.9));
    const x = Math.cos(t) * rr;
    const z = Math.sin(t) * rr;
    if (!free(x, z, 0.18)) continue;
    const s = r.range(0.8, 1.25);
    placed++;
    if (r.chance(0.55)) {
      a.add(G.cyl(0.025 * s, 0.035 * s, 0.14 * s, 5), "#7a5a40", [x, 0.07 * s, z]);
      a.add(G.cone(0.15 * s, 0.26 * s, 6), shade(col("#5d9c55"), r.range(-0.06, 0.06)), [x, 0.26 * s, z], [0, r.next(), 0]);
      a.add(G.cone(0.11 * s, 0.2 * s, 6), shade(col("#6fae5f"), r.range(-0.05, 0.06)), [x, 0.4 * s, z], [0, r.next(), 0]);
    } else {
      a.add(G.cyl(0.025 * s, 0.035 * s, 0.18 * s, 5), "#7a5a40", [x, 0.09 * s, z]);
      a.add(G.ball(0.15 * s, 0), shade(col("#80c06a"), r.range(-0.07, 0.05)), [x, 0.3 * s, z], [r.next(), r.next(), 0]);
    }
  }
  const flowers = [EMO_HEX.joy, EMO_HEX.love, EMO_HEX.calm, "#ffffff"];
  const grass = col("#7fae6a");
  const tufts = Math.round(R * R * 2.2);
  for (let k = 0; k < tufts; k++) {
    const t = r.next() * Math.PI * 2;
    const rr = Math.sqrt(r.next()) * inside(t, 0.93);
    const x = Math.cos(t) * rr;
    const z = Math.sin(t) * rr;
    if (!free(x, z, 0)) continue;
    if (r.chance(0.22)) {
      a.add(G.ball(0.028, 0), r.pick(flowers), [x, 0.04, z], [0, 0, 0], 1, true);
      a.segment([x, 0, z], [x, 0.035, z], 0.005, 0.004, shade(grass, -0.1), 3);
    } else {
      for (let j = 0; j < r.int(1, 3); j++) a.add(G.cone(0.022, r.range(0.05, 0.09), 4), shade(grass, r.range(-0.12, 0.04)), [x + r.range(-0.04, 0.04), 0.03, z + r.range(-0.04, 0.04)], [r.range(-0.25, 0.25), 0, r.range(-0.25, 0.25)]);
    }
  }
  for (let k = 0; k < Math.round(R * 3); k++) {
    const t = r.next() * Math.PI * 2;
    const rr = inside(t, 0.94);
    const x = Math.cos(t) * rr;
    const z = Math.sin(t) * rr;
    if (!free(x, z, 0)) continue;
    const s = r.range(0.06, 0.13);
    a.add(G.rock(1), shade(col("#8e93a3"), r.range(-0.08, 0.04)), [x, s * 0.35, z], [0, r.next() * 6, 0], [s, s * 0.7, s * 0.9]);
  }
  return a.build();
}
