// 떠 있는 섬 지형 — 잔디 윗면 + 흙 띠 + 울퉁불퉁한 바위 밑동 + 종유석,
// 일기마다 감정색 흙 조각(패치), 빈 땅의 풀·꽃·돌, 가운데 '마음 관측소'.
// 표본과 같은 조립기(정점 색 + 병합)를 써서 섬 전체가 그리기 2번으로 끝난다.
import * as THREE from "three";
import { Assembler, G, col, makeRng, mix, shade, type BuiltParts, type Rng } from "@/specimen/assembler";
import { EMO_HEX } from "@/specimen/parts";
import { PLAZA_RADIUS } from "./layout";

export interface PlotPaint {
  x: number;
  z: number;
  /** 그 일기의 흙 색 (설계도 palette.ground) */
  ground: string;
  /** 방금 심은 표본 — 빛나는 테두리 */
  fresh?: boolean;
}

/** 섬 가장자리 굴곡 (θ = atan2(z, x)) */
export function edgeFactor(t: number, ph: readonly [number, number, number], amp: number): number {
  return 1 + amp * (0.5 * Math.sin(3 * t + ph[0]) + 0.3 * Math.sin(5 * t + ph[1]) + 0.2 * Math.sin(9 * t + ph[2]));
}

/** 원기둥·원뿔의 둘레를 edgeFactor 로 구불구불하게 */
function wobble(geo: THREE.BufferGeometry, ph: readonly [number, number, number], amp: number): THREE.BufferGeometry {
  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    if (Math.hypot(x, z) < 1e-6) continue;
    const k = edgeFactor(Math.atan2(z, x), ph, amp);
    pos.setXYZ(i, x * k, pos.getY(i), z * k);
  }
  return geo;
}

/** 바위 밑동을 울퉁불퉁하게 (윗테두리는 그대로 둬서 흙 띠와 맞물리게) */
function crag(geo: THREE.BufferGeometry, rng: Rng, topY: number, amp: number): THREE.BufferGeometry {
  const pos = geo.getAttribute("position");
  const seen = new Map<string, [number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > topY - 1e-3) continue;
    // 같은 자리 정점은 같은 값으로 밀어야 틈이 안 생긴다
    const key = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
    let j = seen.get(key);
    if (!j) {
      j = [1 + rng.range(-amp, amp), rng.range(-amp, amp) * 0.4];
      seen.set(key, j);
    }
    pos.setXYZ(i, x * j[0], y + j[1], z * j[0]);
  }
  return geo;
}

const GRASS = "#7fae6a";
const EARTH = "#8a6a4f";
const ROCK = "#574e66";

function observatory(a: Assembler): void {
  const stone = col("#8e93a3");
  a.add(G.cyl(0.46, 0.5, 0.08, 12), stone, [0, 0.04, 0]);
  a.add(G.cyl(0.33, 0.35, 0.34, 12), "#efe6d6", [0, 0.25, 0]);
  a.add(G.cyl(0.355, 0.355, 0.03, 12), "#8b7ff0", [0, 0.42, 0]);
  a.add(new THREE.SphereGeometry(0.34, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), "#c9c2f0", [0, 0.43, 0]);
  a.add(G.box(0.1, 0.22, 0.04), "#2e2a3d", [0, 0.6, 0.27], [-0.62, 0, 0]);
  // 망원경 (밤하늘을 보는 중)
  const s = [0.0, 0.62, 0.1] as const;
  const e = [0.14, 0.88, 0.4] as const;
  a.segment(s, e, 0.046, 0.034, "#a29cbc", 8);
  a.along(G.disc(0.034, 0.014, 10), "#bfe0ff", e, [e[0] - s[0], e[1] - s[1], e[2] - s[2]], 1, 0, true);
  // 문·창·깃발
  a.add(G.box(0.14, 0.2, 0.02), "#5a4636", [0, 0.18, 0.335]);
  a.add(G.box(0.08, 0.07, 0.02), "#ffe08a", [0.209, 0.27, 0.275], [0, 0.65, 0], 1, true);
  a.add(G.box(0.08, 0.07, 0.02), "#ffe08a", [-0.209, 0.27, 0.275], [0, -0.65, 0], 1, true);
  a.segment([-0.17, 0.5, -0.12], [-0.17, 0.98, -0.12], 0.008, 0.008, "#d9d4e8", 4);
  a.add(G.box(0.13, 0.075, 0.006), "#8b7ff0", [-0.1, 0.93, -0.12]);
  a.add(G.ball(0.022, 0), "#fff1a8", [-0.17, 1.0, -0.12], [0, 0, 0], 1, true);
  // 문 앞 디딤돌
  for (const z of [0.52, 0.7]) a.add(G.rock(1), shade(stone, 0.05), [0, 0.012, z], [0, z * 4, 0], [0.09, 0.02, 0.07]);
}

/**
 * 반지름 R 짜리 섬. plots 는 표본 자리(감정색 흙 조각이 깔리고 그 위엔 풀을 심지 않는다).
 */
