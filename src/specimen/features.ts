// 일기 → 특징값. 백엔드 없이 일기 데이터(감정 비율·본문·키워드·음성 길이)만으로 계산한다.
import { EMO7, SLUG_OF, type Emo7 } from "@/glass-momo/constants";
import { hashString } from "./assembler";
import { detectMotifs } from "./motifs";
import type { DiaryFeatures, DiaryLike } from "./types";

const VALENCE: Record<Emo7, number> = { joy: 1, love: 0.9, calm: 0.5, sad: -0.8, anger: -0.7, tension: -0.5, empty: -0.6 };
const AROUSAL: Record<Emo7, number> = { joy: 0.7, love: 0.5, calm: 0.1, sad: 0.2, anger: 1, tension: 0.9, empty: 0.05 };

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** 감정 비율 → 합이 1 인 7감정 분포. 비어 있으면 대표 감정(없으면 차분) 하나. */
export function emotionMix(d: DiaryLike): Record<Emo7, number> {
  const mix = Object.fromEntries(EMO7.map((k) => [k, 0])) as Record<Emo7, number>;
  let total = 0;
  for (const e of d.emotions ?? []) {
    const k = SLUG_OF[e.label];
    const v = Number(e.pct);
    if (!k || !Number.isFinite(v) || v <= 0) continue;
    mix[k] += v;
    total += v;
  }
  if (total <= 0) {
    mix[(d.primary && SLUG_OF[d.primary]) || "calm"] = 1;
    return mix;
  }
  for (const k of EMO7) mix[k] /= total;
  return mix;
}

/** 같은 일기·같은 variant → 항상 같은 seed */
export function seedOf(id: string, variant = 0): number {
  return hashString(variant ? `${id}#${variant}` : id);
}

export function extractFeatures(d: DiaryLike, variant = 0): DiaryFeatures {
  const mix = emotionMix(d);
  const ranked = [...EMO7].sort((a, b) => mix[b] - mix[a]);
  const declared = d.primary ? SLUG_OF[d.primary] : undefined;
  const primary = declared && mix[declared] > 0 ? declared : ranked[0];
  const second = ranked.find((k) => k !== primary) ?? null;
  const secondary = second && mix[second] >= 0.14 ? second : null;

  const share = mix[primary];
  const intensity = clamp01((share - 1 / 7) / (0.75 - 1 / 7));
  let valence = 0;
  let arousal = 0;
  for (const k of EMO7) {
    valence += mix[k] * VALENCE[k];
    arousal += mix[k] * AROUSAL[k];
  }

  const body = (d.body ?? "").trim();
  const keywords = (d.keywords ?? []).filter(Boolean);
  const richness = clamp01(body.length / 220) * 0.8 + clamp01(keywords.length / 5) * 0.2;
  const text = [body, keywords.join(" ")].filter(Boolean).join(" ");

  return {
    seed: seedOf(d.id, variant),
    mix,
    primary,
    secondary,
    intensity,
    valence: Math.max(-1, Math.min(1, valence)),
    arousal: clamp01(arousal),
    richness: clamp01(richness),
    voice: (d.audioSec ?? 0) > 0,
    motifs: detectMotifs(text),
  };
}
