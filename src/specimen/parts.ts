// 표본 여러 곳에서 같이 쓰는 작은 부품(하트·톱니바퀴·잎)과 색 묶음(Pal).
import * as THREE from "three";
import { EMOTION_COLORS } from "@/lib/emotionColors";
import { LABEL_OF, type Emo7 } from "@/glass-momo/constants";
import { Assembler, G, col, mix, shade, type V3 } from "./assembler";
import type { SpecimenRecipe } from "./types";

/** 빌드 시점의 색 묶음 (설계도의 hex 5개 + 그로부터 파생한 중성색) */
export interface Pal {
  main: THREE.Color;
  accent: THREE.Color;
  glow: THREE.Color;
  leaf: THREE.Color;
  ground: THREE.Color;
  wood: THREE.Color;
  stone: THREE.Color;
  cream: THREE.Color;
  dark: THREE.Color;
  metal: THREE.Color;
}

export const EMO_HEX: Record<Emo7, string> = {
  joy: EMOTION_COLORS[LABEL_OF.joy],
  calm: EMOTION_COLORS[LABEL_OF.calm],
  love: EMOTION_COLORS[LABEL_OF.love],
  sad: EMOTION_COLORS[LABEL_OF.sad],
  anger: EMOTION_COLORS[LABEL_OF.anger],
  tension: EMOTION_COLORS[LABEL_OF.tension],
  empty: EMOTION_COLORS[LABEL_OF.empty],
};

export function paletteOf(recipe: SpecimenRecipe): Pal {
  const main = col(recipe.palette.main);
  return {
    main,
    accent: col(recipe.palette.accent),
    glow: col(recipe.palette.glow),
    leaf: col(recipe.palette.leaf),
    ground: col(recipe.palette.ground),
    wood: mix(col("#7a5236"), main, 0.08),
    stone: mix(col("#8e93a3"), main, 0.12),
    cream: col("#f4eee2"),
    dark: mix(col("#2e2a3d"), main, 0.1),
    metal: mix(col("#a29cbc"), main, 0.15),
  };
}

/** 정면(+z)을 보는 하트. s = 대략적인 반폭 */
export function heart(a: Assembler, pos: V3, s: number, color: THREE.ColorRepresentation, glow = true): void {
  a.within(pos, [0, 0, 0], 1, () => {
    a.add(G.ball(s * 0.58, 1), color, [-s * 0.42, s * 0.18, 0], [0, 0, 0], [1, 1, 0.62], glow);
    a.add(G.ball(s * 0.58, 1), color, [s * 0.42, s * 0.18, 0], [0, 0, 0], [1, 1, 0.62], glow);
    a.add(G.cone(s * 0.98, s * 1.25, 8), color, [0, -s * 0.42, 0], [Math.PI, 0, 0], [1, 1, 0.62], glow);
  });
}

/** 세워진 톱니바퀴 (정면 +z). r = 바깥 반지름 */
export function gear(a: Assembler, pos: V3, r: number, color: THREE.ColorRepresentation, spin = 0): void {
  a.within(pos, [0, 0, spin], 1, () => {
    a.add(G.torus(r * 0.72, r * 0.2, 4, 12), color);
    const teeth = 8;
    for (let k = 0; k < teeth; k++) {
      const t = (k / teeth) * Math.PI * 2;
      a.add(G.box(r * 0.28, r * 0.32, r * 0.3), color, [Math.cos(t) * r * 0.95, Math.sin(t) * r * 0.95, 0], [0, 0, t]);
    }
    a.add(G.cyl(r * 0.18, r * 0.18, r * 0.34, 6), shade(col(color), -0.15), [0, 0, 0], [Math.PI / 2, 0, 0]);
  });
}

/** 납작한 잎 하나 (줄기 위 pos 에서 az 방향으로 비스듬히) */
export function leaf(a: Assembler, pos: V3, az: number, len: number, color: THREE.ColorRepresentation, lift = 0.5): void {
  a.within(pos, [0, az, 0], 1, () => {
    a.add(G.ball(1, 0), color, [len * 0.55, len * 0.12, 0], [0, 0, lift], [len * 0.6, len * 0.14, len * 0.28]);
  });
}
