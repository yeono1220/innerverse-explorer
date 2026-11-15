// 대표 감정별 형태 계열 7종 + 두 번째 감정의 보조 장식 + 흙바닥 받침.
// 계열은 감정 언어를 지킨다(기쁨=꽃나무, 차분=돌탑, 사랑=하트꽃, 슬픔=비구름 기억돌,
// 분노=불꽃 결정, 긴장=시계탑, 공허=열린 새장). 대신 모든 치수·개수·기울기·색이
// 감정 비율(params)과 seed 로 연속적으로 달라져서, 같은 계열이라도 일기마다 모양이 다르다.
//
// 좌표 규칙: 바닥 y=0, 정면 +z, 단위 공간에서 높이 약 0.6~1.1.
import * as THREE from "three";
import { Assembler, G, addV, col, dirOf, mix, shade, type V3 } from "./assembler";
import { EMO_HEX, gear, heart, leaf, type Pal } from "./parts";
import type { Emo7, SpecimenParams } from "./types";

type Archetype = (a: Assembler, p: SpecimenParams, P: Pal) => void;

const PI = Math.PI;
const deg = THREE.MathUtils.degToRad;

/** 기쁨 — 꽃나무: 줄기 + 가지(2~5, 2차 가지) + 잎 덩어리 + 빛나는 꽃 */
const joyTree: Archetype = (a, p, P) => {
  const r = a.rng;
  const H = 0.38 + 0.26 * p.height;
  const lean = (r.next() - 0.5) * 0.14 * (0.35 + p.jitter);
  const top: V3 = [lean, H, lean * 0.5];
  a.segment([0, 0, 0], top, 0.055, 0.034, P.wood, 6);
  const tips: Array<{ at: V3; size: number }> = [{ at: top, size: 1.25 }];
  const n = 2 + Math.round(p.count * 3);
  for (let i = 0; i < n; i++) {
    const az = (i / n) * PI * 2 + r.range(-0.45, 0.45);
    const t = r.range(0.6, 0.94);
    const start: V3 = [top[0] * t, H * t, top[2] * t];
    const elev = deg(r.range(28, 62) - p.droop * 48 + (r.next() - 0.5) * 20 * p.jitter);
    const L = (0.17 + 0.15 * p.spread) * r.range(0.8, 1.15);
    const end = addV(start, dirOf(az, elev), L);
    a.segment(start, end, 0.028, 0.016, P.wood, 5);
    tips.push({ at: end, size: 1 });
    if (p.count > 0.5 && r.chance(0.55)) {
      const end2 = addV(end, dirOf(az + r.range(-0.9, 0.9), elev + r.range(0.1, 0.45)), L * 0.55);
      a.segment(end, end2, 0.016, 0.009, P.wood, 4);
      tips.push({ at: end2, size: 0.75 });
    }
  }
  const blossom = p.bloom > 0.35 && r.chance(0.5) ? mix(P.main, col(EMO_HEX.love), 0.5) : P.main;
  for (const tip of tips) {
    const rr = r.range(0.1, 0.14) * tip.size;
    const c: V3 = [tip.at[0], tip.at[1] - p.droop * 0.05, tip.at[2]];
    a.add(G.ball(rr, 0), shade(P.leaf, r.range(-0.06, 0.05)), c, [r.next() * 3, r.next() * 3, 0], [1, 0.82, 1]);
    const nb = 1 + Math.round(p.bloom * 3 * tip.size);
    for (let k = 0; k < nb; k++) {
      const d = dirOf(r.next() * PI * 2, deg(r.range(-10, 70)));
      const pos = addV(c, [d[0] * 0.95, d[1] * 0.8, d[2] * 0.95], rr);
      a.add(G.ball(r.range(0.026, 0.04), 0), r.chance(0.8) ? blossom : P.accent, pos, [0, 0, 0], 1, true);
    }
    if (p.droop > 0.35 && tip.size <= 1) {
      a.segment(c, [c[0] * 1.06, c[1] - 0.1 - 0.12 * p.droop, c[2] * 1.06], 0.008, 0.004, P.leaf, 3);
    }
  }
};

