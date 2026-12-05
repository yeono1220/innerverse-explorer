// 마을 공유 — 서버 없이 링크 하나로.
// · 링크에 담기는 것: 이름(비밀 링크만)·생명체 종·크기·색·집 자리·가까움·관계 라벨·숫자 통계. 대화 원문·메시지 시각은 없다.
// · 데이터는 URL 의 # 뒤(fragment)에 넣는다 — 브라우저는 # 뒤를 서버에 보내지 않는다(RFC 3986 §3.5).
// · 비밀 링크: 암호 → PBKDF2-SHA256(600,000회, 무작위 salt 16B) → AES-256-GCM(무작위 IV 12B). 열쇠는 어디에도 저장하지 않는다.
// · 공개 링크: 이름을 가린 채 압축만 한다(암호 없음).
import { REL_KINDS, ROLE_IDS, VIBES, type Bond, type Relation, type Resident, type VillageModel } from "./analyze";
import type { P2 } from "./layout";
import { maskName } from "./copy";
import { WORDS } from "./words";

export interface SharedVillage {
  model: VillageModel;
  positions: P2[];
}

/** 링크에 실리는 형태 (숫자 배열로 납작하게 → 잘 줄어든다) */
export interface Wire {
  v: 1;
  t: string | null;
  n: string[];
  r: number[];
  s: number[];
  z: number[];
  sh: number[];
  h: number[];
  m: number[];
  p: number[];
  b: number[];
  l: number[];
  st: number[];
  vb: number;
  sd: number;
  o: number;
  /** 주민에서 뺀 봇 이름 (없으면 생략) */
  bt?: string[];
}

const NUMS = 10;
const MAX_RESIDENTS = 16;

export function toWire(model: VillageModel, positions: P2[], names: string[], hideTitle: boolean): Wire {
  const rs = model.residents;
  return {
    v: 1,
    t: hideTitle ? null : model.title,
    n: names.slice(0, rs.length),
    r: rs.map((x) => ROLE_IDS.indexOf(x.role)),
    s: rs.map((x) => (x.second ? ROLE_IDS.indexOf(x.second) : -1)),
    z: rs.map((x) => Math.round(x.size * 1000)),
    sh: rs.map((x) => Math.round(x.share * 1000)),
    h: rs.map((x) => Math.round(x.hue)),
    m: rs.flatMap((x) => [
      x.nums.msgs,
      x.nums.replySec,
      Math.round(x.nums.quickPct * 10),
      Math.round(x.nums.laughPct * 10),
      Math.round(x.nums.nightPct * 10),
      Math.round(x.nums.startPct * 10),
      Math.round(x.nums.questionPct * 10),
      Math.round(x.nums.mediaPct * 10),
      Math.round(x.nums.emojiPct * 10),
      Math.round(x.nums.avgLen * 10),
    ]),
    p: positions.flatMap((q) => [Math.round(q.x * 100), Math.round(q.z * 100)]),
    b: model.bonds.flatMap((x) => [x.a, x.b, Math.round(x.w * 1000), x.ex]),
    l: model.relations.flatMap((x) => [REL_KINDS.indexOf(x.kind), x.a, x.b, Math.round(x.value * 10), x.value2 === undefined ? -1 : Math.round(x.value2 * 10)]),
    st: [
      model.stats.messages,
      model.stats.people,
      model.stats.days,
      Math.round(model.stats.from / 60000),
      Math.round(model.stats.to / 60000),
      Math.round(model.stats.laughPct * 10),
      Math.round(model.stats.nightPct * 10),
      Math.round(model.stats.photoPct * 10),
      Math.round(model.stats.perDay * 10),
      model.stats.exchanges,
    ],
    vb: VIBES.indexOf(model.vibe),
    sd: model.seed >>> 0,
    o: model.others,
    ...(model.bots.length ? { bt: model.bots.slice(0, 5).map((b) => (hideTitle ? maskName(b) : b)) } : {}),
  };
}

const int = (x: unknown, lo: number, hi: number): number => {
  if (typeof x !== "number" || !Number.isFinite(x)) throw new Error("bad");
  return Math.min(hi, Math.max(lo, Math.round(x)));
};
const arr = (x: unknown, len?: number): number[] => {
  if (!Array.isArray(x) || (len !== undefined && x.length !== len)) throw new Error("bad");
  return x as number[];
};

