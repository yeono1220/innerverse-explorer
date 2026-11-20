// 관계 마을 장면 (Canvas 안에서 쓴다): 섬 땅 + 집 + 돌아다니는 주민 + 초점 카메라.
// 주민은 성격대로 움직인다(behavior.ts): 걸음 속도·버릇·혼잣말·특기가 종마다 다르고,
// 이웃 집에 놀러 가면 둘 사이 관계대로 짧은 콩트를 한다(티격태격 → 박치기·추격전, 맞장구 → 하이파이브 …).
// 매 프레임 상태는 ref 로만 다루고, React 상태는 말풍선이 바뀔 때만 갱신한다.
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { makeRng } from "@/specimen/assembler";
import { SPECIMEN_GLOW, SPECIMEN_SOLID } from "@/specimen/materials";
import type { RelKind, Relation, VillageModel } from "./analyze";
import { DIRECTED_SCRIPT, TEMPER, durOf, idleLine, pairScript, realScript, soloAct, type Motion, type RealLine, type Special } from "./behavior";
import { RELATION } from "./copy";
import { buildVillageGround } from "./ground";
import { PLAZA_R, doorOf, facePlaza, pointAt, polylineLength, villageRadius, type P2, type PathSpec } from "./layout";
import { fillNames } from "./llmPayload";
import type { PersonaBank, PersonaSituation } from "./personaPayload";
import { pairKey, qlineTag, type QLine, type QuoteBank } from "./quotes";
import { buildCreature, buildHouse } from "./species";

export type VillageFocus =
  | { kind: "pair"; a: number; b: number; title: string; sub: string; nonce: number; rel?: RelKind }
  | { kind: "one"; i: number; title: string; sub: string; nonce: number }
  | { kind: "alone"; i: number; title: string; sub: string; nonce: number }
  | null;

const WALK = 0.55;
const WANDER = 0.2;
const MAX_BUBBLES = 6;

type Tone = "plain" | "rough" | "agree";
interface Bubble {
  text: string;
  sub: string;
  tone: Tone;
}
interface Line extends Bubble {
  at: number;
  i: number;
  dur: number;
}
interface Move {
  kind: Motion;
  from: number;
  to: number;
  who?: 0 | 1;
  done?: boolean;
}

interface Agent {
  x: number;
  z: number;
  yaw: number;
  mode: "idle" | "walk" | "chat" | "solo";
  route: P2[];
  s: number;
  stopAt: number;
  /** 길 걷기 속도 배수 (질주 등) */
  boost: number;
  timer: number;
  wander: P2 | null;
  /** 걸어가는 목적지의 주인 (이웃 집·초점 상대) */
  visiting: number | null;
  returning: boolean;
  faceTo: P2 | null;
  faceTimer: number;
  hop: number;
  meet: boolean;
  /** 콩트 상대와 역할 (0 = 먼저 말하는 쪽) */
  partner: number | null;
  role01: 0 | 1;
  moves: Move[];
  anchor: P2;
  solo: Special | null;
  nextLine: number;
  flashAt: number;
  gather: "host" | "guest" | null;
  gatherSaid: boolean;
  /** 혼자 있을 곳으로 가는 중 */
  lonely: boolean;
}

function lerpAngle(a: number, b: number, t: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/** 경로를 앞에서 d 만큼 잘라낸 나머지 */
function trimStart(pts: P2[], d: number): P2[] {
  let left = d;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    if (left <= seg) {
      const t = seg > 0 ? left / seg : 0;
      return [{ x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, z: pts[i - 1].z + (pts[i].z - pts[i - 1].z) * t }, ...pts.slice(i)];
    }
    left -= seg;
  }
  return [pts[pts.length - 1]];
}

/** 광장 둘레를 한 바퀴 남짓 도는 경로 */
function plazaLap(from: P2, laps = 1.15): P2[] {
  const r = PLAZA_R + 0.38;
  const a0 = Math.atan2(from.z, from.x);
  const n = 40;
  return Array.from({ length: n + 1 }, (_, k) => {
    const a = a0 + (k / n) * Math.PI * 2 * laps;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r };
  });
}

/** 처음 나타날 때 톡 튀어 오르기 */
function Pop({ delay, play, children }: { delay: number; play: boolean; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const t = useRef(play ? -delay : 1);
  useFrame((_, dt) => {
    if (!ref.current || t.current >= 1) return;
    t.current = Math.min(1, t.current + dt / 0.55);
    const k = Math.max(0, t.current);
    const s = k <= 0 ? 0.001 : 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.16;
    ref.current.scale.setScalar(Math.max(0.001, s));
  });
  return (
    <group ref={ref} scale={play ? 0.001 : 1}>
      {children}
    </group>
  );
}

/** 초점 카메라: 켜면 초점 쪽으로 다가가고, 끄면 마을 가운데로 물러난다 */
function FocusCam({ active, target, home, near }: { active: boolean; target: React.MutableRefObject<THREE.Vector3>; home: number; near: number }) {
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3 } | null;
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const zoom = useRef(0);
  useEffect(() => {
    zoom.current = 1.4;
  }, [active]);
  const goal = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    if (!controls) return;
    if (active) goal.set(target.current.x, 0.3, target.current.z);
    else goal.set(0, 0.2, 0);
    const k = Math.min(1, dt * (active ? 2.6 : 1.5));
    const dx = (goal.x - controls.target.x) * k;
    const dy = (goal.y - controls.target.y) * k;
    const dz = (goal.z - controls.target.z) * k;
    controls.target.x += dx;
    controls.target.y += dy;
    controls.target.z += dz;
    camera.position.x += dx;
    camera.position.y += dy;
    camera.position.z += dz;
    if (zoom.current > 0) {
      zoom.current -= dt;
      const want = (active ? near : home) * (aspect < 0.8 ? 1.4 : 1);
      const off = camera.position.clone().sub(controls.target);
      const len = off.length();
      if (active) {
        // 가까이 볼 땐 위에서 내려다본다 (집 지붕이 주민을 가리지 않게) — 올려다보는 각도 46° 이상
        const h = Math.hypot(off.x, off.z) || 1;
        const minY = Math.tan((46 * Math.PI) / 180) * h;
        if (off.y < minY) off.y += (minY - off.y) * Math.min(1, dt * 2.4);
      }
      off.setLength(len + (want - len) * Math.min(1, dt * 2.4));
      camera.position.copy(controls.target).add(off);
    }
  });
  return null;
}

