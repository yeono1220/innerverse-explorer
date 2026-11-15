// 설계도 → 3D 지오메트리. 같은 설계도는 캐시에서 꺼내 쓴다(행성 위 표본 수십 개도 가볍게).
import * as THREE from "three";
import { Assembler, makeRng, type BuiltParts } from "./assembler";
import { ACCENTS, ARCHETYPES, buildGround } from "./archetypes";
import { MOTIF_BY_ID } from "./motifs";
import { paletteOf } from "./parts";
import { normalizeRecipe } from "./recipe";
import type { SpecimenRecipe } from "./types";

export interface BuiltSpecimen extends BuiltParts {
  /** 사용한 기본 도형 수 */
  primitives: number;
  /** 바닥(y=0) 기준 높이 */
  height: number;
}

/** 땅 소품 자리 (정면 기준 좌·우 앞쪽), 하늘 소품 자리 */
const GROUND_SLOTS = [
  { az: 0.9, r: 0.41 },
  { az: -1.0, r: 0.41 },
];
const SKY_SLOT = { x: 0.34, y: 0.96, z: 0.05 };

export function buildSpecimen(recipe: SpecimenRecipe): BuiltSpecimen {
  const a = new Assembler(makeRng(recipe.seed));
  const P = paletteOf(recipe);
  const p = recipe.params;
  const r = a.rng;

  if (recipe.base) buildGround(a, p, P);

  a.within([0, 0, 0], [0, r.range(-0.5, 0.5), 0], p.size, () => ARCHETYPES[recipe.archetype](a, p, P));

  if (recipe.accent) {
    const az = r.range(1.6, 2.3) * (r.chance(0.5) ? 1 : -1); // 옆~살짝 뒤 (정면 소품과 겹치지 않게)
    const rad = 0.27 * p.size;
    a.within([Math.sin(az) * rad, 0, Math.cos(az) * rad], [0, r.next() * 6, 0], 0.95, () => ACCENTS[recipe.accent!](a, P));
  }

  let slot = 0;
  for (const id of recipe.motifs) {
    const def = MOTIF_BY_ID[id];
    if (!def) continue;
    if (def.sky) {
      const side = r.chance(0.5) ? 1 : -1;
      a.within([SKY_SLOT.x * side, SKY_SLOT.y * Math.max(0.85, p.size), SKY_SLOT.z], [0, r.range(-0.4, 0.4), 0], 0.95, () => def.build(a, P));
    } else {
      const s = GROUND_SLOTS[slot % GROUND_SLOTS.length];
      slot += 1;
      const az = s.az + r.range(-0.15, 0.15);
      a.within([Math.sin(az) * s.r, 0, Math.cos(az) * s.r], [0, -az * 0.35 + r.range(-0.35, 0.35), 0], 1, () => def.build(a, P));
    }
  }

  const primitives = a.count;
  const parts = a.build();
  const box = new THREE.Box3();
  if (parts.solid.boundingBox) box.union(parts.solid.boundingBox);
  if (parts.glow?.boundingBox) box.union(parts.glow.boundingBox);
  return { ...parts, primitives, height: Math.max(0, box.max.y) };
}

// ───────── 캐시 ─────────
// 표본 하나 ≈ 100KB(GPU 에도 같은 양). 실험실에서 타이핑할 때마다 새 설계도가 생기므로 상한을 둔다.
const CACHE_MAX = 120;
const cache = new Map<string, BuiltSpecimen>();
const EMPTY: BuiltSpecimen = { solid: new THREE.BufferGeometry(), glow: null, primitives: 0, height: 0 };

function disposeBuilt(b: BuiltSpecimen) {
  b.solid.dispose();
  b.glow?.dispose();
}

/**
 * 같은 설계도면 같은 지오메트리 객체를 돌려준다 (가장 오래 안 쓴 것부터 밀어냄).
 * 밖에서 온 설계도(LLM·저장본)도 들어올 수 있어 정규화한 값으로 키를 만들고 그 값으로 짓는다.
 */
export function getSpecimen(recipe: SpecimenRecipe): BuiltSpecimen {
  const norm = normalizeRecipe(recipe);
  if (!norm) return EMPTY;
  const key = JSON.stringify(norm);
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const built = buildSpecimen(norm);
  cache.set(key, built);
  while (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    const b = cache.get(oldest);
    cache.delete(oldest);
    // 아직 화면에 붙어 있어도 괜찮다 — three 가 다음 프레임에 다시 올린다
    if (b) disposeBuilt(b);
  }
  return built;
}

/**
 * 캐시된 지오메트리의 GPU 자원을 놓는다(캐시 내용은 유지, 다음에 쓰면 다시 올림).
 * 캔버스가 사라질 때 불러야 그 WebGLRenderer 가 지오메트리의 dispose 리스너에 붙잡혀 메모리에 남지 않는다.
 */
export function releaseSpecimenGeometries(): void {
  cache.forEach(disposeBuilt);
}