/** 받은 링크 → 마을. 모양이 이상하면 던진다 (남이 만든 링크도 안전하게 읽기). */
export function fromWire(w: unknown): SharedVillage {
  if (!w || typeof w !== "object") throw new Error("bad");
  const x = w as Partial<Wire>;
  if (x.v !== 1 || !Array.isArray(x.n)) throw new Error("bad");
  const n = x.n.length;
  if (n < 1 || n > MAX_RESIDENTS) throw new Error("bad");
  const names = x.n.map((s) => String(s).slice(0, 40));
  const r = arr(x.r, n);
  const s = arr(x.s, n);
  const z = arr(x.z, n);
  const sh = arr(x.sh, n);
  const h = arr(x.h, n);
  const m = arr(x.m, n * NUMS);
  const p = arr(x.p, n * 2);
  const b = arr(x.b);
  const l = arr(x.l);
  const st = arr(x.st, 10);
  if (b.length % 4 || l.length % 5 || b.length > 4 * 200 || l.length > 5 * 20) throw new Error("bad");
  const residents: Resident[] = names.map((name, i) => {
    const q = m.slice(i * NUMS, i * NUMS + NUMS);
    const second = int(s[i], -1, ROLE_IDS.length - 1);
    return {
      name,
      role: ROLE_IDS[int(r[i], 0, ROLE_IDS.length - 1)],
      second: second < 0 ? null : ROLE_IDS[second],
      size: int(z[i], 0, 1000) / 1000,
      share: int(sh[i], 0, 1000) / 1000,
      hue: int(h[i], 0, 359),
      nums: {
        msgs: int(q[0], 0, 1e9),
        replySec: int(q[1], -1, 1e7),
        quickPct: int(q[2], -10, 1000) / 10,
        laughPct: int(q[3], 0, 1000) / 10,
        nightPct: int(q[4], 0, 1000) / 10,
        startPct: int(q[5], 0, 1000) / 10,
        questionPct: int(q[6], 0, 1000) / 10,
        mediaPct: int(q[7], 0, 1000) / 10,
        emojiPct: int(q[8], 0, 1000) / 10,
        avgLen: int(q[9], 0, 1e6) / 10,
      },
    };
  });
  const bonds: Bond[] = [];
  for (let k = 0; k < b.length; k += 4) {
    const a = int(b[k], 0, n - 1);
    const c = int(b[k + 1], 0, n - 1);
    if (a !== c) bonds.push({ a, b: c, w: int(b[k + 2], 0, 1000) / 1000, ex: int(b[k + 3], 0, 1e9) });
  }
  const relations: Relation[] = [];
  for (let k = 0; k < l.length; k += 5) {
    const a = int(l[k + 1], 0, n - 1);
    const c = int(l[k + 2], 0, n - 1);
    if (a === c) continue;
    const v2 = int(l[k + 4], -1, 1e10);
    relations.push({ kind: REL_KINDS[int(l[k], 0, REL_KINDS.length - 1)], a, b: c, value: int(l[k + 3], 0, 1e10) / 10, ...(v2 >= 0 ? { value2: v2 / 10 } : {}) });
  }
  const positions: P2[] = names.map((_, i) => ({ x: int(p[i * 2], -2000, 2000) / 100, z: int(p[i * 2 + 1], -2000, 2000) / 100 }));
  const model: VillageModel = {
    v: 1,
    title: typeof x.t === "string" ? x.t.slice(0, 60) : null,
    residents,
    others: int(x.o, 0, 1e6),
    bonds,
    relations,
    stats: {
      messages: int(st[0], 0, 1e9),
      people: int(st[1], 0, 1e6),
      days: int(st[2], 0, 1e6),
      from: int(st[3], 0, 1e9) * 60000,
      to: int(st[4], 0, 1e9) * 60000,
      laughPct: int(st[5], 0, 1000) / 10,
      nightPct: int(st[6], 0, 1000) / 10,
      photoPct: int(st[7], 0, 1000) / 10,
      perDay: int(st[8], 0, 1e8) / 10,
      exchanges: int(st[9], 0, 1e9),
    },
    vibe: VIBES[int(x.vb, 0, VIBES.length - 1)],
    seed: int(x.sd, 0, 0xffffffff),
    bots: Array.isArray(x.bt) ? x.bt.slice(0, 5).map((b) => String(b).slice(0, 40)) : [],
  };
  return { model, positions };
}

