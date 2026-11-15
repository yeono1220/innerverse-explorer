// 일기 목록 → 행성 위 구조물 배치 (deterministic).
// 일기 id를 해시 → (lat, lon, variation seed). 같은 일기는 항상 같은 자리에.
import type { DiaryEntry } from "@/store/diaryStore";
import { EMOTION_TO_STRUCTURE, emotionLabelToKey, type StructureType } from "./constants";

export interface PlacedStructure {
  id: string;
  type: StructureType;
  lat: number; // -PI*0.45 ~ PI*0.45
  lon: number; // 0 ~ 2PI
  seed: number; // variation 0~1
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** 행성 표면 굴곡 — Planet.tsx·HomeAvatarStage 의 지형 노이즈와 같은 식. 반지름 R 구 위 방향 dir 에서의 배율(1±0.04). */
export function planetSurfaceScale(dir: { x: number; y: number; z: number }, R: number): number {
  return 1 + Math.sin(dir.x * R * 3.1) * Math.cos(dir.y * R * 2.7) * Math.sin(dir.z * R * 2.3) * 0.04;
}

const LAT_LIMIT = Math.PI * 0.45;

export function placeStructures(entries: DiaryEntry[]): PlacedStructure[] {
  return entries.map((e) => {
    const h = hash(e.id);
    // 위도를 넓이 기준으로 고르게(asin) — 각도로 고르게 뽑으면 극 근처가 3~4배 빽빽해진다
    const lat = Math.asin(((h % 1000) / 1000 * 2 - 1) * Math.sin(LAT_LIMIT));
    const lon = (((h >> 10) % 1000) / 1000) * Math.PI * 2;
    const seed = ((h >> 20) % 1000) / 1000;
    return {
      id: e.id,
      type: EMOTION_TO_STRUCTURE[emotionLabelToKey(e.primary)],
      lat,
      lon,
      seed,
    };
  });
}