interface Props {
  model: VillageModel;
  positions: P2[];
  paths: PathSpec[];
  names: string[];
  showTags: boolean;
  focus: VillageFocus;
  selected: number | null;
  intro: boolean;
  onSelect?: (i: number) => void;
  /** 광고 시안 캡처용: 걸어오지 않고 바로 만난 상태로 */
  instant?: boolean;
  /** 초점 맞출 때 카메라 거리 */
  focusDistance?: number;
  /** instant 일 때도 제목 말풍선 대신 관계 콩트를 바로 시작 (행동 데모용) */
  instantScript?: boolean;
  /** 실제로 한 말 (이 기기에서만, 공유 링크엔 없음). null 이면 지어낸 대사만 */
  quotes?: QuoteBank | null;
  /** 말투 복제: 그 사람 말투로 AI 가 지은 대사 (동의 후 받은 것, 이 기기에서만) */
  persona?: PersonaBank | null;
}

/** 콩트 고를 때 웃긴 라벨을 더 자주 */
const REL_WEIGHT: Partial<Record<RelKind, number>> = { banter: 3, agree: 3, laugh: 2, pingpong: 2, name: 1.5 };

export function VillageWorld({ model, positions, paths, names, showTags, focus, selected, intro, onSelect, instant = false, focusDistance = 4.4, instantScript = false, quotes = null, persona = null }: Props) {
  const R = villageRadius(model.residents.length);
  const hasBots = model.bots.length > 0;
  const ground = useMemo(() => buildVillageGround({ R, seed: model.seed, houses: positions, paths, vibe: model.vibe, arcade: hasBots }), [R, model.seed, model.vibe, positions, paths, hasBots]);
  const houses = useMemo(() => model.residents.map((r, i) => buildHouse(r.role, r.hue, model.seed + i * 101)), [model]);
  const creatures = useMemo(() => model.residents.map((r) => buildCreature({ role: r.role, second: r.second, hue: r.hue })), [model]);
  useEffect(
    () => () => {
      ground.solid.dispose();
      ground.glow?.dispose();
    },
    [ground],
  );
  useEffect(
    () => () => {
      for (const b of [...houses, ...creatures]) {
        b.solid.dispose();
        b.glow?.dispose();
      }
    },
    [houses, creatures],
  );

  // 주민이 서는 곳: 문 앞에서 옆으로 비켜서 (앞쪽 집 주민이 자기 집 지붕에 가려지지 않게)
  const homes = useMemo(
    () =>
      positions.map((p, i) => {
        const d = doorOf(p, 0.5);
        const r = Math.hypot(p.x, p.z) || 1;
        const side = i % 2 ? 1 : -1;
        return { x: d.x + (-p.z / r) * 0.4 * side, z: d.z + (p.x / r) * 0.4 * side };
      }),
    [positions],
  );
  const routes = useMemo(() => {
    const m = new Map<string, P2[]>();
    for (const p of paths) {
      m.set(`${p.a}-${p.b}`, p.pts);
      m.set(`${p.b}-${p.a}`, [...p.pts].reverse());
    }
    return m;
  }, [paths]);
  const friends = useMemo(() => model.residents.map((_, i) => paths.filter((p) => p.a === i || p.b === i).map((p) => ({ j: p.a === i ? p.b : p.a, w: p.w }))), [model, paths]);
  const best = useMemo(
    () =>
      model.residents.map((_, i) => {
        const b = model.bonds.find((x) => x.a === i || x.b === i);
        return b ? (b.a === i ? b.b : b.a) : null;
      }),
    [model],
  );
  const rng = useMemo(() => makeRng(model.seed ^ 0x2545f491), [model.seed]);
  const agents = useMemo<Agent[]>(
    () =>
      homes.map((h, i) => ({
        x: h.x,
        z: h.z,
        yaw: Math.atan2(-h.x, -h.z),
        mode: "idle",
        route: [],
        s: 0,
        stopAt: 0,
        boost: 1,
        timer: 2 + i * 0.8,
        wander: null,
        visiting: null,
        returning: false,
        faceTo: null,
        faceTimer: 0,
        hop: 0,
        meet: false,
        partner: null,
        role01: 0,
        moves: [],
        anchor: { x: h.x, z: h.z },
        solo: null,
        nextLine: 3 + i * 1.3,
        flashAt: -1,
        gather: null,
        gatherSaid: false,
        lonely: false,
      })),
    [homes],
  );

  // ───────── 말풍선 (일정표 → React 상태는 바뀔 때만) ─────────
  const [bubbles, setBubbles] = useState<Record<number, Bubble | undefined>>({});
  const live = useRef<Record<number, number>>({}); // i → 말풍선 끝나는 시각
  const queue = useRef<Line[]>([]);
  const now = useRef(0);
  const setBubble = (i: number, b: Bubble | undefined) =>
    setBubbles((prev) => {
      if (!b && !prev[i]) return prev;
      return { ...prev, [i]: b };
    });
  const say = (i: number, text: string, sub: string, at: number, dur: number, tone: Tone = "plain") => queue.current.push({ i, text, sub, at, dur, tone });
  const busyBubbles = () => Object.keys(live.current).length;

  const outer = useRef<(THREE.Group | null)[]>([]);
  const inner = useRef<(THREE.Group | null)[]>([]);
  const flash = useRef<(THREE.Mesh | null)[]>([]);
  const focusPos = useRef(new THREE.Vector3());
  const focusRef = useRef<VillageFocus>(focus);
  focusRef.current = focus;
  const pairNext = useRef(0);
  const namesRef = useRef(names);
  namesRef.current = names;
  const quotesRef = useRef(quotes);
  quotesRef.current = quotes;
  const personaRef = useRef(persona);
  personaRef.current = persona;
  /** 그 사람 말투로 AI 가 지은 대사 하나 ({주민N} 은 지금 이름으로) */
  const aiLine = (i: number, s: PersonaSituation): string | null => {
    const pool = personaRef.current?.lines[i]?.[s];
    return pool?.length ? fillNames(rng.pick(pool), namesRef.current) : null;
  };
  const aiTag = (i: number) => `🤖 ${namesRef.current[i]} 말투`;
  const REAL = "💬 진짜 한 말";
  const ALONE = "🦗 아무도 답 안 한 혼잣말";

  /** 혼자 있을 곳: 내 집 너머 섬 가장자리 (바깥을 보고 앉는다) */
  const lonelySpot = (i: number): P2 => {
    const h = homes[i];
    const r = Math.hypot(h.x, h.z) || 1;
    const far = R - 0.5;
    return { x: (h.x / r) * far, z: (h.z / r) * far };
  };

  const lineCtx = (i: number) => ({ r: model.residents[i], friend: best[i] !== null ? namesRef.current[best[i]!] : null, hour: new Date().getHours(), pick: rng.pick });
  /** 점수 높은 순으로 정렬된 목록에서 고르기 — 앞(빵 터진 말·케미 좋은 주고받기)일수록 자주 */
  const pickTop = <T,>(xs: readonly T[]): T => xs[Math.min(xs.length - 1, Math.floor(xs.length * Math.pow(rng.next(), 1.7)))];

  const relsOf = (a: number, b: number): Relation[] => model.relations.filter((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
  const pickRel = (rels: Relation[]): Relation | null => {
    if (!rels.length) return null;
    let roll = rng.next() * rels.reduce((s, r) => s + (REL_WEIGHT[r.kind] ?? 1), 0);
    for (const r of rels) {
      roll -= REL_WEIGHT[r.kind] ?? 1;
      if (roll <= 0) return r;
    }
    return rels[0];
  };

  const startRoute = (g: Agent, route: P2[], stopShort = 0, boost = 1) => {
    g.route = route;
    g.s = 0;
    g.stopAt = Math.max(0, polylineLength(route) - stopShort);
    g.mode = "walk";
    g.boost = boost;
    g.moves = [];
    g.solo = null;
  };

  const goHome = (i: number) => {
    const g = agents[i];
    const h = homes[i];
    const back = g.visiting !== null && !g.meet && !g.gather ? routes.get(`${g.visiting}-${i}`) : undefined;
    g.meet = false;
    g.gather = null;
    g.gatherSaid = false;
    g.partner = null;
    g.returning = true;
    if (back) {
      const L = polylineLength(back);
      const rest = trimStart(back, Math.min(L, 0.32));
      startRoute(g, [{ x: g.x, z: g.z }, ...rest, h]);
    } else startRoute(g, [{ x: g.x, z: g.z }, h]);
  };

  /** 둘이 만나서 관계대로 콩트 (반환: 길이 초) */
  const playPair = (i: number, j: number, forced: RelKind | null | undefined, t: number, hold: boolean): number => {
    const rels = relsOf(i, j);
    const rel = forced ? (rels.find((r) => r.kind === forced) ?? pickRel(rels)) : pickRel(rels);
    const kind = rel?.kind ?? null;
    const [p0, p1] = rel && DIRECTED_SCRIPT.has(rel.kind) ? [rel.a, rel.b] : [i, j];
    const nm = namesRef.current;
    const q = quotesRef.current;
    const exs = q && rel ? q.pairs[pairKey(rel.kind, rel.a, rel.b)] : undefined;
    let sc = pairScript(kind, nm[p0], nm[p1], rng.pick);
    let realTag = "";
    const dialogs = rel ? personaRef.current?.pairs[pairKey(rel.kind, rel.a, rel.b)] : undefined;
    const roll = rng.next();
    if (rel && dialogs?.length && (exs?.length ? roll < 0.45 : roll < 0.85)) {
      const d = rng.pick(dialogs);
      sc = realScript(kind, d.map((l) => ({ who: l.who === p0 ? 0 : 1, text: fillNames(l.text, nm) })));
      realTag = " · 🤖 둘 말투로 AI가 지은 대화";
    } else if (rel && exs?.length && rng.chance(0.85)) {
      const ex = pickTop(exs);
      const other = ex.first === rel.a ? rel.b : rel.a;
      const real: RealLine[] = ex.lines.map((text, k) => ({ who: (k % 2 === 0 ? ex.first : other) === p0 ? 0 : 1, text }));
      sc = realScript(kind, real);
      realTag = ` · 💬 진짜 주고받은 말${ex.laughs >= 2 ? ` · 😂 ${ex.laughs}명 빵 터짐` : ""}`;
    }
    const sub = rel ? `${RELATION[rel.kind].icon} ${RELATION[rel.kind].title}${realTag}` : `${nm[i]} → ${nm[j]}`;
    const tone: Tone = kind === "banter" ? "rough" : kind === "agree" ? "agree" : "plain";
    for (const b of sc.beats) say(b.who === 0 ? p0 : p1, b.text, sub, t + b.at, b.dur, tone);
    for (const [k, w] of [
      [p0, 0],
      [p1, 1],
    ] as const) {
      const g = agents[k];
      g.mode = "chat";
      g.solo = null;
      g.partner = k === p0 ? p1 : p0;
      g.role01 = w;
      g.anchor = { x: g.x, z: g.z };
      g.moves = sc.moves.map((m) => ({ ...m, from: t + m.from, to: t + m.to }));
      g.timer = hold ? 1e9 : sc.length;
      g.wander = null;
    }
    return sc.length;
  };

  /** 혼자 있기: 섬 가장자리로 가서 바깥을 보고 앉아, 아무도 답 안 했던 실제 혼잣말을 중얼거린다 */
  const startAlone = (i: number) => {
    const g = agents[i];
    if (!g) return;
    g.visiting = null;
    g.returning = false;
    g.gather = null;
    g.wander = null;
    startRoute(g, [{ x: g.x, z: g.z }, lonelySpot(i)]);
    g.lonely = true;
  };

  /** 혼자 하는 특기 */
  const playSolo = (i: number, t: number) => {
    const g = agents[i];
    const ctx = lineCtx(i);
    const act = soloAct(ctx);
    const sp = TEMPER[model.residents[i].role].special;
    // 특기 대사도 되도록 그 사람이 실제로 한 말로
    const q = quotesRef.current;
    let tag = "";
    if (q) {
      const one = (pool: string[] | undefined): string[] => (pool && pool.length ? [pickTop(pool)] : []);
      let real: string[] = [];
      let realTag = REAL;
      if (sp === "gather") real = one(q.openers[i]);
      else if (sp === "goodnight") real = one(q.closers[i]);
      else if (sp === "laughfit") real = one(q.laughs[i]);
      else if (sp === "monologue") {
        if (q.alone[i]?.length) {
          real = pickTop(q.alone[i]);
          realTag = ALONE;
        } else if ((q.idle[i]?.length ?? 0) >= 2) {
          // 서로 다른 두 마디를 연달아
          const a = pickTop(q.idle[i]);
          const b = q.idle[i].find((x) => x !== a && x.text !== a.text) ?? a;
          real = a === b ? [a.text] : [a.text, b.text];
          realTag = qlineTag(a);
        }
      } else if (sp === "question" && q.asks[i]?.length) {
        const a: QLine = pickTop(q.asks[i]);
        real = [a.text];
        realTag = qlineTag(a);
      }
      if (real.length) {
        let at = 0;
        act.lines = real.map((text) => {
          const l = { text, at, dur: durOf(text) };
          at += l.dur + 0.2;
          return l;
        });
        act.length = Math.max(act.length, at + 0.4);
        tag = realTag;
      }
    }
    act.lines.forEach((l) => say(i, l.text, tag, t + l.at, l.dur));
    if (sp === "zoom") {
      startRoute(g, [{ x: g.x, z: g.z }, ...plazaLap({ x: g.x, z: g.z }), homes[i]], 0, 1.7);
      g.returning = true;
      return;
    }
    if (sp === "gather") {
      const r = Math.hypot(g.x, g.z) || 1;
      const spot = { x: (g.x / r) * (PLAZA_R + 0.3), z: (g.z / r) * (PLAZA_R + 0.3) };
      startRoute(g, [{ x: g.x, z: g.z }, spot]);
      g.gather = "host";
      g.gatherSaid = false;
      g.visiting = null;
      g.returning = false;
      const guests = friends[i]
        .map((f) => f.j)
        .filter((j) => agents[j].mode === "idle" && !agents[j].meet)
        .slice(0, 2);
      guests.forEach((j, k) => {
        const o = agents[j];
        const tan = { x: -spot.z / (PLAZA_R + 0.3), z: spot.x / (PLAZA_R + 0.3) };
        const target = { x: spot.x + tan.x * (k ? 0.32 : -0.32), z: spot.z + tan.z * (k ? 0.32 : -0.32) };
        o.gather = "guest";
        o.visiting = i;
        o.returning = false;
        startRoute(o, [{ x: o.x, z: o.z }, target]);
      });
      return;
    }
    if (sp === "call") {
      const j = best[i];
      const o = j !== null ? agents[j] : null;
      if (j !== null && o && o.mode === "idle" && !o.meet) {
        o.faceTo = { x: g.x, z: g.z };
        o.faceTimer = 2.6;
        say(j, rng.pick(["왜~?", "어 왜 ㅋㅋ", "나 불렀어?"]), "", t + 1.1, 1.5);
      }
    }
    if (sp === "goodnight") {
      const others = agents.map((_, k) => k).filter((k) => k !== i && agents[k].mode === "idle" && !agents[k].meet);
      others.slice(0, 2).forEach((k, n) => say(k, rng.pick(["굿밤~", "잘 자~ 🌙", "벌써?? ㅋㅋ"]), "", t + 0.9 + n * 0.7, 1.5));
    }
    if (sp === "snap") g.flashAt = t + 0.4;
    g.mode = "solo";
    g.solo = sp;
    g.timer = act.length;
    g.hop = sp === "monologue" || sp === "call" || sp === "goodnight" ? 1 : g.hop;
  };

  // 바깥(이야기 카드·주민 목록)에서 온 초점 명령
  useEffect(() => {
    const leaving = agents.map((g, i) => (g.meet ? i : -1)).filter((i) => i >= 0);
    queue.current = queue.current.filter((l) => !leaving.includes(l.i) && (!focus || focus.kind !== "pair" || (l.i !== focus.a && l.i !== focus.b)));
    leaving.forEach((i) => {
      setBubble(i, undefined);
      delete live.current[i];
      goHome(i);
    });
    pairNext.current = 0;
    if (!focus) return;
    if (focus.kind === "pair") {
      const { a, b } = focus;
      if (!agents[a] || !agents[b]) return;
      // 만나는 곳: 두 집 사이 쪽 광장 가장자리 (탁 트여서 잘 보인다)
      const mx = (homes[a].x + homes[b].x) / 2;
      const mz = (homes[a].z + homes[b].z) / 2;
      const r = Math.hypot(mx, mz) || 1;
      const spot: P2 = { x: (mx / r) * (PLAZA_R + 0.22), z: (mz / r) * (PLAZA_R + 0.22) };
      const dir: P2 = { x: -mz / r, z: mx / r };
      focusPos.current.set(spot.x, 0.3, spot.z);
      [
        [a, b, -1],
        [b, a, 1],
      ].forEach(([k, other, sgn]) => {
        const g = agents[k];
        const target = { x: spot.x + dir.x * 0.22 * sgn, z: spot.z + dir.z * 0.22 * sgn };
        setBubble(k, undefined);
        delete live.current[k];
        if (instant) {
          g.x = target.x;
          g.z = target.z;
          g.mode = "chat";
          g.meet = true;
          g.partner = other;
          g.anchor = target;
          g.moves = [];
          g.timer = 1e9;
          g.yaw = Math.atan2(-dir.x * sgn, -dir.z * sgn);
          if (k === a && !instantScript) setBubble(k, { text: focus.title, sub: focus.sub, tone: "plain" });
        } else {
          startRoute(g, [{ x: g.x, z: g.z }, target], 0, 1.25);
          g.meet = true;
          g.returning = false;
          g.gather = null;
          g.visiting = other;
        }
      });
    } else if (focus.kind === "alone" && agents[focus.i]) {
      startAlone(focus.i);
    } else if (focus.kind === "one" && agents[focus.i]) {
      const g = agents[focus.i];
      g.hop = 1;
      const poke = aiLine(focus.i, "poke");
      setBubble(focus.i, { text: poke ?? idleLine(lineCtx(focus.i)), sub: poke ? `${focus.title} · ${aiTag(focus.i)}` : `${focus.title} · ${focus.sub}`, tone: "plain" });
      live.current[focus.i] = Infinity;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.nonce, agents]);

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const t = state.clock.elapsedTime;
    now.current = t;
    const f = focusRef.current;

    // 1) 말풍선 일정
    if (queue.current.length) {
      const due = queue.current.filter((l) => l.at <= t);
      if (due.length) {
        queue.current = queue.current.filter((l) => l.at > t);
        for (const l of due) {
          if (f?.kind === "one" && l.i === f.i) continue;
          if (!live.current[l.i] && busyBubbles() >= MAX_BUBBLES) continue;
          live.current[l.i] = t + l.dur;
          setBubble(l.i, { text: l.text, sub: l.sub, tone: l.tone });
        }
      }
    }
    for (const k of Object.keys(live.current)) {
      const i = Number(k);
      if (live.current[i] < t) {
        delete live.current[i];
        setBubble(i, undefined);
      }
    }

    if ((f?.kind === "one" || f?.kind === "alone") && agents[f.i]) focusPos.current.set(agents[f.i].x, 0.3, agents[f.i].z);

    // 2) 이야기 카드의 두 주민: 둘 다 도착하면 그 관계 콩트를 되풀이
    if (f?.kind === "pair" && (!instant || instantScript)) {
      const A = agents[f.a];
      const B = agents[f.b];
      if (A && B && A.meet && B.meet && A.mode === "chat" && B.mode === "chat" && t >= pairNext.current && pairNext.current >= 0) {
        const len = playPair(f.a, f.b, f.rel, t, true);
        for (const g of [A, B]) g.meet = true;
        pairNext.current = t + len + 1.6;
      }
    }

    agents.forEach((g, i) => {
      const temper = TEMPER[model.residents[i].role];
      let moving = false;
      let lift = 0;
      let roll = 0;
      let pitch = 0;
      let yawOff = 0;

      if (g.mode === "idle") {
        g.timer -= dt;
        if (g.faceTimer > 0 && g.faceTo) {
          g.faceTimer -= dt;
          g.yaw = lerpAngle(g.yaw, Math.atan2(g.faceTo.x - g.x, g.faceTo.z - g.z), Math.min(1, dt * 6));
        } else if (g.wander) {
          const dx = g.wander.x - g.x;
          const dz = g.wander.z - g.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.02) g.wander = null;
          else {
            const step = Math.min(d, WANDER * temper.speed * dt);
            g.x += (dx / d) * step;
            g.z += (dz / d) * step;
            g.yaw = lerpAngle(g.yaw, Math.atan2(dx, dz), Math.min(1, dt * 6));
            moving = true;
          }
        } else if (rng.chance(dt * 0.5)) {
          const h = homes[i];
          const ang = rng.next() * Math.PI * 2;
          const rr = rng.range(0.04, temper.roam);
          g.wander = { x: h.x + Math.sin(ang) * rr, z: h.z + Math.cos(ang) * rr };
        }
        // 혼잣말
        if (t >= g.nextLine && !live.current[i] && busyBubbles() < 4 && rng.chance(temper.chatty * dt * 6) && !(f?.kind === "one" && f.i === i)) {
          const q = quotesRef.current;
          const laughs = q && model.residents[i].role === "laugher" ? (q.laughs[i] ?? []) : [];
          const lines = q?.idle[i] ?? [];
          const hr = new Date().getHours();
          const ai = personaRef.current ? ((hr >= 22 || hr < 6) && rng.chance(0.5) ? aiLine(i, "night") : null) ?? aiLine(i, "idle") : null;
          if (ai && rng.chance(0.5)) {
            say(i, ai, aiTag(i), t, durOf(ai));
          } else if (laughs.length && rng.chance(0.45)) {
            const text = pickTop(laughs);
            say(i, text, "😂 진짜 웃음", t, durOf(text));
          } else if (lines.length && rng.chance(0.85)) {
            const l = pickTop(lines);
            say(i, l.text, qlineTag(l), t, durOf(l.text));
          } else if (ai) say(i, ai, aiTag(i), t, durOf(ai));
          else say(i, idleLine(lineCtx(i)), "", t, 2.2);
          g.nextLine = t + rng.range(5, 10);
        }
        // 다음에 뭘 할까 (성격대로)
        if (g.timer <= 0 && !g.meet && !(f?.kind === "one" && f.i === i)) {
          const fr = friends[i];
          const q = quotesRef.current;
          const wVisit = fr.length ? temper.social : 0;
          const wSolo = temper.flair;
          const wAlone = q?.alone[i]?.length ? (q.loner === i ? 1.3 : 0.15) : 0; // 혼잣말 장인의 시그니처, 다른 주민은 가끔
          const roll0 = rng.next() * (wVisit + wSolo + wAlone + 1.1);
          if (roll0 >= wVisit + wSolo && roll0 < wVisit + wSolo + wAlone) startAlone(i);
          else if (roll0 < wVisit) {
            let pick = rng.next() * fr.reduce((s, x) => s + x.w, 0);
            let j = fr[0].j;
            for (const x of fr) {
              pick -= x.w;
              if (pick <= 0) {
                j = x.j;
                break;
              }
            }
            const route = routes.get(`${i}-${j}`);
            if (route) {
              g.visiting = j;
              g.returning = false;
              g.wander = null;
              startRoute(g, [{ x: g.x, z: g.z }, ...route], 0.32);
            }
          } else if (roll0 < wVisit + wSolo) playSolo(i, t);
          g.timer = rng.range(3, 7) / Math.max(0.5, temper.social);
        }
        // 버릇
        switch (temper.idle) {
          case "hop": {
            const ph = (t + i * 0.7) % 1.7;
            lift = ph < 0.32 ? Math.sin((ph / 0.32) * Math.PI) * 0.06 : 0;
            break;
          }
          case "flutter":
            lift = Math.abs(Math.sin(t * 11 + i)) * 0.02;
            break;
          case "sway":
            roll = Math.sin(t * 1.4 + i) * 0.09;
            break;
          case "sit":
            lift = -0.012;
            pitch = Math.sin(t * 1.2 + i) * 0.04;
            break;
          case "scan":
            yawOff = Math.sin(t * 0.8 + i) * 0.55;
            break;
          case "plod":
            lift = Math.abs(Math.sin(t * 2 + i)) * 0.01;
            break;
          case "bounce":
            lift = Math.abs(Math.sin(t * 4 + i)) * 0.045;
            break;
          case "float":
            lift = 0.04 + Math.sin(t * 1.6 + i) * 0.035;
            break;
        }
      } else if (g.mode === "walk") {
        g.s += WALK * temper.speed * g.boost * dt * (g.meet ? 1.25 : 1);
        if (g.s >= g.stopAt) {
          const end = pointAt(g.route, g.stopAt);
          g.x = end.x;
          g.z = end.z;
          g.boost = 1;
          if (g.returning) {
            g.mode = "idle";
            g.returning = false;
            g.visiting = null;
            g.timer = rng.range(3, 7);
          } else if (g.lonely) {
            g.lonely = false;
            g.mode = "solo";
            g.solo = "alone";
            g.yaw = Math.atan2(g.x, g.z); // 섬 바깥(밤하늘)을 본다
            const q = quotesRef.current;
            const eps = q?.alone[i] ?? [];
            const ai = !eps.length ? [aiLine(i, "alone"), aiLine(i, "alone")].filter((x, k, a): x is string => !!x && a.indexOf(x) === k) : [];
            const lines = eps.length ? pickTop(eps) : ai;
            const tag = eps.length ? ALONE : aiTag(i);
            let at = 0.4;
            for (const text of lines) {
              const dur = durOf(text) + 0.4;
              say(i, text, tag, t + at, dur);
              at += dur + 0.35;
            }
            say(i, "…🦗", "귀뚤귀뚤", t + at + 0.2, 1.8);
            g.timer = at + 2.4;
          } else if (g.gather === "host") {
            g.mode = "solo";
            g.solo = "gather";
            g.timer = 6;
            g.hop = 1;
          } else if (g.gather === "guest" && g.visiting !== null) {
            const host = agents[g.visiting];
            g.mode = "chat";
            g.partner = g.visiting;
            g.moves = [];
            g.anchor = { x: g.x, z: g.z };
            g.timer = 3.6;
            g.hop = 1;
            const hi = aiLine(i, "meet");
            say(i, hi ?? rng.pick(["왜 왜?", "무슨 일인데?", "나 왔어!", "뭐야 뭐야"]), hi ? aiTag(i) : "", t + 0.1, hi ? durOf(hi) : 1.6);
            if (host && !host.gatherSaid) {
              host.gatherSaid = true;
              say(g.visiting, rng.pick(["그냥 심심해서 ㅎㅎ", "모였다 ㅎㅎ", "놀자~!"]), "", t + 1.3, 1.8);
            }
          } else if (g.visiting !== null) {
            const j = g.visiting;
            const o = agents[j];
            if (g.meet) {
              g.mode = "chat";
              g.partner = j;
              g.anchor = { x: g.x, z: g.z };
              g.moves = [];
              g.timer = 1e9;
              g.hop = 1;
            } else if (o && o.mode === "idle" && !o.meet) {
              o.faceTo = { x: g.x, z: g.z };
              o.faceTimer = 0;
              playPair(i, j, null, t, false);
              g.hop = 1;
            } else {
              g.mode = "chat";
              g.partner = null;
              g.moves = [];
              g.timer = 1.8;
              say(i, rng.pick(["집에 없네…", "다음에 올게~", "바쁘구나 ㅎ"]), "", t, 1.6);
            }
          } else {
            g.mode = "idle";
            g.timer = rng.range(2, 5);
          }
        } else {
          const q = pointAt(g.route, g.s);
          const ahead = pointAt(g.route, Math.min(g.stopAt, g.s + 0.06));
          if (Math.hypot(ahead.x - q.x, ahead.z - q.z) > 1e-4) g.yaw = lerpAngle(g.yaw, Math.atan2(ahead.x - q.x, ahead.z - q.z), Math.min(1, dt * 8));
          g.x = q.x;
          g.z = q.z;
          moving = true;
        }
      } else if (g.mode === "chat") {
        g.timer -= dt;
        const P = g.partner !== null ? agents[g.partner] : null;
        let px = g.anchor.x;
        let pz = g.anchor.z;
        let yawTo: number | null = null;
        for (const m of g.moves) {
          if (m.kind === "chase" && t > m.to && !m.done) {
            m.done = true;
            g.anchor = { x: g.x, z: g.z };
            px = g.x;
            pz = g.z;
          }
          if (t < m.from || t > m.to || (m.who !== undefined && m.who !== g.role01)) continue;
          const u = (t - m.from) / Math.max(1e-3, m.to - m.from);
          const dx = P ? P.anchor.x - g.anchor.x : 0;
          const dz = P ? P.anchor.z - g.anchor.z : 0;
          const d = Math.hypot(dx, dz) || 1;
          switch (m.kind) {
            case "bonk": {
              const k = Math.sin(u * Math.PI) * 0.17;
              px += (dx / d) * k;
              pz += (dz / d) * k;
              lift = Math.sin(u * Math.PI) * 0.05;
              break;
            }
            case "chase": {
              if (!P) break;
              const runner = g.role01 === 1 ? g.anchor : P.anchor;
              const cx = (g.anchor.x + P.anchor.x) / 2;
              const cz = (g.anchor.z + P.anchor.z) / 2;
              const th0 = Math.atan2(runner.z - cz, runner.x - cx);
              const a = th0 + 3.1 * (t - m.from) - (g.role01 === 0 ? 0.85 : 0);
              px = cx + Math.cos(a) * 0.42;
              pz = cz + Math.sin(a) * 0.42;
              yawTo = Math.atan2(-Math.sin(a), Math.cos(a));
              lift = Math.abs(Math.sin(t * 14 + i)) * 0.05;
              moving = true;
              break;
            }
            case "hug": {
              const k = Math.min(1, u * 4) * 0.08;
              px += (dx / d) * k;
              pz += (dz / d) * k;
              lift = Math.abs(Math.sin(u * Math.PI * 4)) * 0.05;
              break;
            }
            case "highfive":
              lift = Math.sin(u * Math.PI) * 0.17;
              break;
            case "hopturn":
              lift = Math.abs(Math.sin((t - m.from) * 9 + g.role01 * 1.6)) * 0.06;
              break;
            case "laughroll":
              roll = Math.sin((t - m.from) * 13) * 0.45 * (1 - u * 0.5);
              lift = Math.abs(Math.sin((t - m.from) * 7)) * 0.04;
              break;
            case "shy":
              roll = Math.sin((t - m.from) * 2.2) * 0.15;
              yawOff = g.role01 ? 0.5 : -0.5;
              break;
          }
        }
        g.x = px;
        g.z = pz;
        if (yawTo !== null) g.yaw = lerpAngle(g.yaw, yawTo, Math.min(1, dt * 10));
        else if (P) g.yaw = lerpAngle(g.yaw, Math.atan2(P.x - g.x, P.z - g.z), Math.min(1, dt * 6));
        if (g.timer <= 0 && !g.meet) {
          g.moves = [];
          if (g.visiting !== null || g.gather) goHome(i);
          else if (Math.hypot(g.x - homes[i].x, g.z - homes[i].z) > 0.15) {
            g.partner = null;
            g.returning = true;
            startRoute(g, [{ x: g.x, z: g.z }, homes[i]]);
          } else {
            g.mode = "idle";
            g.partner = null;
            g.timer = rng.range(2.5, 6);
          }
        }
      } else {
        // 혼자 하는 특기
        g.timer -= dt;
        const s = g.solo;
        const k = t;
        if (s === "laughfit") {
          roll = Math.sin(k * 13) * 0.45;
          lift = Math.abs(Math.sin(k * 7)) * 0.05;
        } else if (s === "owl") {
          const night = new Date().getHours() >= 22 || new Date().getHours() < 6;
          if (night) {
            g.yaw += dt * 5;
            lift = Math.abs(Math.sin(k * 6)) * 0.06;
          } else {
            lift = -0.03;
            pitch = 0.25 + Math.sin(k * 1.5) * 0.05;
          }
        } else if (s === "snap" || s === "question") {
          yawOff = Math.sin(k * (s === "snap" ? 3 : 1.6)) * 0.6;
        } else if (s === "scroll") {
          roll = Math.sin(k * 1.8) * 0.12;
        } else if (s === "nod") {
          pitch = Math.sin(k * 6) * 0.25;
          lift = -0.01;
        } else if (s === "sparkle") {
          lift = 0.12 + Math.sin(k * 2) * 0.04;
          g.yaw += dt * 1.6;
        } else if (s === "monologue") {
          lift = Math.abs(Math.sin(k * 9)) * 0.035;
        } else if (s === "gather") {
          lift = Math.abs(Math.sin(k * 5)) * 0.04;
        } else if (s === "alone") {
          lift = -0.02;
          pitch = 0.14 + Math.sin(k * 1.1) * 0.03; // 살짝 웅크리고 앉아서
          roll = Math.sin(k * 0.9) * 0.05;
        }
        if (g.timer <= 0) {
          const wasAlone = s === "alone";
          g.solo = null;
          if (g.gather || wasAlone) goHome(i);
          else {
            g.mode = "idle";
            g.timer = rng.range(3, 7);
          }
        }
      }

      if (g.hop > 0) g.hop = Math.max(0, g.hop - dt * 1.8);
      const hopY = g.hop > 0 ? Math.sin((1 - g.hop) * Math.PI) * 0.16 : 0;
      const bob = moving ? Math.abs(Math.sin(t * 9 * Math.min(1.8, temper.speed) + i)) * 0.045 : Math.sin(t * 1.7 + i * 1.3) * 0.008;
      const o = outer.current[i];
      if (o) {
        o.position.set(g.x, 0, g.z);
        o.rotation.y = g.yaw + yawOff;
      }
      const n = inner.current[i];
      if (n) {
        n.position.y = bob + hopY + lift;
        n.rotation.z = roll + (moving ? Math.sin(t * 9 + i) * 0.08 : 0);
        n.rotation.x = pitch;
      }
      const fl = flash.current[i];
      if (fl) {
        const u = (t - g.flashAt) / 0.3;
        fl.scale.setScalar(u >= 0 && u <= 1 ? 0.05 + Math.sin(u * Math.PI) * 0.5 : 0.0001);
      }
    });
  });

  // 주민을 누르면 반가워하며 성격대로 한마디 (주민 목록 탭에서 보이는 초점 말풍선과 별개)
  useEffect(() => {
    if (selected === null || !agents[selected]) return;
    agents[selected].hop = 1;
  }, [selected, agents]);

  const village = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (village.current) village.current.position.y = Math.sin(s.clock.elapsedTime * 0.6) * 0.04;
  });

  const focusActive = !!focus;

  return (
    <>
      <group ref={village}>
        <mesh geometry={ground.solid} material={SPECIMEN_SOLID} receiveShadow castShadow />
        {ground.glow && <mesh geometry={ground.glow} material={SPECIMEN_GLOW} />}
        {model.residents.map((r, i) => {
          const p = positions[i];
          if (!p) return null;
          return (
            <group
              key={`h${i}`}
              position={[p.x, 0, p.z]}
              rotation={[0, facePlaza(p), 0]}
              onClick={(e) => {
                e.stopPropagation();
                onSelect?.(i);
              }}
            >
              <Pop delay={0.1 + i * 0.09} play={intro}>
                <group scale={0.72 + 0.28 * r.size}>
                  <mesh geometry={houses[i].solid} material={SPECIMEN_SOLID} castShadow receiveShadow />
                  {houses[i].glow && <mesh geometry={houses[i].glow!} material={SPECIMEN_GLOW} />}
                </group>
              </Pop>
            </group>
          );
        })}
        {model.residents.map((r, i) => {
          const c = creatures[i];
          const sc = 0.86 + 0.34 * r.size;
          const top = c.anchors.top * sc;
          const b = bubbles[i];
          return (
            <group
              key={`c${i}`}
              ref={(el) => {
                outer.current[i] = el;
              }}
              position={[homes[i]?.x ?? 0, 0, homes[i]?.z ?? 0]}
              onClick={(e) => {
                e.stopPropagation();
                onSelect?.(i);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                document.body.style.cursor = "pointer";
              }}
              onPointerOut={() => {
                document.body.style.cursor = "";
              }}
            >
              <Pop delay={0.55 + model.residents.length * 0.09 + i * 0.07} play={intro}>
                <group
                  ref={(el) => {
                    inner.current[i] = el;
                  }}
                  scale={sc}
                >
                  <mesh geometry={c.solid} material={SPECIMEN_SOLID} castShadow />
                  {c.glow && <mesh geometry={c.glow} material={SPECIMEN_GLOW} />}
                </group>
              </Pop>
              {r.role === "sharer" && (
                <mesh
                  ref={(el) => {
                    flash.current[i] = el;
                  }}
                  position={[0, 0.3 * sc, 0.12 * sc]}
                  scale={0.0001}
                >
                  <sphereGeometry args={[1, 10, 8]} />
                  <meshBasicMaterial color="#fffbe6" transparent opacity={0.9} toneMapped={false} />
                </mesh>
              )}
              {selected === i && (
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
                  <ringGeometry args={[0.22, 0.29, 28]} />
                  <meshBasicMaterial color="#fff3c4" transparent opacity={0.9} toneMapped={false} />
                </mesh>
              )}
              {(showTags || b) && (
                <Html position={[0, top + (b ? 0.2 : 0.1), 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
                  {b ? (
                    <div style={{ ...bubbleStyle, ...(b.tone === "rough" ? roughStyle : b.tone === "agree" ? agreeStyle : null) }}>
                      {b.text}
                      {b.sub && <div style={{ fontSize: 11, color: "#b8b0e8", marginTop: 2 }}>{b.sub}</div>}
                    </div>
                  ) : (
                    <div style={tagStyle}>{names[i]}</div>
                  )}
                </Html>
              )}
            </group>
          );
        })}
      </group>
      <FocusCam active={focusActive} target={focusPos} home={R * 2.0 + 1.4} near={focusDistance} />
    </>
  );
}

const bubbleStyle: React.CSSProperties = {
  background: "rgba(20,17,40,0.92)",
  border: "1px solid #3a3360",
  color: "#fff",
  borderRadius: 13,
  padding: "6px 10px",
  fontSize: 12.5,
  fontWeight: 700,
  lineHeight: 1.4,
  width: "max-content",
  maxWidth: 200,
  textAlign: "center",
  boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
  whiteSpace: "normal",
  wordBreak: "keep-all",
};

/** 티격태격 말풍선: 붉은 테두리 */
const roughStyle: React.CSSProperties = { border: "2px solid #ff6b8a", background: "rgba(48,14,30,0.94)" };
/** 맞장구 말풍선: 초록 테두리 */
const agreeStyle: React.CSSProperties = { border: "2px solid #6fe3a8", background: "rgba(14,40,32,0.94)" };

const tagStyle: React.CSSProperties = {
  background: "rgba(20,17,40,0.72)",
  color: "#f4f1ff",
  borderRadius: 999,
  padding: "2px 8px",
  fontSize: 11,
  fontWeight: 700,
  whiteSpace: "nowrap",
};
