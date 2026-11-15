// 특징값 → 설계도(SpecimenRecipe). 설계도는 순수 JSON 이라 저장·공유·LLM 생성이 가능하다.
import * as THREE from "three";
import { EMO7, type Emo7 } from "@/glass-momo/constants";
import { makeRng } from "./assembler";
import { extractFeatures } from "./features";
import { MOTIF_BY_ID } from "./motifs";
import { EMO_HEX } from "./parts";
import { MOTIF_IDS, type DiaryFeatures, type DiaryLike, type MotifId, type SpecimenParams, type SpecimenRecipe } from "./types";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** 감정별 흙 색 — 감정 비율로 섞어 받침 색을 만든다 */
const GROUND_OF: Record<Emo7, string> = {
  joy: "#7aa865",
  calm: "#6b9a72",
  love: "#a0886f",
  sad: "#5f6f86",
  anger: "#5b3c35",
  tension: "#8a7457",
  empty: "#8a8496",
};

function hex(c: THREE.Color): string {
  return `#${c.getHexString()}`;
}

function blend(mix: Record<Emo7, number>, table: Record<Emo7, string>): THREE.Color {
  const out = new THREE.Color(0, 0, 0);
  for (const k of EMO7) out.add(new THREE.Color(table[k]).multiplyScalar(mix[k]));
  return out;
}

export function paramsOf(f: DiaryFeatures, jitter: number): SpecimenParams {
  const m = f.mix;
  return {
    size: round3(0.8 + 0.25 * f.intensity + 0.15 * f.richness),
    height: round3(clamp01(0.3 + 0.4 * f.intensity + 0.2 * f.arousal + jitter * 0.1)),
    spread: round3(clamp01(0.3 + 0.5 * m.calm + 0.3 * m.love + jitter * 0.2)),
    count: round3(clamp01(0.2 + 0.5 * f.richness + 0.3 * f.intensity)),
    droop: round3(clamp01(m.sad * 1.6 + m.empty * 0.6)),
    jitter: round3(clamp01(m.tension * 1.4 + m.anger * 1.2 + jitter * 0.1)),
    bloom: round3(clamp01(m.joy * 1.4 + m.love * 1.2)),
    glow: round3(clamp01(0.2 + f.arousal * 0.6)),
  };
}

export interface RecipeOptions {
  /** 둥근 흙바닥 받침 (기본 true. 행성 위에서는 false) */
  base?: boolean;
  /** 작은 행성 위처럼 자리가 좁을 때: 땅 소품을 1개만 (하늘 소품은 유지) */
  compact?: boolean;
}

export function recipeFromFeatures(f: DiaryFeatures, opts: RecipeOptions = {}): SpecimenRecipe {
  const rng = makeRng(f.seed ^ 0x51ed27);
  const m = f.mix;

  // 색: 대표 감정색에 seed 별 살짝 다른 색조·명도 → 같은 감정도 일기마다 조금씩 다른 색
  const main = new THREE.Color(EMO_HEX[f.primary]).offsetHSL(rng.range(-0.018, 0.018), rng.range(-0.04, 0.04), rng.range(-0.04, 0.04));
  const accent = new THREE.Color(EMO_HEX[f.secondary ?? f.primary]).offsetHSL(rng.range(-0.02, 0.02), 0, f.secondary ? 0 : 0.14);
  const glow = main.clone().lerp(new THREE.Color("#ffffff"), 0.38);
  const leafBase = new THREE.Color("#5fb06b").lerp(new THREE.Color("#6f9294"), clamp01(m.sad + m.empty * 0.5));
  const leaf = leafBase.lerp(main, 0.12);
  const ground = blend(m, GROUND_OF);

  // 소품: 땅 2 + 하늘 1, 음성 기록이면 마이크
  const maxGround = opts.compact ? 1 : 2;
  const ground2: MotifId[] = [];
  let sky: MotifId | null = null;
  for (const h of f.motifs) {
    const def = MOTIF_BY_ID[h.id];
    if (def.sky) {
      if (!sky) sky = h.id;
    } else if (ground2.length < maxGround) ground2.push(h.id);
  }
  if (f.voice && ground2.length < maxGround) ground2.push("voice");
  const motifs = sky ? [...ground2, sky] : ground2;

  return {
    v: 1,
    seed: f.seed,
    archetype: f.primary,
    accent: f.secondary,
    params: paramsOf(f, rng.next()),
    palette: { main: hex(main), accent: hex(accent), glow: hex(glow), leaf: hex(leaf), ground: hex(ground) },
    motifs,
    base: opts.base ?? true,
  };
}