// ───────── 바이트 도우미 ─────────
const enc = new TextEncoder();
const dec = new TextDecoder();

export function b64url(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromB64url(s: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error("bad");
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pipe(bytes: Uint8Array, t: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(t);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** 첫 바이트: 1 = deflate-raw 압축, 0 = 그대로 (압축을 못 하는 옛 브라우저) */
async function pack(json: string): Promise<Uint8Array<ArrayBuffer>> {
  const raw = enc.encode(json);
  let body: Uint8Array = raw;
  let flag = 0;
  if (typeof CompressionStream !== "undefined") {
    body = await pipe(raw, new CompressionStream("deflate-raw"));
    flag = 1;
  }
  const out = new Uint8Array(body.length + 1);
  out[0] = flag;
  out.set(body, 1);
  return out;
}

async function unpack(bytes: Uint8Array): Promise<string> {
  const body = bytes.subarray(1);
  if (bytes[0] === 0) return dec.decode(body);
  if (bytes[0] !== 1) throw new Error("bad");
  if (typeof DecompressionStream === "undefined") throw new Error("old-browser");
  return dec.decode(await pipe(body, new DecompressionStream("deflate-raw")));
}

// ───────── 암호화 ─────────
export const KDF_ITERATIONS = 600_000;
const AAD = enc.encode("innerverse/village/s1");

async function keyFrom(pass: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", enc.encode(pass.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function packPublic(w: Wire): Promise<string> {
  return `p1.${b64url(await pack(JSON.stringify(w)))}`;
}

export async function packSecret(w: Wire, pass: string, iterations = KDF_ITERATIONS): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFrom(pass, salt, iterations);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: AAD }, key, await pack(JSON.stringify(w))));
  return `s1.${b64url(salt)}.${b64url(iv)}.${b64url(ct)}`;
}

export class WrongPassword extends Error {}

export async function unpackShare(token: string, pass?: string, iterations = KDF_ITERATIONS): Promise<Wire> {
  if (token.startsWith("p1.")) return JSON.parse(await unpack(fromB64url(token.slice(3)))) as Wire;
  const m = /^s1\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]+)$/.exec(token);
  if (!m) throw new Error("bad");
  if (!pass) throw new WrongPassword("암호가 필요해요");
  const key = await keyFrom(pass, fromB64url(m[1]), iterations);
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64url(m[2]), additionalData: AAD }, key, fromB64url(m[3]));
  } catch {
    throw new WrongPassword("암호가 맞지 않아요");
  }
  return JSON.parse(await unpack(new Uint8Array(plain))) as Wire;
}

/** location.hash → 공유 토큰 (#v=p1.… 또는 #v=s1.…) */
export function shareTokenFromHash(hash: string): { kind: "public" | "secret"; token: string } | null {
  const m = /^#?v=((p1|s1)\.[A-Za-z0-9_.-]+)$/.exec(hash.trim());
  if (!m) return null;
  return { kind: m[2] === "s1" ? "secret" : "public", token: m[1] };
}

/** 공유 링크. ?s=share 는 "공유로 들어온 방문" 을 세기 위한 표시(내용 없음) — 마을 데이터는 # 뒤에만 */
export function shareUrl(origin: string, token: string): string {
  return `${origin}/village?s=share#v=${token}`;
}

/** 자동 암호: 낱말 4개 + 숫자 2자리 (crypto 난수) — 예: 수박-고래-달빛-연필-37 */
export function makePassphrase(): string {
  const r = crypto.getRandomValues(new Uint8Array(4));
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 100;
  return `${[...r].map((x) => WORDS[x]).join("-")}-${String(n).padStart(2, "0")}`;
}

/** 직접 정한 암호의 대략적 세기 (UI 안내용) */
export function passStrength(pass: string): "weak" | "ok" | "strong" {
  const p = pass.trim();
  if (p.length < 8 || /^\d+$/.test(p)) return "weak";
  const classes = [/[가-힣]/, /[a-z]/, /[A-Z]/, /\d/, /[^가-힣a-zA-Z\d]/].filter((re) => re.test(p)).length;
  return p.length >= 14 || (p.length >= 10 && classes >= 3) ? "strong" : "ok";
}
