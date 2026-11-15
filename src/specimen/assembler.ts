// 3D 표본 조립기.
// 기본 도형(상자·원기둥·뿔·구·결정·도넛)에 위치·회전·크기와 색을 입혀 모은 뒤
// 하나의 BufferGeometry 로 합친다 → 표본 1개 = 그리기 호출 2번(일반 + 발광).
// 정점 색 + flatShading 으로 앱의 로우폴리 결을 유지한다. React·DOM 의존 없음(테스트 가능).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type V3 = readonly [number, number, number];
export type Scale = number | V3;

// ───────── 결정적 난수 (같은 seed → 같은 모양) ─────────
export interface Rng {
  next(): number;
  range(a: number, b: number): number;
  int(a: number, b: number): number;
  pick<T>(arr: readonly T[]): T;
  chance(p: number): boolean;
}

export function makeRng(seed: number): Rng {
  let s = seed >>> 0 || 0x9e3779b9;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (a, b) => a + (b - a) * next(),
    int: (a, b) => Math.floor(a + (b - a + 1) * next()),
    pick: (arr) => arr[Math.floor(next() * arr.length) % arr.length],
    chance: (p) => next() < p,
  };
}

/** 문자열 → 32비트 해시 (FNV-1a) */
export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ───────── 기본 도형 (로우폴리 기본값) ─────────
export const G = {
  box: (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d),
  cyl: (rTop: number, rBottom: number, h: number, seg = 6) => new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1),
  cone: (r: number, h: number, seg = 6) => new THREE.ConeGeometry(r, h, seg, 1),
  /** 구 대용 정이십면체 — detail 0 이면 각진 돌·잎, 1 이면 둥근 덩어리 */
  ball: (r: number, detail = 0) => new THREE.IcosahedronGeometry(r, detail),
  gem: (r: number) => new THREE.OctahedronGeometry(r, 0),
  rock: (r: number) => new THREE.DodecahedronGeometry(r, 0),
  tetra: (r: number) => new THREE.TetrahedronGeometry(r, 0),
  torus: (R: number, r: number, radial = 5, tubular = 14, arc = Math.PI * 2) =>
    new THREE.TorusGeometry(R, r, radial, tubular, arc),
  disc: (r: number, h: number, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg, 1),
  /** 아래쪽 반구 (그릇·종) — 위는 열려 있으니 뚜껑 원판과 함께 쓴다 */
  bowl: (r: number, seg = 8) => new THREE.SphereGeometry(r, seg, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
};

// ───────── 색 도우미 ─────────
export function col(c: THREE.ColorRepresentation): THREE.Color {
  return c instanceof THREE.Color ? c.clone() : new THREE.Color(c);
}
/** 명도 조절 (+ 밝게 / - 어둡게) */
export function shade(c: THREE.Color, dl: number, ds = 0): THREE.Color {
  return c.clone().offsetHSL(0, ds, dl);
}
export function mix(a: THREE.Color, b: THREE.Color, t: number): THREE.Color {
  return a.clone().lerp(b, Math.max(0, Math.min(1, t)));
}

// ───────── 조립기 ─────────
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const KEEP = new Set(["position", "normal"]);

export function composeMatrix(pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: Scale = 1): THREE.Matrix4 {
  const s = typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])),
    s,
  );
}

export interface BuiltParts {
  solid: THREE.BufferGeometry;
  glow: THREE.BufferGeometry | null;
}

export class Assembler {
  readonly rng: Rng;
  private solid: THREE.BufferGeometry[] = [];
  private glow: THREE.BufferGeometry[] = [];
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  /** 추가된 기본 도형 수 (테스트·디버그용) */
  count = 0;

  constructor(rng: Rng) {
    this.rng = rng;
  }

  private get top(): THREE.Matrix4 {
    return this.stack[this.stack.length - 1];
  }

  /** fn 안에서 추가한 도형 전체에 변환을 한 번 더 건다 (부품을 통째로 옮기거나 키울 때). */
  within(pos: V3, rot: V3, scale: Scale, fn: () => void): void {
    this.stack.push(this.top.clone().multiply(composeMatrix(pos, rot, scale)));
    try {
      fn();
    } finally {
      this.stack.pop();
    }
  }

  /** 행렬로 직접 놓기 */
  addMatrix(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, m: THREE.Matrix4, glow = false): void {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    for (const name of Object.keys(g.attributes)) if (!KEEP.has(name)) g.deleteAttribute(name);
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    g.applyMatrix4(this.top.clone().multiply(m));
    const c = col(color);
    const n = g.getAttribute("position").count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    (glow ? this.glow : this.solid).push(g);
    this.count += 1;
  }

  /** 위치·회전(오일러)·크기로 놓기 */
  add(
    geo: THREE.BufferGeometry,
    color: THREE.ColorRepresentation,
    pos: V3 = [0, 0, 0],
    rot: V3 = [0, 0, 0],
    scale: Scale = 1,
    glow = false,
  ): void {
    this.addMatrix(geo, color, composeMatrix(pos, rot, scale), glow);
  }

  /** 두 점 a→b 를 잇는 막대·가지 (원기둥을 그 방향으로 눕힌다). rA 는 a 쪽, rB 는 b 쪽 반지름. */
  segment(a: V3, b: V3, rA: number, rB: number, color: THREE.ColorRepresentation, radial = 5, glow = false): void {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = vb.clone().sub(va);
    const len = dir.length();
    if (len < 1e-5) return;
    const q = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir.normalize());
    const mid = va.add(vb).multiplyScalar(0.5);
    const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
    // CylinderGeometry: radiusTop 은 +y(=b 쪽), radiusBottom 은 -y(=a 쪽)
    this.addMatrix(new THREE.CylinderGeometry(rB, rA, len, radial, 1), color, m, glow);
  }

  /** 도형의 y축을 dir 방향으로 세워 놓기 (기울어진 결정·빗방울 등) */
  along(
    geo: THREE.BufferGeometry,
    color: THREE.ColorRepresentation,
    pos: V3,
    dir: V3,
    scale: Scale = 1,
    spin = 0,
    glow = false,
  ): void {
    const d = new THREE.Vector3(...dir).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, d);
    if (spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, spin));
    const s = typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
    this.addMatrix(geo, color, new THREE.Matrix4().compose(new THREE.Vector3(...pos), q, s), glow);
  }

  /** 모은 도형을 합친다. 조립기는 이후 재사용하지 않는다. */
  build(): BuiltParts {
    const merge = (list: THREE.BufferGeometry[]) => {
      if (!list.length) return null;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (!merged) return null;
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      return merged;
    };
    const solid = merge(this.solid) ?? new THREE.BufferGeometry();
    const glow = merge(this.glow);
    this.solid = [];
    this.glow = [];
    return { solid, glow };
  }
}

/** 단위 방향 벡터 (az: 수평 각도, 0 = +z 정면, elev: 수평에서 올려본 각도) */
export function dirOf(az: number, elev: number): V3 {
  const c = Math.cos(elev);
  return [Math.sin(az) * c, Math.sin(elev), Math.cos(az) * c];
}

export function addV(a: V3, b: V3, k = 1): V3 {
  return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
}