/** 일기 한 편 → 설계도 (variant 를 바꾸면 같은 일기의 다른 버전) */
export function recipeFromEntry(d: DiaryLike, opts: RecipeOptions & { variant?: number } = {}): SpecimenRecipe {
  return recipeFromFeatures(extractFeatures(d, opts.variant ?? 0), opts);
}

/** 캐시 키 (필드 순서가 고정된 JSON) */
export function recipeKey(r: SpecimenRecipe): string {
  return JSON.stringify(normalizeRecipe(r) ?? r);
}

const HEX_RE = /^#[0-9a-f]{6}$/i;
const PARAM_KEYS: Array<keyof SpecimenParams> = ["size", "height", "spread", "count", "droop", "jitter", "bloom", "glow"];

/**
 * 밖에서 온 설계도(LLM 응답·저장본·손으로 쓴 JSON)를 검증·보정한다.
 * 형식이 틀리면 null, 범위를 벗어난 값은 잘라 넣고 모르는 소품은 버린다.
 */
export function normalizeRecipe(input: unknown): SpecimenRecipe | null {
  if (!input || typeof input !== "object") return null;
  const o = input as Record<string, unknown>;
  if (o.v !== 1) return null;
  const archetype = o.archetype as Emo7;
  if (!EMO7.includes(archetype)) return null;
  const accent = o.accent == null ? null : (o.accent as Emo7);
  if (accent !== null && !EMO7.includes(accent)) return null;

  const pIn = (o.params && typeof o.params === "object" ? o.params : {}) as Record<string, unknown>;
  const params = {} as SpecimenParams;
  for (const k of PARAM_KEYS) {
    const raw = Number(pIn[k]);
    const v = Number.isFinite(raw) ? raw : k === "size" ? 1 : 0.5;
    params[k] = round3(k === "size" ? Math.max(0.6, Math.min(1.4, v)) : clamp01(v));
  }

  const palIn = (o.palette && typeof o.palette === "object" ? o.palette : {}) as Record<string, unknown>;
  const pick = (key: string, fallback: string) => (typeof palIn[key] === "string" && HEX_RE.test(palIn[key] as string) ? (palIn[key] as string).toLowerCase() : fallback);
  const mainFallback = EMO_HEX[archetype];
  const palette = {
    main: pick("main", mainFallback),
    accent: pick("accent", EMO_HEX[accent ?? archetype]),
    glow: pick("glow", hex(new THREE.Color(mainFallback).lerp(new THREE.Color("#ffffff"), 0.38))),
    leaf: pick("leaf", "#5fb06b"),
    ground: pick("ground", GROUND_OF[archetype]),
  };

  const known = new Set<string>(MOTIF_IDS);
  const motifs = (Array.isArray(o.motifs) ? o.motifs : [])
    .filter((x): x is MotifId => typeof x === "string" && known.has(x))
    .filter((x, i, arr) => arr.indexOf(x) === i)
    .slice(0, 3);

  const seedRaw = Number(o.seed);
  return {
    v: 1,
    seed: Number.isFinite(seedRaw) ? Math.floor(Math.abs(seedRaw)) >>> 0 : 1,
    archetype,
    accent,
    params,
    palette,
    motifs,
    base: o.base !== false,
  };
}