/**
 * 떠 있는 섬 밑바탕 (잔디 윗면 y=0 → 흙 띠 → 바위 밑동 + 종유석). 관계 마을도 같은 섬 위에 짓는다.
 * 반환값은 가장자리 굴곡(ph, amp) — 장식을 섬 안쪽에 두려면 edgeFactor 에 같이 넘긴다.
 */
export function islandBase(a: Assembler, R: number): { ph: readonly [number, number, number]; amp: number } {
  const r = a.rng;
  const ph = [r.next() * 6.28, r.next() * 6.28, r.next() * 6.28] as const;
  const AMP = 0.06;
  const seg = Math.min(96, Math.max(48, Math.round(R * 14)));

  // 층: 잔디(윗면 y=0) → 흙 → 바위 밑동
  a.add(wobble(G.cyl(R, R * 0.985, 0.16, seg), ph, AMP), GRASS, [0, -0.08, 0]);
  a.add(wobble(G.cyl(R * 0.985, R * 0.86, 0.36, seg), ph, AMP), EARTH, [0, -0.34, 0]);
  const coneH = R * 1.1;
  const cone = G.cone(R * 0.86, coneH, 16);
  cone.rotateX(Math.PI); // 꼭짓점이 아래로
  crag(wobble(cone, ph, AMP), r, coneH / 2, 0.12);
  a.add(cone, ROCK, [0, -0.52 - coneH / 2, 0]);
  const drips = 6 + Math.round(R * 2);
  for (let k = 0; k < drips; k++) {
    const t = r.next() * Math.PI * 2;
    const rr = R * r.range(0.45, 0.8) * edgeFactor(t, ph, AMP);
    const h = r.range(0.25, 0.65);
    a.add(G.cone(r.range(0.06, 0.15), h, 5), shade(col(ROCK), r.range(-0.06, 0.02)), [Math.cos(t) * rr, -0.55 - h / 2 - r.range(0, 0.3), Math.sin(t) * rr], [Math.PI, r.next() * 6, 0]);
  }
  return { ph, amp: AMP };
}

export function buildIsland(R: number, seed: number, plots: PlotPaint[]): BuiltParts {
  const a = new Assembler(makeRng(seed));
  const r = a.rng;
  const { ph, amp: AMP } = islandBase(a, R);

  // 일기 자리마다 감정색 흙 조각
  const grass = col(GRASS);
  plots.forEach((p, i) => {
    const phP = [i * 1.7, i * 2.3 + 1, i * 0.7 + 2] as const;
    a.add(wobble(G.cyl(0.47, 0.49, 0.04, 10), phP, 0.08), mix(col(p.ground), grass, 0.3), [p.x, 0.005, p.z], [0, i * 0.9, 0]);
    if (p.fresh) a.add(G.torus(0.53, 0.014, 3, 28), "#fff3c4", [p.x, 0.03, p.z], [Math.PI / 2, 0, 0], 1, true);
  });

  observatory(a);

  // 빈 땅에 풀·꽃·돌 (표본 자리·광장은 비움)
  const free = (x: number, z: number) => Math.hypot(x, z) > PLAZA_RADIUS + 0.12 && plots.every((p) => Math.hypot(x - p.x, z - p.z) > 0.58);
  const flowers = [EMO_HEX.joy, EMO_HEX.love, EMO_HEX.calm, "#ffffff"];
  const tufts = Math.round(R * R * 2.4);
  for (let k = 0; k < tufts; k++) {
    const t = r.next() * Math.PI * 2;
    const rr = Math.sqrt(r.next()) * R * 0.92 * edgeFactor(t, ph, AMP);
    const x = Math.cos(t) * rr;
    const z = Math.sin(t) * rr;
    if (!free(x, z)) continue;
    if (r.chance(0.18)) {
      a.add(G.ball(0.03, 0), r.pick(flowers), [x, 0.04, z], [0, 0, 0], 1, true);
      a.segment([x, 0, z], [x, 0.035, z], 0.005, 0.004, shade(grass, -0.1), 3);
    } else {
      const n = r.int(1, 3);
      for (let j = 0; j < n; j++) {
        a.add(G.cone(0.024, r.range(0.05, 0.1), 4), shade(grass, r.range(-0.12, 0.04)), [x + r.range(-0.04, 0.04), 0.03, z + r.range(-0.04, 0.04)], [r.range(-0.25, 0.25), 0, r.range(-0.25, 0.25)]);
      }
    }
  }
  const rocks = Math.round(R * 3);
  for (let k = 0; k < rocks; k++) {
    const t = r.next() * Math.PI * 2;
    const rr = R * edgeFactor(t, ph, AMP) * 0.93;
    const x = Math.cos(t) * rr;
    const z = Math.sin(t) * rr;
    if (!free(x, z)) continue;
    const s = r.range(0.06, 0.13);
    a.add(G.rock(1), shade(col("#8e93a3"), r.range(-0.08, 0.04)), [x, s * 0.35, z], [0, r.next() * 6, 0], [s, s * 0.7, s * 0.9]);
  }

  return a.build();
}
