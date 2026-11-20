// 관계 마을의 주민 생명체 12종 + 집 4종 (모두 이 앱에서 새로 만든 디자인).
// 표본과 같은 조립기를 써서 기본 도형을 정점 색으로 칠해 합친다 → 주민 1명 = 그리기 2번.
// 종은 '대화에서 맡은 역할', 몸 색은 사람마다 다른 색(hue), 크기는 말수, 작은 소품은 두 번째 버릇.
import * as THREE from "three";
import { Assembler, G, addV, col, dirOf, makeRng, mix, shade, type BuiltParts, type V3 } from "@/specimen/assembler";
import { heart, leaf } from "@/specimen/parts";
import type { RoleId } from "./analyze";

export interface CPal {
  body: THREE.Color;
  light: THREE.Color;
  dark: THREE.Color;
  accent: THREE.Color;
}

export function palOf(hue: number): CPal {
  const h = (((hue % 360) + 360) % 360) / 360;
  return {
    body: new THREE.Color().setHSL(h, 0.55, 0.66),
    light: new THREE.Color().setHSL(h, 0.5, 0.86),
    dark: new THREE.Color().setHSL(h, 0.42, 0.44),
    accent: new THREE.Color().setHSL((h + 0.42) % 1, 0.72, 0.62),
  };
}

export interface CreatureAnchors {
  /** 몸 꼭대기 높이 (이름표·말풍선 기준) */
  top: number;
  head: V3;
  headR: number;
  chest: V3;
  back: V3;
}

const INK = "#231f33";
const BEAK = "#f3a64a";

const eyes = (a: Assembler, y: number, z: number, gap: number, r: number) => {
  for (const s of [-1, 1]) {
    a.add(G.ball(r, 1), INK, [s * gap, y, z]);
    a.add(G.ball(r * 0.34, 0), "#ffffff", [s * gap + r * 0.32, y + r * 0.38, z + r * 0.72], [0, 0, 0], 1, true);
  }
};
/** ^ ^ 웃는 눈 */
const happyEyes = (a: Assembler, y: number, z: number, gap: number, r: number) => {
  for (const s of [-1, 1]) a.add(G.torus(r, r * 0.3, 3, 8, Math.PI), INK, [s * gap, y - r * 0.4, z]);
};
const cheeks = (a: Assembler, y: number, z: number, gap: number, r = 0.024) => {
  for (const s of [-1, 1]) a.add(G.ball(r, 1), "#ff9db5", [s * gap, y, z], [0, 0, 0], [1, 0.6, 0.35]);
};
/** ∪ 입 */
const smile = (a: Assembler, y: number, z: number, r: number) => a.add(G.torus(r, r * 0.28, 3, 8, Math.PI), INK, [0, y, z], [0, 0, Math.PI]);
const dome = (r: number, seg = 10) => new THREE.SphereGeometry(r, seg, 5, 0, Math.PI * 2, 0, Math.PI / 2);

type Builder = (a: Assembler, p: CPal) => CreatureAnchors;