/** 차분 — 돌탑: 3~6단 돌 + 이끼 + (꽃 기운이 있으면) 새싹 + 잔물결 */
const calmCairn: Archetype = (a, p, P) => {
  const r = a.rng;
  const n = 3 + Math.round(p.count * 3);
  let y = 0;
  let rad = 0.17 + 0.07 * p.spread;
  let topY = 0;
  let topXZ: [number, number] = [0, 0];
  for (let i = 0; i < n; i++) {
    const h = rad * r.range(0.5, 0.62);
    const off = 0.012 + p.jitter * 0.035;
    const x = r.range(-off, off);
    const z = r.range(-off, off);
    const tilt = 0.18 * p.jitter;
    a.add(G.rock(1), shade(P.stone, r.range(-0.07, 0.06)), [x, y + h * 0.8, z], [r.range(-tilt, tilt), r.next() * 6.28, r.range(-tilt, tilt)], [rad, h, rad * r.range(0.85, 1)]);
    if (r.chance(0.3 + 0.4 * p.bloom)) {
      a.add(G.ball(rad * 0.45, 0), shade(P.leaf, -0.05), [x + rad * 0.3, y + h * 1.45, z + rad * 0.1], [0, r.next() * 6, 0], [1, 0.32, 1]);
    }
    topY = y + h * 1.6;
    topXZ = [x, z];
    y += h * 1.55;
    rad *= r.range(0.7, 0.82);
  }
  if (p.bloom > 0.25) {
    const s: V3 = [topXZ[0], topY - 0.01, topXZ[1]];
    const e: V3 = [topXZ[0], topY + 0.09 + 0.05 * p.bloom, topXZ[1]];
    a.segment(s, e, 0.006, 0.005, P.leaf, 4);
    leaf(a, e, 0, 0.05, P.leaf, 0.5);
    leaf(a, e, PI, 0.05, P.leaf, 0.5);
    if (p.bloom > 0.5) a.add(G.ball(0.018, 0), P.main, [e[0], e[1] + 0.012, e[2]], [0, 0, 0], 1, true);
  }
  a.add(G.torus(0.3, 0.007, 3, 28), P.glow, [0, 0.008, 0], [PI / 2, 0, 0], 1, true);
  if (p.count > 0.5) a.add(G.torus(0.37, 0.005, 3, 30), P.glow, [0, 0.008, 0], [PI / 2, 0, 0], 1, true);
};

/** 사랑 — 하트꽃: 1~3송이, 꽃잎 5~8장, 가운데 빛나는 하트 */
const loveBloom: Archetype = (a, p, P) => {
  const r = a.rng;
  const m = 1 + Math.round(p.count * 2);
  const stem = shade(P.leaf, -0.06);
  for (let j = 0; j < m; j++) {
    const main = j === 0;
    const az = main ? 0 : (j / m) * PI * 2 + r.range(-0.5, 0.5);
    const dist = main ? 0 : r.range(0.12, 0.2);
    const base: V3 = [Math.sin(az) * dist, 0, Math.cos(az) * dist];
    const H = (main ? 0.52 + 0.3 * p.height : 0.3 + 0.18 * p.height) * r.range(0.9, 1.1);
    const bend = r.range(-0.08, 0.08) + (main ? 0 : Math.sin(az) * 0.05);
    const mid: V3 = [base[0] + bend * 0.5, H * 0.5, base[2] + bend * 0.3];
    const top: V3 = [base[0] + bend, H, base[2] + bend * 0.6];
    a.segment(base, mid, 0.02, 0.016, stem, 5);
    a.segment(mid, top, 0.016, 0.012, stem, 5);
    leaf(a, mid, az + 1.3 + r.range(-0.3, 0.3), main ? 0.1 : 0.075, P.leaf, 0.35);
    if (main) leaf(a, [mid[0], mid[1] - 0.08, mid[2]], az - 1.6, 0.085, P.leaf, 0.3);
    const petals = 5 + Math.round(p.bloom * 3);
    const tilt = deg(52 - p.droop * 40);
    const R = main ? 0.085 : 0.062;
    const headTilt: V3 = [r.range(-0.2, 0.2) - p.droop * 0.4, 0, r.range(-0.2, 0.2)];
    a.within(top, headTilt, main ? 1 : 0.8, () => {
      for (let k = 0; k < petals; k++) {
        const ang = (k / petals) * PI * 2 + r.range(-0.08, 0.08);
        a.add(G.ball(1, 0), shade(P.main, r.range(-0.05, 0.08)), [Math.sin(ang) * R, 0.02, Math.cos(ang) * R], [0, ang - PI / 2, tilt], [0.075, 0.022, 0.045]);
      }
      heart(a, [0, 0.06, 0.01], 0.045, P.glow, true);
    });
  }
};

