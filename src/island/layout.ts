// 떠 있는 섬의 배치 규칙 (순수 함수, React·Three 의존 없음).
//
// 일기는 오래된 것부터 가운데(관측소 광장 바깥)에서 바깥쪽으로, 해바라기 씨앗처럼 나선을 그리며 자리를 받는다.
//   r_i = c·√(i + k0), θ_i = i · 황금각  →  자리마다 차지하는 넓이가 같아서 서로 겹치지 않고,
//   새 일기는 항상 가장자리에 붙는다(기존 자리는 절대 움직이지 않음). 일기가 쌓일수록 섬이 넓어진다.
import type { GrowthStage } from "@/diorama/growth";

/** 나선 간격 c — 이웃한 표본 중심 사이 거리 약 1.0 */
export const PLOT_SPACING = 0.6;
/** 가운데 관측소 광장 반지름 (표본을 놓지 않는 곳) */
export const PLAZA_RADIUS = 1.4;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const K0 = (PLAZA_RADIUS / PLOT_SPACING) ** 2;

export interface Plot {
  x: number;
  z: number;
  /** 섬 중심에서의 거리 */
  r: number;
}

/** i 번째(0 = 가장 오래된) 일기의 자리 */
export function plotAt(i: number): Plot {
  const r = PLOT_SPACING * Math.sqrt(i + K0);
  const a = i * GOLDEN;
  return { x: Math.sin(a) * r, z: Math.cos(a) * r, r };
}

export function islandLayout(n: number): Plot[] {
  return Array.from({ length: Math.max(0, n) }, (_, i) => plotAt(i));
}

/** 일기 n 편을 담는 섬의 반지름 (가장 바깥 표본 + 여백) */
export function islandRadius(n: number): number {
  return Math.max(2.2, PLOT_SPACING * Math.sqrt(Math.max(0, n - 1) + K0) + 0.85);
}

/** 기록한 날 수 (같은 날 여러 편은 하루) */
export function recordedDays(dates: string[]): number {
  return new Set(dates.filter(Boolean).map((d) => d.slice(0, 10))).size;
}

/**
 * 누적 기록일 → 모모 단계. 연속일 필요 없고 절대 내려가지 않는다
 * (HANDOFF_3D_CORE.md 의 새 성장 규칙 시안: 1·2·3·5·7·10·14일).
 */
const STAGE_DAYS = [1, 2, 3, 5, 7, 10, 14];
export function growthStageFromDays(days: number): GrowthStage {
  let stage = 1;
  STAGE_DAYS.forEach((d, i) => {
    if (days >= d) stage = i + 1;
  });
  return stage as GrowthStage;
}

/** 로컬 날짜 YYYY-MM-DD (UTC 로 하루 밀리지 않게) */
export function localDate(offsetDays = 0, now = new Date()): string {
  const d = new Date(now);
  d.setDate(d.getDate() + offsetDays);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