const BUILD: Record<RoleId, Builder> = {
  // 재잘새 — 열린 부리와 말풍선
  chatter: (a, p) => {
    a.add(G.ball(0.2, 1), p.body, [0, 0.23, 0], [0, 0, 0], [1, 1.04, 0.94]);
    a.add(G.ball(0.15, 1), p.light, [0, 0.2, 0.1], [0, 0, 0], [1, 1, 0.7]);
    for (const s of [-1, 1]) {
      a.add(G.ball(0.1, 1), p.dark, [s * 0.18, 0.24, -0.02], [0, 0, s * 0.5], [0.38, 1, 0.75]);
      a.add(G.box(0.07, 0.018, 0.08), BEAK, [s * 0.07, 0.009, 0.06]);
    }
    a.add(G.cone(0.05, 0.11, 5), "#f7b24d", [0, 0.275, 0.21], [Math.PI / 2 - 0.25, 0, 0]);
    a.add(G.cone(0.04, 0.08, 5), "#e8953a", [0, 0.235, 0.2], [Math.PI / 2 + 0.3, 0, 0]);
    eyes(a, 0.33, 0.158, 0.075, 0.028);
    cheeks(a, 0.27, 0.172, 0.12);
    for (const k of [-1, 0, 1]) a.add(G.cone(0.03, 0.12, 4), p.accent, [k * 0.035, 0.47, -0.02], [-0.2, 0, -k * 0.45]);
    a.add(G.ball(0.06, 1), "#ffffff", [0.19, 0.56, 0.05], [0, 0, 0], [1.25, 0.85, 0.5]);
    a.add(G.tetra(0.025), "#ffffff", [0.14, 0.5, 0.05]);
    for (const k of [-1, 0, 1]) a.add(G.ball(0.011, 0), p.accent, [0.19 + k * 0.024, 0.56, 0.082], [0, 0, 0], 1, true);
    return { top: 0.62, head: [0, 0.32, 0.05], headR: 0.2, chest: [0, 0.18, 0.19], back: [0, 0.26, -0.18] };
  },

  // 깔깔버섯 — 갓이 들썩일 만큼 웃는 버섯
  laugher: (a, p) => {
    a.add(G.cyl(0.11, 0.135, 0.26, 8), "#f6ecd9", [0, 0.13, 0]);
    a.within([0, 0.27, 0], [0, 0, 0.14], 1, () => {
      a.add(dome(0.25, 9), p.body, [0, 0, 0], [0, 0, 0], [1, 0.72, 1]);
      a.add(G.cyl(0.25, 0.22, 0.03, 9), p.dark, [0, 0, 0]);
      for (let k = 0; k < 6; k++) {
        const ang = k * 1.15 + 0.3;
        a.add(G.ball(0.035, 0), "#fff7ec", [Math.sin(ang) * 0.15, 0.142, Math.cos(ang) * 0.15], [0, ang, 0], [1, 0.5, 1]);
      }
      a.add(G.ball(0.035, 0), "#fff7ec", [0, 0.18, 0], [0, 0, 0], [1, 0.45, 1]);
    });
    happyEyes(a, 0.175, 0.114, 0.045, 0.022);
    a.add(G.ball(0.036, 1), INK, [0, 0.1, 0.116], [0, 0, 0], [1.25, 0.85, 0.35]);
    a.add(G.ball(0.018, 1), "#ff8fa6", [0, 0.088, 0.124], [0, 0, 0], [1.2, 0.6, 0.4]);
    cheeks(a, 0.135, 0.108, 0.082);
    for (const s of [-1, 1]) a.add(G.ball(0.036, 1), "#f6ecd9", [s * 0.145, 0.17, 0.02]);
    a.add(G.tetra(0.03), "#ffe27a", [0.23, 0.44, 0.06], [0.4, 0.2, 0], 1, true);
    a.add(G.tetra(0.022), "#ffe27a", [-0.22, 0.4, 0.08], [0.1, 0.7, 0], 1, true);
    return { top: 0.48, head: [0, 0.3, 0], headR: 0.25, chest: [0, 0.08, 0.13], back: [0, 0.15, -0.13] };
  },

  // 반짝여우 — 꼬리 끝에 불씨 (조용한 방에 먼저 불을 붙인다)
  starter: (a, p) => {
    a.add(G.ball(0.15, 1), p.body, [0, 0.17, -0.02], [0, 0, 0], [0.95, 0.9, 1.25]);
    a.add(G.ball(0.1, 1), "#fffaf0", [0, 0.16, 0.115], [0, 0, 0], [0.9, 0.95, 0.7]);
    for (const [x, z] of [
      [-0.07, 0.1],
      [0.07, 0.1],
      [-0.07, -0.13],
      [0.07, -0.13],
    ])
      a.add(G.cyl(0.026, 0.022, 0.1, 5), p.dark, [x, 0.05, z]);
    a.add(G.ball(0.13, 1), p.body, [0, 0.34, 0.1]);
    a.add(G.cone(0.075, 0.14, 6), "#fffaf0", [0, 0.315, 0.22], [Math.PI / 2, 0, 0]);
    a.add(G.ball(0.02, 1), INK, [0, 0.317, 0.29]);
    for (const s of [-1, 1]) {
      a.add(G.cone(0.055, 0.15, 4), p.body, [s * 0.075, 0.48, 0.08], [0, 0, -s * 0.3]);
      a.add(G.cone(0.03, 0.09, 4), "#fffaf0", [s * 0.075, 0.465, 0.1], [0, 0, -s * 0.3]);
    }
    eyes(a, 0.37, 0.205, 0.055, 0.022);
    cheeks(a, 0.315, 0.205, 0.092);
    a.segment([0, 0.18, -0.17], [0, 0.32, -0.3], 0.07, 0.085, p.body, 6);
    a.add(G.ball(0.085, 1), p.body, [0, 0.33, -0.3]);
    a.add(G.ball(0.07, 1), "#ffe27a", [0, 0.41, -0.31], [0, 0, 0], 1, true);
    a.add(G.gem(0.035), "#fff3b0", [0, 0.5, -0.31], [0, 0.5, 0], 1, true);
    return { top: 0.57, head: [0, 0.34, 0.1], headR: 0.13, chest: [0, 0.18, 0.19], back: [0, 0.27, -0.12] };
  },

  // 달밤부엉 — 빛나는 큰 눈, 가슴에 초승달
  nightowl: (a, p) => {
    const body = shade(p.body, -0.12);
    a.add(G.ball(0.21, 1), body, [0, 0.23, 0], [0, 0, 0], [1, 1.1, 0.95]);
    a.add(G.ball(0.15, 1), p.light, [0, 0.19, 0.1], [0, 0, 0], [1, 1, 0.65]);
    for (const s of [-1, 1]) {
      a.add(G.ball(0.085, 1), "#f4efe1", [s * 0.075, 0.31, 0.15], [0, 0, 0], [1, 1, 0.45]);
      a.add(G.ball(0.042, 1), "#ffd65a", [s * 0.075, 0.31, 0.175], [0, 0, 0], [1, 1, 0.6], true);
      a.add(G.ball(0.022, 1), INK, [s * 0.075, 0.31, 0.195]);
      a.add(G.ball(0.008, 0), "#ffffff", [s * 0.075 + 0.008, 0.318, 0.213], [0, 0, 0], 1, true);
      a.add(G.cone(0.04, 0.12, 4), body, [s * 0.11, 0.49, 0], [0, 0, -s * 0.35]);
      a.add(G.ball(0.1, 1), shade(body, -0.06), [s * 0.19, 0.22, -0.02], [0, 0, s * 0.35], [0.4, 1, 0.8]);
      a.add(G.ball(0.03, 1), BEAK, [s * 0.06, 0.02, 0.07], [0, 0, 0], [1.2, 0.6, 1.4]);
    }
    a.add(G.cone(0.025, 0.06, 4), BEAK, [0, 0.262, 0.2], [Math.PI / 2 + 0.6, 0, 0]);
    a.add(G.torus(0.05, 0.014, 3, 12, Math.PI * 1.25), "#fff1a8", [0, 0.16, 0.2], [0, 0, 0.9], 1, true);
    return { top: 0.56, head: [0, 0.32, 0.05], headR: 0.21, chest: [0, 0.16, 0.2], back: [0, 0.25, -0.2] };
  },

  // 답장토끼 — 한쪽 귀가 꺾인 토끼, 품에 편지
  replier: (a, p) => {
    const fur = p.light;
    const inner = mix(fur, col("#ff9db5"), 0.55);
    a.add(G.ball(0.16, 1), fur, [0, 0.18, 0], [0, 0, 0], [1, 1.08, 0.95]);
    a.add(G.ball(0.135, 1), fur, [0, 0.38, 0.03]);
    for (const s of [-1, 1]) {
      const base: V3 = [s * 0.055, 0.49, 0];
      const mid: V3 = [s * 0.07, 0.65, -0.01];
      const tip: V3 = s > 0 ? [0.16, 0.71, -0.02] : [-0.075, 0.76, -0.01];
      a.segment(base, mid, 0.034, 0.032, fur, 6);
      a.add(G.ball(0.032, 1), fur, mid);
      a.segment(mid, tip, 0.032, 0.026, fur, 6);
      a.add(G.ball(0.026, 1), fur, tip);
      a.segment(addV(base, [0, 0.02, 0.022]), addV(mid, [0, 0, 0.022]), 0.016, 0.014, inner, 4);
      a.add(G.ball(0.05, 1), fur, [s * 0.07, 0.03, 0.08], [0, 0, 0], [0.8, 0.5, 1.3]);
      a.add(G.ball(0.035, 1), fur, [s * 0.11, 0.2, 0.12]);
    }
    eyes(a, 0.4, 0.152, 0.05, 0.022);
    a.add(G.ball(0.014, 1), "#ff8fa6", [0, 0.372, 0.165]);
    cheeks(a, 0.35, 0.148, 0.085);
    a.add(G.ball(0.05, 1), "#ffffff", [0, 0.16, -0.16]);
    a.add(G.box(0.13, 0.085, 0.02), "#ffffff", [0, 0.2, 0.158], [0.15, 0, 0]);
    a.add(G.box(0.13, 0.006, 0.004), shade(p.accent, -0.05), [0, 0.215, 0.17], [0.15, 0, 0]);
    a.add(G.ball(0.015, 1), "#ff6f91", [0, 0.2, 0.172], [0, 0, 0], 1, true);
    for (const k of [0, 1]) a.add(G.box(0.13, 0.008, 0.008), "#bfe9ff", [-0.18 - k * 0.04, 0.2 + k * 0.06, -0.1], [0, 0.5, 0], 1, true);
    return { top: 0.78, head: [0, 0.38, 0.03], headR: 0.135, chest: [0, 0.2, 0.16], back: [0, 0.22, -0.15] };
  },

  // 물음달팽이 — 소용돌이 껍질과 떠 있는 물음표
  asker: (a, p) => {
    const skin = p.light;
    a.segment([0, 0.05, -0.17], [0, 0.06, 0.12], 0.06, 0.075, skin, 7);
    a.add(G.ball(0.06, 1), skin, [0, 0.05, -0.17]);
    a.segment([0, 0.07, 0.12], [0, 0.2, 0.17], 0.07, 0.065, skin, 7);
    a.add(G.ball(0.085, 1), skin, [0, 0.24, 0.17]);
    for (const s of [-1, 1]) {
      const tip: V3 = [s * 0.05, 0.4, 0.17];
      a.segment([s * 0.03, 0.29, 0.17], tip, 0.012, 0.01, skin, 5);
      a.add(G.ball(0.03, 1), "#ffffff", tip);
      a.add(G.ball(0.017, 1), INK, [tip[0], tip[1], tip[2] + 0.018]);
    }
    smile(a, 0.215, 0.252, 0.024);
    cheeks(a, 0.235, 0.24, 0.056);
    a.within([0, 0.2, -0.05], [0, Math.PI / 2, 0], 1, () => {
      a.add(G.torus(0.105, 0.06, 6, 14), p.body);
      a.add(G.torus(0.05, 0.04, 5, 12), p.dark, [0.015, 0.012, 0.03]);
      a.add(G.ball(0.035, 1), p.accent, [0.02, 0.018, 0.055]);
      a.add(G.torus(0.05, 0.04, 5, 12), p.dark, [0.015, 0.012, -0.03]);
      a.add(G.ball(0.035, 1), p.accent, [0.02, 0.018, -0.055]);
    });
    a.add(G.torus(0.035, 0.009, 3, 10, Math.PI * 1.4), "#ffe27a", [0.13, 0.5, 0.1], [0, 0, -0.5], 1, true);
    a.add(G.ball(0.011, 0), "#ffe27a", [0.115, 0.435, 0.1], [0, 0, 0], 1, true);
    return { top: 0.52, head: [0, 0.24, 0.17], headR: 0.085, chest: [0, 0.12, 0.2], back: [0, 0.34, -0.05] };
  },

  // 찰칵게 — 등에 카메라를 진 게
  sharer: (a, p) => {
    const shell = mix(p.body, col("#ff7a6b"), 0.35);
    a.add(G.ball(0.17, 1), shell, [0, 0.15, 0], [0, 0, 0], [1.25, 0.62, 0.95]);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const z = -0.08 + k * 0.07;
        a.segment([s * 0.17, 0.11, z], [s * 0.28, 0.015, z + 0.02], 0.016, 0.011, shade(shell, -0.08), 4);
      }
      a.segment([s * 0.15, 0.14, 0.08], [s * 0.2, 0.17, 0.12], 0.022, 0.022, shell, 5);
      a.add(G.ball(0.055, 1), shell, [s * 0.22, 0.19, 0.16], [0, 0, 0], [1, 0.8, 1.1]);
      a.add(G.cone(0.025, 0.07, 4), shade(shell, -0.05), [s * 0.2, 0.22, 0.215], [Math.PI / 2 - 0.5, 0, 0]);
      a.add(G.cone(0.022, 0.06, 4), shade(shell, -0.05), [s * 0.235, 0.17, 0.215], [Math.PI / 2 + 0.3, 0, 0]);
      const tip: V3 = [s * 0.06, 0.33, 0.1];
      a.segment([s * 0.05, 0.2, 0.08], tip, 0.012, 0.012, shell, 4);
      a.add(G.ball(0.03, 1), "#ffffff", tip);
      a.add(G.ball(0.017, 1), INK, [tip[0], tip[1], tip[2] + 0.018]);
    }
    smile(a, 0.14, 0.163, 0.03);
    cheeks(a, 0.16, 0.15, 0.1);
    a.add(G.box(0.17, 0.1, 0.11), "#3b3a4a", [0, 0.27, -0.04]);
    a.add(G.box(0.06, 0.03, 0.05), "#3b3a4a", [-0.04, 0.335, -0.04]);
    a.add(G.cyl(0.035, 0.035, 0.04, 10), "#2a2935", [0, 0.27, 0.03], [Math.PI / 2, 0, 0]);
    a.add(G.cyl(0.026, 0.026, 0.01, 10), "#9fd8ff", [0, 0.27, 0.052], [Math.PI / 2, 0, 0], 1, true);
    a.add(G.box(0.03, 0.02, 0.01), "#fffbe0", [0.055, 0.3, 0.017], [0, 0, 0], 1, true);
    a.add(G.ball(0.012, 0), "#ff6f91", [0.06, 0.337, -0.04], [0, 0, 0], 1, true);
    return { top: 0.42, head: [0, 0.2, 0.05], headR: 0.15, chest: [0, 0.14, 0.18], back: [0, 0.3, -0.1] };
  },

  // 두루마리용 — 길게 굽이치는 몸, 두루마리를 안은 작은 용
  writer: (a, p) => {
    const pts: V3[] = [
      [0, 0.07, -0.24],
      [0.07, 0.1, -0.15],
      [0.03, 0.15, -0.05],
      [-0.04, 0.22, 0.03],
      [0, 0.32, 0.09],
    ];
    const rs = [0.045, 0.07, 0.085, 0.08, 0.07];
    for (let k = 0; k < 4; k++) {
      a.add(G.ball(rs[k], 1), p.body, pts[k]);
      a.segment(pts[k], pts[k + 1], rs[k], rs[k + 1], p.body, 6);
      a.add(G.ball(rs[k] * 0.62, 1), p.light, [pts[k][0], pts[k][1] - rs[k] * 0.2, pts[k][2] + rs[k] * 0.62]);
      a.add(G.cone(0.022, 0.06, 4), p.accent, [pts[k][0], pts[k][1] + rs[k] * 0.98, pts[k][2] - 0.01]);
    }
    for (const s of [-1, 1]) a.add(G.ball(0.03, 1), p.dark, [s * 0.06, 0.03, -0.04], [0, 0, 0], [1, 0.7, 1.3]);
    const H: V3 = [0, 0.36, 0.1];
    a.add(G.ball(0.11, 1), p.body, H);
    a.add(G.ball(0.07, 1), p.light, [0, 0.33, 0.19], [0, 0, 0], [1.1, 0.8, 1]);
    for (const s of [-1, 1]) {
      a.add(G.ball(0.01, 0), INK, [s * 0.025, 0.35, 0.252]);
      a.add(G.cone(0.02, 0.1, 4), "#fff2c8", [s * 0.05, 0.47, 0.07], [-0.3, 0, -s * 0.35]);
      a.segment([s * 0.05, 0.32, 0.22], [s * 0.15, 0.3, 0.27], 0.005, 0.003, "#fff2c8", 3);
    }
    eyes(a, 0.39, 0.188, 0.05, 0.022);
    cheeks(a, 0.35, 0.185, 0.08);
    a.add(G.cyl(0.03, 0.03, 0.22, 8), "#f8edd2", [0, 0.17, 0.17], [0, 0, Math.PI / 2]);
    for (const s of [-1, 1]) a.add(G.cyl(0.036, 0.036, 0.02, 8), "#a4673f", [s * 0.115, 0.17, 0.17], [0, 0, Math.PI / 2]);
    a.add(G.box(0.18, 0.12, 0.006), "#fffaf0", [0, 0.11, 0.196], [0.1, 0, 0]);
    for (let k = 0; k < 3; k++) a.add(G.box(0.12 - k * 0.02, 0.008, 0.002), "#8a7fd0", [0, 0.14 - k * 0.026, 0.201], [0.1, 0, 0]);
    return { top: 0.53, head: H, headR: 0.11, chest: [0, 0.18, 0.21], back: [0, 0.25, -0.1] };
  },

  // 이끼곰 — 큰 귀로 듣는 곰, 머리에 이끼와 새싹, 따뜻한 컵
  listener: (a, p) => {
    const fur = mix(col("#b88a64"), p.body, 0.35);
    a.add(G.ball(0.19, 1), fur, [0, 0.2, 0], [0, 0, 0], [1, 1, 0.95]);
    a.add(G.ball(0.12, 1), shade(fur, 0.15), [0, 0.18, 0.115], [0, 0, 0], [1, 1, 0.6]);
    a.add(G.ball(0.145, 1), fur, [0, 0.42, 0.02]);
    for (const s of [-1, 1]) {
      a.add(G.ball(0.07, 1), fur, [s * 0.12, 0.53, 0], [0, 0, 0], [1, 1, 0.55]);
      a.add(G.ball(0.042, 1), "#f5b8c4", [s * 0.12, 0.53, 0.026], [0, 0, 0], [1, 1, 0.4]);
      a.add(G.ball(0.055, 1), fur, [s * 0.09, 0.04, 0.06], [0, 0, 0], [1, 0.7, 1.2]);
      a.add(G.ball(0.05, 1), fur, [s * 0.12, 0.22, 0.13]);
      a.add(G.torus(0.02, 0.006, 3, 8, Math.PI), INK, [s * 0.055, 0.45, 0.156], [0, 0, Math.PI]);
    }
    a.add(G.ball(0.06, 1), shade(fur, 0.2), [0, 0.39, 0.13], [0, 0, 0], [1.2, 0.85, 0.8]);
    a.add(G.ball(0.02, 1), INK, [0, 0.41, 0.184]);
    cheeks(a, 0.4, 0.146, 0.09);
    a.add(G.ball(0.1, 1), "#78b061", [0, 0.545, 0], [0, 0, 0], [1.2, 0.42, 1.15]);
    a.segment([0, 0.57, 0], [0, 0.64, 0], 0.006, 0.005, "#5c9a4a", 4);
    leaf(a, [0, 0.64, 0], 0.3, 0.06, "#8fd06e");
    leaf(a, [0, 0.64, 0], Math.PI + 0.3, 0.05, "#8fd06e");
    a.add(G.cyl(0.04, 0.035, 0.07, 8), "#fff3e0", [0, 0.22, 0.19]);
    a.add(G.torus(0.02, 0.007, 3, 8), "#fff3e0", [0.045, 0.22, 0.19], [0, Math.PI / 2, 0]);
    a.add(G.ball(0.018, 0), "#e0f4ff", [0, 0.29, 0.19], [0, 0, 0], 1, true);
    a.add(G.ball(0.013, 0), "#e0f4ff", [0.012, 0.32, 0.19], [0, 0, 0], 1, true);
    return { top: 0.67, head: [0, 0.42, 0.02], headR: 0.145, chest: [0, 0.2, 0.19], back: [0, 0.25, -0.17] };
  },

  // 방울해파리 — 둥실 떠서 이모지 구슬을 띄운다
  emoji: (a, p) => {
    const y0 = 0.16;
    a.add(dome(0.19), p.body, [0, y0 + 0.08, 0]);
    a.add(G.cyl(0.19, 0.17, 0.05, 10), p.light, [0, y0 + 0.06, 0]);
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2 + 0.3;
      let prev: V3 = [Math.sin(ang) * 0.12, y0 + 0.04, Math.cos(ang) * 0.12];
      for (let j = 1; j <= 3; j++) {
        const wob = Math.sin(j * 1.7 + k) * 0.03;
        const nxt: V3 = [Math.sin(ang) * (0.12 + wob), y0 + 0.04 - j * 0.05, Math.cos(ang) * (0.12 + wob)];
        a.segment(prev, nxt, 0.017 - j * 0.003, 0.014 - j * 0.003, p.light, 4);
        prev = nxt;
      }
      a.add(G.ball(0.013, 0), p.accent, prev, [0, 0, 0], 1, true);
    }
    eyes(a, y0 + 0.15, 0.166, 0.06, 0.024);
    smile(a, y0 + 0.11, 0.19, 0.025);
    cheeks(a, y0 + 0.12, 0.17, 0.1);
    heart(a, [0.21, y0 + 0.33, 0.05], 0.04, "#ff7aa8");
    a.add(G.gem(0.03), "#ffe27a", [-0.21, y0 + 0.3, 0.06], [0, 0.4, 0], [1, 1.3, 0.5], true);
    a.add(G.ball(0.022, 0), "#9be7ff", [-0.14, y0 + 0.4, -0.02], [0, 0, 0], 1, true);
    return { top: y0 + 0.36, head: [0, y0 + 0.16, 0], headR: 0.19, chest: [0, y0 + 0.08, 0.19], back: [0, y0 + 0.15, -0.18] };
  },

  // 다정고슴도치 — 하트를 꼭 쥔 고슴도치 (친구 이름을 잘 불러 준다)
  caller: (a, p) => {
    const face = col("#f6e2c6");
    const spike = shade(p.body, -0.08);
    a.add(G.ball(0.17, 1), spike, [0, 0.17, -0.02], [0, 0, 0], [1, 0.9, 1.1]);
    const rr = makeRng(7);
    for (let k = 0; k < 22; k++) {
      const az = Math.PI + (rr.next() - 0.5) * Math.PI * 1.5;
      const d = dirOf(az, rr.range(0.1, 1.2));
      const base: V3 = [d[0] * 0.15, 0.17 + d[1] * 0.14, -0.02 + d[2] * 0.17];
      a.along(G.cone(0.03, 0.1, 4), spike, addV(base, d, 0.03), d);
    }
    a.add(G.ball(0.12, 1), face, [0, 0.17, 0.1], [0, 0, 0], [1, 0.9, 0.85]);
    a.add(G.cone(0.045, 0.08, 6), face, [0, 0.15, 0.2], [Math.PI / 2, 0, 0]);
    a.add(G.ball(0.02, 1), INK, [0, 0.15, 0.24]);
    eyes(a, 0.2, 0.192, 0.045, 0.02);
    cheeks(a, 0.155, 0.19, 0.075);
    for (const s of [-1, 1]) {
      a.add(G.ball(0.035, 1), face, [s * 0.07, 0.03, 0.08], [0, 0, 0], [1, 0.6, 1.3]);
      a.add(G.ball(0.03, 1), face, [s * 0.08, 0.13, 0.2]);
    }
    heart(a, [0, 0.12, 0.25], 0.055, "#ff6f91");
    return { top: 0.4, head: [0, 0.18, 0.1], headR: 0.15, chest: [0, 0.1, 0.23], back: [0, 0.25, -0.14] };
  },

  // 마무리거북 — 수면 모자를 쓰고 등에 작은 등불 (하루의 마지막 인사)
  closer: (a, p) => {
    const skin = col("#9ccf8a");
    a.add(dome(0.2), p.body, [0, 0.09, 0], [0, 0, 0], [1, 0.75, 1.1]);
    a.add(G.cyl(0.205, 0.19, 0.04, 10), shade(p.body, -0.12), [0, 0.09, 0], [0, 0, 0], [1, 1, 1.1]);
    a.add(G.cyl(0.07, 0.08, 0.02, 6), shade(p.body, 0.12), [0, 0.24, 0]);
    for (let k = 0; k < 6; k++) {
      const ang = (k * Math.PI) / 3;
      a.add(G.cyl(0.05, 0.055, 0.02, 6), shade(p.body, 0.08), [Math.sin(ang) * 0.12, 0.2, Math.cos(ang) * 0.13], [0.55 * Math.cos(ang), 0, -0.55 * Math.sin(ang)]);
    }
    a.segment([0, 0.09, 0.16], [0, 0.14, 0.25], 0.05, 0.05, skin, 6);
    a.add(G.ball(0.085, 1), skin, [0, 0.16, 0.28]);
    eyes(a, 0.18, 0.35, 0.04, 0.018);
    smile(a, 0.14, 0.364, 0.02);
    cheeks(a, 0.15, 0.345, 0.06);
    a.add(G.cone(0.06, 0.13, 6), "#7f74e6", [0.01, 0.27, 0.27], [0.2, 0, -0.35]);
    a.add(G.ball(0.02, 1), "#ffffff", [0.035, 0.335, 0.285]);
    for (const [x, z] of [
      [-0.14, 0.11],
      [0.14, 0.11],
      [-0.14, -0.12],
      [0.14, -0.12],
    ])
      a.add(G.cyl(0.04, 0.045, 0.08, 6), skin, [x, 0.04, z]);
    a.add(G.cone(0.025, 0.07, 4), skin, [0, 0.07, -0.24], [-Math.PI / 2, 0, 0]);
    a.segment([0.09, 0.2, -0.05], [0.09, 0.36, -0.05], 0.006, 0.006, "#6b5a46", 4);
    a.add(G.cone(0.04, 0.035, 6), "#6b5a46", [0.09, 0.43, -0.05]);
    a.add(G.ball(0.03, 1), "#ffd27a", [0.09, 0.39, -0.05], [0, 0, 0], 1, true);
    a.add(G.cyl(0.03, 0.03, 0.01, 6), "#6b5a46", [0.09, 0.36, -0.05]);
    return { top: 0.47, head: [0, 0.16, 0.28], headR: 0.085, chest: [0, 0.1, 0.31], back: [0, 0.28, -0.05] };
  },
};