/** 슬픔 — 비구름 기억돌: 둥근 돌 + 늘어진 버들 + 구름과 빗방울 + 웅덩이 */
const sadRain: Archetype = (a, p, P) => {
  const r = a.rng;
  const sr = 0.16 + 0.05 * p.spread;
  a.add(G.ball(1, 1), shade(P.stone, -0.02), [0, sr * 0.62, 0], [0, r.next() * 6, 0], [sr * 1.15, sr * 0.72, sr]);
  a.add(G.ball(1, 0), shade(P.leaf, -0.04), [sr * 0.1, sr * 1.16, 0], [0, r.next() * 6, 0], [sr * 0.7, sr * 0.18, sr * 0.6]);
  // 버들 새싹
  const w: V3 = [-sr * 1.25, 0, sr * 0.35];
  const wh = 0.34 + 0.2 * p.height;
  const wtop: V3 = [w[0] + 0.02, wh, w[2]];
  a.segment(w, wtop, 0.014, 0.009, P.wood, 4);
  const strands = 3 + Math.round(p.count * 3);
  for (let k = 0; k < strands; k++) {
    const az = (k / strands) * PI * 2 + r.range(-0.3, 0.3);
    const L = 0.12 + 0.12 * p.droop;
    const p1: V3 = [wtop[0] + Math.sin(az) * 0.06, wh + 0.02, wtop[2] + Math.cos(az) * 0.06];
    const p2: V3 = [wtop[0] + Math.sin(az) * 0.105, wh - L * 0.45, wtop[2] + Math.cos(az) * 0.105];
    const p3: V3 = [wtop[0] + Math.sin(az) * 0.125, wh - L, wtop[2] + Math.cos(az) * 0.125];
    a.segment(wtop, p1, 0.006, 0.005, P.leaf, 3);
    a.segment(p1, p2, 0.005, 0.004, P.leaf, 3);
    a.segment(p2, p3, 0.004, 0.003, P.leaf, 3);
    a.add(G.ball(0.016, 0), P.leaf, p3);
  }
  // 구름
  const cy = 0.7 + 0.2 * p.height;
  const cs = 0.12 + 0.06 * p.count;
  const cloud = mix(P.cream, col("#b8c4dc"), 0.45);
  const cx = sr * 0.25;
  ([[-0.9, 0, 0, 0.75], [0, 0.35, 0, 1], [0.95, 0.02, 0, 0.8], [0.2, -0.05, 0.5, 0.7], [-0.4, 0.1, -0.4, 0.65]] as const).forEach(([dx, dy, dz, s]) =>
    a.add(G.ball(cs * s, 1), shade(cloud, r.range(-0.04, 0.03)), [cx + dx * cs, cy + dy * cs, dz * cs]),
  );
  const drops = 3 + Math.round(p.count * 4 + p.droop * 3);
  for (let k = 0; k < drops; k++) {
    const x = cx + r.range(-cs * 1.3, cs * 1.3);
    const z = r.range(-cs * 0.5, cs * 0.5);
    const y = r.range(0.2, cy - cs * 0.7);
    a.add(G.ball(1, 0), P.glow, [x, y, z], [0, 0, 0], [0.011, 0.028, 0.011], true);
  }
  a.add(G.disc(0.2, 0.012, 12), mix(P.main, P.cream, 0.25), [sr * 0.7, 0.006, sr * 1.0], [0, 0, 0], [1, 1, 0.7]);
};

