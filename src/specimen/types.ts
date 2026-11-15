// 일기 → 3D 표본(specimen) 파이프라인의 데이터 계약.
//
//   일기(DiaryLike) ──extractFeatures──► 특징(DiaryFeatures) ──recipeFromFeatures──► 설계도(SpecimenRecipe, JSON)
//                                                                                  └─buildSpecimen──► 3D 지오메트리
//
// 설계도는 순수 JSON 이다. 지금은 규칙 기반 생성기가 만들지만, 나중에 LLM·디자이너가 같은 형식을 내면
// normalizeRecipe 로 검증해서 그대로 렌더할 수 있다(렌더러 수정 없이 다양성을 늘리는 확장 지점).
import type { Emo7 } from "@/glass-momo/constants";
import type { EmotionLabel } from "@/store/diaryStore";

export type { Emo7 };

/** 일기 문장에서 찾아 표본 옆에 놓는 소품 */
export const MOTIF_IDS = [
  "umbrella", "snowman", "sun", "moon", "star", "coffee", "books", "laptop", "phone", "note",
  "cake", "gift", "bowl", "cat", "dog", "dumbbell", "flag", "bicycle", "pond", "mountain",
  "bench", "house", "letter", "camera", "plane", "film", "game", "plant", "coins", "bus",
  "friends", "balloon", "alarm", "voice",
] as const;
export type MotifId = (typeof MOTIF_IDS)[number];

/** 0~1 로 정규화된 모양 조절값 (size 만 0.6~1.4) */
export interface SpecimenParams {
  /** 전체 크기 배율 */
  size: number;
  /** 키 */
  height: number;
  /** 옆으로 퍼짐·안정감 */
  spread: number;
  /** 가지·돌·꽃·창살 같은 하위 요소 개수 */
  count: number;
  /** 아래로 처짐 (슬픔) */
  droop: number;
  /** 불규칙·날카로움 (긴장·분노) */
  jitter: number;
  /** 꽃·장식 (기쁨·사랑) */
  bloom: number;
  /** 발광량 (각성도) */
  glow: number;
}

export interface SpecimenPaletteHex {
  main: string;
  accent: string;
  glow: string;
  leaf: string;
  ground: string;
}

export interface SpecimenRecipe {
  v: 1;
  seed: number;
  /** 대표 감정 → 형태 계열 (꽃나무·돌탑·하트꽃·비구름 기억돌·불꽃 결정·시계탑·열린 새장) */
  archetype: Emo7;
  /** 두 번째 감정 → 작은 보조 장식 */
  accent: Emo7 | null;
  params: SpecimenParams;
  palette: SpecimenPaletteHex;
  /** 일기에서 찾은 소품 (최대 3개: 땅 2 + 하늘 1) */
  motifs: MotifId[];
  /** 둥근 흙바닥 받침 (실험실·카드용. 행성 위에서는 false) */
  base: boolean;
}

/** 표본을 만들 때 필요한 최소 일기 정보 (DiaryEntry 와 호환) */
export interface DiaryLike {
  id: string;
  body?: string;
  emotions?: Array<{ label: EmotionLabel; pct: number }>;
  keywords?: string[];
  primary?: EmotionLabel;
  audioSec?: number;
}

export interface MotifHit {
  id: MotifId;
  /** 일기에서 실제로 걸린 단어 */
  trigger: string;
  count: number;
  index: number;
}

export interface DiaryFeatures {
  seed: number;
  /** 7감정 비율 (합 1) */
  mix: Record<Emo7, number>;
  primary: Emo7;
  secondary: Emo7 | null;
  /** 대표 감정이 얼마나 압도적인지 0~1 */
  intensity: number;
  /** -1(부정) ~ 1(긍정) */
  valence: number;
  /** 0(잔잔) ~ 1(격함) */
  arousal: number;
  /** 글의 풍부함 0~1 (길이·키워드) */
  richness: number;
  voice: boolean;
  motifs: MotifHit[];
}