// 두 번째 버릇 → 작은 소품 (몸 모양과 겹치지 않게 머리 위·옆·가슴·등에 붙인다)
type Acc = (a: Assembler, p: CPal, an: CreatureAnchors) => void;
const headTop = (an: CreatureAnchors): V3 => [an.head[0], an.head[1] + an.headR * 0.92, an.head[2]];

const ACCESSORY: Record<RoleId, Acc> = {
  chatter: (a, p, an) => {
    const y = an.top + 0.06;
    a.add(G.ball(0.045, 1), "#ffffff", [-0.15, y, 0.02], [0, 0, 0], [1.3, 0.85, 0.5]);
    a.add(G.tetra(0.018), "#ffffff", [-0.115, y - 0.045, 0.02]);
    for (const k of [-1, 0, 1]) a.add(G.ball(0.008, 0), p.accent, [-0.15 + k * 0.018, y, 0.045], [0, 0, 0], 1, true);
  },
  laugher: (a, _p, an) => {
    const [x, y, z] = an.head;
    a.add(G.tetra(0.024), "#ffe27a", [x + an.headR + 0.06, y + an.headR * 0.6, z], [0.3, 0.5, 0], 1, true);
    a.add(G.tetra(0.016), "#ffe27a", [x + an.headR + 0.1, y + an.headR * 0.95, z], [0.8, 0.1, 0], 1, true);
  },
  starter: (a, p, an) => {
    const b = headTop(an);
    const top: V3 = [b[0] - 0.06, b[1] + 0.17, b[2] - 0.02];
    a.segment([b[0] - 0.05, b[1] - 0.02, b[2] - 0.02], top, 0.006, 0.006, "#8a6a4f", 4);
    a.add(G.box(0.07, 0.045, 0.006), p.accent, [top[0] + 0.037, top[1] - 0.025, top[2]]);
  },
  nightowl: (a, _p, an) => {
    a.add(G.torus(0.035, 0.011, 3, 10, Math.PI * 1.25), "#fff1a8", [an.head[0] - an.headR - 0.05, an.top + 0.02, an.head[2]], [0, 0, 2.2], 1, true);
  },
  replier: (a, _p, an) => {
    for (const s of [-1, 1]) a.add(G.ball(0.06, 1), "#ffffff", [an.back[0] + s * 0.07, an.back[1] + 0.04, an.back[2] - 0.01], [0, s * 0.5, s * 0.6], [0.35, 0.9, 0.7]);
  },
  asker: (a, _p, an) => {
    const b = headTop(an);
    const tip: V3 = [b[0] + 0.03, b[1] + 0.12, b[2]];
    a.segment([b[0], b[1] - 0.02, b[2]], tip, 0.006, 0.005, "#d9d4e8", 4);
    a.add(G.ball(0.022, 1), "#ffe27a", tip, [0, 0, 0], 1, true);
  },
  sharer: (a, _p, an) => {
    const [x, y, z] = an.chest;
    a.add(G.box(0.07, 0.045, 0.03), "#3b3a4a", [x, y, z + 0.01]);
    a.add(G.cyl(0.015, 0.015, 0.012, 8), "#9fd8ff", [x, y, z + 0.03], [Math.PI / 2, 0, 0], 1, true);
  },
  writer: (a, p, an) => {
    const [x, y, z] = an.head;
    const base: V3 = [x + an.headR * 0.8, y + an.headR * 0.4, z - 0.02];
    a.segment(base, [base[0] + 0.05, base[1] + 0.13, base[2] - 0.02], 0.006, 0.004, "#fffaf0", 4);
    a.add(G.ball(0.03, 1), shade(p.accent, 0.1), [base[0] + 0.035, base[1] + 0.1, base[2] - 0.015], [0, 0, -0.35], [0.35, 1, 0.15]);
  },
  listener: (a, _p, an) => {
    const b = headTop(an);
    a.segment(b, [b[0], b[1] + 0.06, b[2]], 0.005, 0.004, "#5c9a4a", 4);
    leaf(a, [b[0], b[1] + 0.06, b[2]], 0.2, 0.05, "#8fd06e");
    leaf(a, [b[0], b[1] + 0.06, b[2]], Math.PI + 0.2, 0.042, "#8fd06e");
  },
  emoji: (a, _p, an) => {
    a.add(G.gem(0.026), "#ffe27a", [an.head[0] - an.headR - 0.07, an.top - 0.02, an.head[2] + 0.02], [0, 0.4, 0], [1, 1.3, 0.5], true);
  },
  caller: (a, _p, an) => {
    heart(a, [an.chest[0], an.chest[1] + 0.03, an.chest[2] + 0.015], 0.03, "#ff6f91");
  },
  closer: (a, _p, an) => {
    const x = an.head[0] - an.headR - 0.08;
    const y = an.top - 0.05;
    a.add(G.cone(0.025, 0.022, 6), "#6b5a46", [x, y + 0.035, an.head[2]]);
    a.add(G.ball(0.02, 1), "#ffd27a", [x, y, an.head[2]], [0, 0, 0], 1, true);
  },
};