/** 분노 — 불꽃 결정: 그을린 받침 + 바깥으로 뻗는 결정 3~8개 + 떠오르는 불씨 */
const angerCrystal: Archetype = (a, p, P) => {
  const r = a.rng;
  a.add(G.rock(1), shade(P.dark, 0.03), [0, 0.05, 0], [0, r.next() * 6, 0], [0.24, 0.09, 0.22]);
  const n = 3 + Math.round(p.count * 5);
  for (let k = 0; k < n; k++) {
    const az = (k / n) * PI * 2 + r.range(-0.3, 0.3);
    const tilt = deg(k === 0 ? r.range(0, 8) : r.range(12, 22 + 30 * p.jitter));
    const h = k === 0 ? 0.6 + 0.3 * p.height : r.range(0.26, 0.52) * (0.7 + 0.5 * p.height);
    const w = h * r.range(0.13, 0.18);
    const dist = k === 0 ? 0 : r.range(0.05, 0.12);
    const base: V3 = [Math.sin(az) * dist, 0.07, Math.cos(az) * dist];
    const dir = dirOf(az, PI / 2 - tilt);
    a.along(G.gem(1), shade(P.main, r.range(-0.1, 0.05)), addV(base, dir, h * 0.5), dir, [w, h * 0.5, w], r.next() * PI);
    a.along(G.gem(1), P.glow, addV(base, dir, h * 0.86), dir, [w * 0.5, h * 0.16, w * 0.5], 0, true);
  }
  const embers = 2 + Math.round(p.glow * 4);
  for (let k = 0; k < embers; k++) {
    a.add(G.tetra(r.range(0.014, 0.024)), P.glow, [r.range(-0.22, 0.22), r.range(0.55, 1.0), r.range(-0.2, 0.2)], [r.next() * 3, r.next() * 3, r.next() * 3], 1, true);
  }
};

/** 긴장 — 시계탑: 2~5층(비틀림) + 시계 + 지붕 + 첨탑 불빛 + (긴장이 크면) 톱니바퀴 */
const tensionTower: Archetype = (a, p, P) => {
  const r = a.rng;
  const floors = 2 + Math.min(3, Math.round(p.height * 2 + p.count));
  const sides = r.chance(0.5) ? 4 : 6;
  const off = PI / sides;
  let w = 0.15 + 0.05 * p.spread;
  let twist = 0;
  a.add(G.cyl(w * 1.35, w * 1.5, 0.05, sides), shade(P.stone, -0.05), [0, 0.025, 0], [0, off, 0]);
  let y = 0.05;
  let clockY = 0;
  let clockW = w;
  let clockTwist = 0;
  let clockH = 0.14;
  for (let i = 0; i < floors; i++) {
    const h = r.range(0.12, 0.17);
    twist += (r.next() - 0.5) * 0.55 * p.jitter;
    a.add(G.cyl(w * 0.94, w, h, sides), shade(P.main, -0.04 * i + r.range(-0.03, 0.03)), [0, y + h / 2, 0], [0, twist + off, 0]);
    a.add(G.cyl(w * 1.08, w * 1.08, 0.022, sides), shade(P.main, -0.2), [0, y + h + 0.011, 0], [0, twist + off, 0]);
    if (i < floors - 1 && r.chance(0.75)) {
      const ap = w * 0.97 * Math.cos(off);
      a.within([0, y + h * 0.5, 0], [0, twist, 0], 1, () => a.add(G.box(w * 0.32, h * 0.42, 0.012), P.dark, [0, 0, ap]));
    }
    clockY = y + h * 0.5;
    clockW = w * 0.94;
    clockTwist = twist;
    clockH = h;
    y += h + 0.022;
    w *= r.range(0.84, 0.92);
  }
  const ap = clockW * Math.cos(off);
  // 문자판은 한 면(육각이면 좁음)과 한 층 높이 안에 들어가게
  const cr = Math.min(clockW * Math.min(0.62, 0.9 * Math.sin(off)), clockH * 0.44);
  const hour = r.next() * PI * 2;
  const minute = r.next() * PI * 2;
  for (const back of [false, true]) {
    a.within([0, clockY, 0], [0, clockTwist + (back ? PI : 0), 0], 1, () => {
      a.add(G.disc(cr, 0.012, 14), P.cream, [0, 0, ap], [PI / 2, 0, 0], 1, true);
      a.add(G.box(0.008, cr * 0.58, 0.006), P.dark, [Math.sin(hour) * cr * 0.26, Math.cos(hour) * cr * 0.26, ap + 0.009], [0, 0, -hour]);
      a.add(G.box(0.006, cr * 0.84, 0.006), P.dark, [Math.sin(minute) * cr * 0.39, Math.cos(minute) * cr * 0.39, ap + 0.01], [0, 0, -minute]);
    });
  }
  const roofH = 0.15 + 0.08 * p.height;
  a.add(G.cone(w * 1.3, roofH, sides), shade(P.dark, 0.08), [0, y + roofH / 2, 0], [0, twist + off, 0]);
  a.segment([0, y + roofH * 0.9, 0], [0, y + roofH + 0.05, 0], 0.005, 0.004, P.metal, 4);
  a.add(G.ball(0.02, 0), P.glow, [0, y + roofH + 0.06, 0], [0, 0, 0], 1, true);
  if (p.jitter > 0.3) gear(a, [w * 1.9, 0.18 + 0.1 * p.height, 0.02], 0.065, P.metal, r.next());
  if (p.jitter > 0.6) gear(a, [-w * 1.8, 0.1, -0.02], 0.045, shade(P.metal, -0.1), r.next());
};

/** 공허 — 열린 새장: 받침 + 창살(앞 한 칸은 열린 문) + 돔 + 안의 작은 빛 + 문 밖으로 나가는 깃털 */
const emptyCage: Archetype = (a, p, P) => {
  const r = a.rng;
  const R = 0.17 + 0.05 * p.spread;
  const H = 0.36 + 0.18 * p.height;
  a.add(G.disc(R * 1.15, 0.035, 14), shade(P.dark, 0.06), [0, 0.0175, 0]);
  const bars = 8 + 2 * Math.round(p.count * 2);
  for (let i = 1; i < bars; i++) {
    const t = (i / bars) * PI * 2;
    a.segment([Math.sin(t) * R, 0.035, Math.cos(t) * R], [Math.sin(t) * R, H, Math.cos(t) * R], 0.007, 0.007, P.metal, 4);
  }
  a.add(G.torus(R, 0.009, 4, 20), P.metal, [0, H, 0], [PI / 2, 0, 0]);
  a.add(G.torus(R, 0.007, 4, 14, PI), P.metal, [0, H, 0], [0, 0, 0]);
  a.add(G.torus(R, 0.007, 4, 14, PI), P.metal, [0, H, 0], [0, PI / 2, 0]);
  a.add(G.torus(0.032, 0.007, 4, 10), P.metal, [0, H + R + 0.03, 0]);
  // 열린 문: 1번 창살을 경첩으로 바깥쪽으로 젖혀진 문짝
  const t1 = (1 / bars) * PI * 2;
  const hinge: V3 = [Math.sin(t1) * R, 0.035, Math.cos(t1) * R];
  const doorW = 2 * R * Math.sin(PI / bars) * 2;
  const open = deg(65 + r.range(-10, 15));
  a.within(hinge, [0, PI + open, 0], 1, () => {
    const hgt = H - 0.035;
    a.segment([0, 0, 0], [0, hgt, 0], 0.006, 0.006, P.metal, 4);
    a.segment([doorW, 0, 0], [doorW, hgt, 0], 0.006, 0.006, P.metal, 4);
    a.segment([0, 0, 0], [doorW, 0, 0], 0.006, 0.006, P.metal, 4);
    a.segment([0, hgt, 0], [doorW, hgt, 0], 0.006, 0.006, P.metal, 4);
    a.segment([doorW / 2, 0, 0], [doorW / 2, hgt, 0], 0.005, 0.005, P.metal, 4);
  });
  // 홰 + 안의 작은 빛(희망)
  a.segment([-R * 0.8, H * 0.55, -0.02], [R * 0.8, H * 0.55, -0.02], 0.006, 0.006, P.wood, 4);
  if (p.bloom > 0.08 || r.chance(0.6)) a.add(G.ball(0.03 + 0.02 * p.bloom, 1), P.glow, [0, H * 0.32, 0], [0, 0, 0], 1, true);
  const feathers = 1 + Math.round(p.count * 2);
  for (let k = 0; k < feathers; k++) {
    a.add(G.ball(1, 0), mix(P.cream, P.main, 0.3), [r.range(-0.12, 0.12), H * r.range(0.45, 1.15), R + r.range(0.08, 0.3)], [r.range(-0.5, 0.5), r.next() * 6, r.range(-0.8, 0.8)], [0.045, 0.006, 0.015], true);
  }
};

export const ARCHETYPES: Record<Emo7, Archetype> = {
  joy: joyTree,
  calm: calmCairn,
  love: loveBloom,
  sad: sadRain,
  anger: angerCrystal,
  tension: tensionTower,
  empty: emptyCage,
};

export const ARCHETYPE_NAME: Record<Emo7, string> = {
  joy: "꽃나무",
  calm: "돌탑",
  love: "하트꽃",
  sad: "비구름 기억돌",
  anger: "불꽃 결정",
  tension: "시계탑",
  empty: "열린 새장",
};