export interface CreatureSpec {
  role: RoleId;
  second: RoleId | null;
  hue: number;
}

export interface BuiltCreature extends BuiltParts {
  anchors: CreatureAnchors;
  /** 기본 도형 수 (테스트용) */
  parts: number;
}

export function buildCreature(spec: CreatureSpec): BuiltCreature {
  const a = new Assembler(makeRng(spec.hue * 7 + spec.role.length));
  const p = palOf(spec.hue);
  const anchors = BUILD[spec.role](a, p);
  if (spec.second && spec.second !== spec.role) ACCESSORY[spec.second](a, p, anchors);
  const parts = a.count;
  return { ...a.build(), anchors, parts };
}

// ───────── 집 ─────────
export type HouseType = "cottage" | "mushroom" | "burrow" | "tower";
export const HOUSE_OF: Record<RoleId, HouseType> = {
  chatter: "tower",
  laugher: "mushroom",
  starter: "cottage",
  nightowl: "tower",
  replier: "burrow",
  asker: "burrow",
  sharer: "cottage",
  writer: "tower",
  listener: "burrow",
  emoji: "mushroom",
  caller: "cottage",
  closer: "burrow",
};

export function buildHouse(role: RoleId, hue: number, seed: number): BuiltParts {
  const a = new Assembler(makeRng(seed));
  const p = palOf(hue);
  const wall = col("#f3e9d8");
  const roof = shade(p.body, -0.06, 0.05);
  const door = col("#6b4b35");
  const win = "#ffe08a";
  switch (HOUSE_OF[role]) {
    case "cottage": {
      a.add(G.box(0.5, 0.34, 0.42), wall, [0, 0.17, 0]);
      a.add(G.cone(0.42, 0.28, 4), roof, [0, 0.48, 0], [0, Math.PI / 4, 0], [1, 1, 0.85]);
      a.add(G.box(0.08, 0.16, 0.08), shade(roof, -0.1), [0.13, 0.55, -0.05]);
      a.add(G.box(0.12, 0.2, 0.02), door, [0, 0.1, 0.212]);
      a.add(G.ball(0.01, 0), "#ffd27a", [0.035, 0.1, 0.225]);
      for (const s of [-1, 1]) a.add(G.box(0.09, 0.08, 0.02), win, [s * 0.16, 0.21, 0.212], [0, 0, 0], 1, true);
      break;
    }
    case "mushroom": {
      a.add(G.cyl(0.2, 0.24, 0.36, 10), wall, [0, 0.18, 0]);
      a.add(dome(0.4, 12), roof, [0, 0.34, 0], [0, 0, 0], [1, 0.62, 1]);
      a.add(G.cyl(0.4, 0.36, 0.04, 12), shade(roof, -0.12), [0, 0.34, 0]);
      for (let k = 0; k < 7; k++) {
        const ang = k * 0.9 + 0.4;
        a.add(G.ball(0.05, 0), "#fff7ec", [Math.sin(ang) * 0.24, 0.53, Math.cos(ang) * 0.24], [0, ang, 0], [1, 0.45, 1]);
      }
      a.add(G.box(0.12, 0.12, 0.02), door, [0, 0.07, 0.226]);
      a.add(G.cyl(0.06, 0.06, 0.02, 10), door, [0, 0.13, 0.226], [Math.PI / 2, 0, 0]);
      a.add(G.cyl(0.04, 0.04, 0.02, 8), win, [0.13, 0.24, 0.17], [Math.PI / 2, 0, -0.65], 1, true);
      break;
    }
    case "burrow": {
      a.add(dome(0.36, 12), mix(col("#7fae6a"), p.body, 0.25), [0, 0, 0], [0, 0, 0], [1, 0.75, 1]);
      a.add(G.torus(0.09, 0.025, 4, 12), roof, [0, 0.095, 0.325]);
      a.add(G.cyl(0.085, 0.085, 0.02, 12), door, [0, 0.095, 0.325], [Math.PI / 2, 0, 0]);
      a.add(G.cyl(0.045, 0.045, 0.02, 8), win, [0.17, 0.17, 0.25], [Math.PI / 2 - 0.5, 0, -0.55], 1, true);
      a.add(G.cyl(0.03, 0.03, 0.14, 6), "#8e93a3", [-0.12, 0.3, -0.08]);
      for (const [x, z] of [
        [0.2, 0.3],
        [-0.22, 0.27],
      ])
        a.add(G.ball(0.025, 0), p.accent, [x, 0.03, z], [0, 0, 0], 1, true);
      break;
    }
    case "tower": {
      a.add(G.cyl(0.19, 0.22, 0.5, 8), col("#e6dccb"), [0, 0.25, 0]);
      a.add(G.cyl(0.25, 0.25, 0.03, 8), shade(roof, -0.12), [0, 0.5, 0]);
      a.add(G.cone(0.27, 0.3, 8), roof, [0, 0.66, 0]);
      a.add(G.box(0.11, 0.18, 0.02), door, [0, 0.09, 0.205]);
      a.add(G.box(0.07, 0.07, 0.02), win, [0, 0.27, 0.197], [0, 0, 0], 1, true);
      a.add(G.box(0.07, 0.07, 0.02), win, [0, 0.4, 0.192], [0, 0, 0], 1, true);
      a.segment([0, 0.79, 0], [0, 0.93, 0], 0.006, 0.006, "#d9d4e8", 4);
      a.add(G.box(0.09, 0.05, 0.006), p.accent, [0.045, 0.9, 0]);
      break;
    }
  }
  // 우체통 + 디딤돌 (모든 집)
  a.segment([0.31, 0, 0.22], [0.31, 0.16, 0.22], 0.012, 0.012, "#7a5a40", 4);
  a.add(G.box(0.08, 0.06, 0.1), p.accent, [0.31, 0.19, 0.22]);
  a.add(G.rock(1), "#a7a3b5", [0, 0.012, 0.36], [0, 0.4, 0], [0.08, 0.02, 0.06]);
  return a.build();
}