/** 두 번째 감정의 작은 보조 장식 (높이 약 0.1) */
export const ACCENTS: Record<Emo7, (a: Assembler, P: Pal) => void> = {
  joy: (a, P) => {
    a.segment([0, 0, 0], [0, 0.11, 0], 0.005, 0.004, P.leaf, 4);
    for (let k = 0; k < 5; k++) {
      const t = (k / 5) * PI * 2;
      a.add(G.ball(0.016, 0), EMO_HEX.joy, [Math.sin(t) * 0.02, 0.115, Math.cos(t) * 0.02], [0, 0, 0], 1, true);
    }
    a.add(G.ball(0.011, 0), "#fff3c4", [0, 0.119, 0], [0, 0, 0], 1, true);
  },
  calm: (a, P) => {
    a.add(G.rock(1), P.stone, [0, 0.02, 0], [0, a.rng.next() * 6, 0], [0.045, 0.022, 0.04]);
    a.add(G.rock(1), shade(P.stone, 0.06), [0.005, 0.052, 0], [0, a.rng.next() * 6, 0], [0.03, 0.015, 0.027]);
  },
  love: (a, P) => {
    a.segment([0, 0, 0], [0, 0.07, 0], 0.005, 0.004, P.leaf, 4);
    heart(a, [0, 0.095, 0], 0.03, EMO_HEX.love, true);
  },
  sad: (a) => {
    a.add(G.ball(0.03, 1), EMO_HEX.sad, [0, 0.04, 0], [0, 0, 0], [1, 1.05, 1], true);
    a.add(G.cone(0.021, 0.04, 8), EMO_HEX.sad, [0, 0.081, 0], [0, 0, 0], 1, true);
  },
  anger: (a) => {
    a.along(G.gem(1), EMO_HEX.anger, [0, 0.06, 0], [0.25, 1, 0.1], [0.03, 0.07, 0.03]);
    a.along(G.gem(1), "#ffd2a8", [0.02, 0.115, 0.008], [0.25, 1, 0.1], [0.014, 0.025, 0.014], 0, true);
  },
  tension: (a) => {
    gear(a, [0, 0.055, 0], 0.045, EMO_HEX.tension, a.rng.next());
  },
  empty: (a) => {
    a.add(G.torus(0.04, 0.008, 4, 16), EMO_HEX.empty, [0, 0.048, 0]);
  },
};

export const ACCENT_NAME: Record<Emo7, string> = {
  joy: "작은 꽃",
  calm: "조약돌",
  love: "작은 하트",
  sad: "물방울",
  anger: "불씨 결정",
  tension: "톱니바퀴",
  empty: "빈 고리",
};

/** 둥근 흙바닥 받침 (윗면 y=0) — 실험실·카드용 */
export function buildGround(a: Assembler, p: SpecimenParams, P: Pal): void {
  const r = a.rng;
  a.add(G.cyl(0.5, 0.56, 0.09, 9), P.ground, [0, -0.045, 0], [0, r.next() * 1.2, 0]);
  a.add(G.cyl(0.565, 0.6, 0.05, 9), shade(P.ground, -0.12), [0, -0.115, 0], [0, r.next() * 1.2, 0]);
  const tufts = 2 + Math.round(p.bloom * 4 + (1 - p.droop) * 2);
  for (let k = 0; k < tufts; k++) {
    const rr = r.range(0.2, 0.44);
    const az = r.next() * PI * 2;
    a.add(G.cone(0.022, r.range(0.04, 0.07), 4), mix(P.leaf, P.ground, 0.25), [Math.sin(az) * rr, 0.02, Math.cos(az) * rr], [r.range(-0.2, 0.2), 0, r.range(-0.2, 0.2)]);
  }
  const pebbles = 2 + r.int(0, 2);
  for (let k = 0; k < pebbles; k++) {
    const rr = r.range(0.22, 0.46);
    const az = r.next() * PI * 2;
    a.add(G.rock(1), shade(P.stone, r.range(-0.05, 0.05)), [Math.sin(az) * rr, 0.008, Math.cos(az) * rr], [0, r.next() * 6, 0], [0.03, 0.018, 0.026]);
  }
  if (p.bloom > 0.5) {
    for (let k = 0; k < 2; k++) {
      const rr = r.range(0.25, 0.44);
      const az = r.next() * PI * 2;
      a.add(G.ball(0.016, 0), P.main, [Math.sin(az) * rr, 0.03, Math.cos(az) * rr], [0, 0, 0], 1, true);
    }
  }
}
