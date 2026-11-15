// 섬 위를 돌아다니는 모모.
// 혼자 둘 때: 표본을 하나씩 찾아가(최근 일기일수록 자주) 그날 감정에 맞는 한마디 → 잠깐 쉼 → 다음 표본.
//            가끔은 가운데 관측소 앞에서 쉬거나 빈 땅을 산책한다.
// 명령을 받으면: 누른 표본이나 땅으로 바로 걸어간다. 새로 심은 표본이 생기면 제일 먼저 보러 간다.
// 매 프레임 상태는 ref 로만 다루고, React 상태는 말풍선이 바뀔 때만 갱신한다.
import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { MomoCharacter } from "@/diorama/MomoCharacter";
import { STAGES, type GrowthStage } from "@/diorama/growth";
import { makeRng } from "@/specimen/assembler";
import { PLAZA_RADIUS } from "./layout";

export type MomoCommand =
  | { kind: "visit"; id: string; nonce: number }
  | { kind: "goto"; x: number; z: number; nonce: number };

export interface Spot {
  id: string;
  x: number;
  z: number;
  /** 피해 다닐 반지름 */
  r: number;
  title: string;
  /** 도착하면 할 말 */
  line: string;
}

const MOMO_SCALE = 1.45;
const SPEED = 0.85;
const OBSERVATORY_R = 0.52;
const REST = { x: 0, z: 0.82 };

type Mode = "idle" | "walk" | "visit";

function lerpAngle(a: number, b: number, t: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

interface Props {
  spots: Spot[];
  radius: number;
  stage: GrowthStage;
  soul: string;
  command: MomoCommand | null;
  /** 모모 위치(섬 좌표)를 밖으로 알려 주는 공유 벡터 — 따라가기 카메라용 */
  momoPos: React.MutableRefObject<THREE.Vector3>;
}

export function MomoWanderer({ spots, radius, stage, soul, command, momoPos }: Props) {
  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const spotsRef = useRef(spots);
  spotsRef.current = spots;
  const radiusRef = useRef(radius);
  radiusRef.current = radius;
  const st = useRef({
    mode: "idle" as Mode,
    timer: 1.2,
    walkT: 0,
    yaw: 0,
    target: null as Spot | null,
    rest: false,
    goal: new THREE.Vector3(),
    hop: 0,
    visited: new Set<string>(),
    rng: makeRng(20261110),
  });
  const [bubble, setBubble] = useState<{ text: string; sub: string } | null>(null);

  const r0 = 0.13 * STAGES[stage].bodyScale * MOMO_SCALE;

  const clamp = (v: THREE.Vector3) => {
    const lim = radiusRef.current - 0.4;
    const d = Math.hypot(v.x, v.z);
    if (d > lim) v.multiplyScalar(lim / d);
    return v;
  };

  const goVisit = (s: Spot) => {
    const p = momoPos.current;
    const d = new THREE.Vector3(p.x - s.x, 0, p.z - s.z);
    if (d.lengthSq() < 1e-4) d.set(0, 0, 1);
    d.normalize().multiplyScalar(s.r + 0.32);
    const g = st.current;
    g.target = s;
    g.rest = false;
    g.goal.copy(clamp(new THREE.Vector3(s.x + d.x, 0, s.z + d.z)));
    g.mode = "walk";
    g.walkT = 0;
    setBubble(null);
  };

  const goPoint = (x: number, z: number, rest = false) => {
    const g = st.current;
    g.target = null;
    g.rest = rest;
    g.goal.copy(clamp(new THREE.Vector3(x, 0, z)));
    g.mode = "walk";
    g.walkT = 0;
    setBubble(null);
  };

  const pickNext = () => {
    const g = st.current;
    const list = spotsRef.current;
    const roll = g.rng.next();
    if (!list.length || roll < 0.16) return goPoint(REST.x, REST.z, true);
    if (roll < 0.28) {
      const t = g.rng.next() * Math.PI * 2;
      const rr = PLAZA_RADIUS + g.rng.next() * Math.max(0.2, radiusRef.current - PLAZA_RADIUS - 0.6);
      return goPoint(Math.sin(t) * rr, Math.cos(t) * rr);
    }
    let pool = list.filter((s) => !g.visited.has(s.id));
    if (!pool.length) {
      g.visited.clear();
      pool = list;
    }
    // 최근 일기(배열 뒤쪽)일수록 자주 찾아간다
    const weights = pool.map((s) => 1 + (list.indexOf(s) / Math.max(1, list.length - 1)) * 2);
    let pick = g.rng.next() * weights.reduce((x, y) => x + y, 0);
    let chosen = pool[0];
    for (let i = 0; i < pool.length; i++) {
      pick -= weights[i];
      if (pick <= 0) {
        chosen = pool[i];
        break;
      }
    }
    g.visited.add(chosen.id);
    goVisit(chosen);
  };

  useEffect(() => {
    if (!command) return;
    if (command.kind === "visit") {
      const s = spotsRef.current.find((x) => x.id === command.id);
      if (s) {
        st.current.visited.add(s.id);
        goVisit(s);
      }
    } else {
      goPoint(command.x, command.z);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command?.nonce]);

  const tmp = useRef({ to: new THREE.Vector3(), push: new THREE.Vector3() });

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const g = st.current;
    const p = momoPos.current;
    const t = state.clock.elapsedTime;
    let moving = false;

    if (g.mode === "idle") {
      g.timer -= dt;
      if (g.timer <= 0) pickNext();
    } else if (g.mode === "walk") {
      g.walkT += dt;
      const to = tmp.current.to.set(g.goal.x - p.x, 0, g.goal.z - p.z);
      const dist = to.length();
      if (dist < 0.06) {
        if (g.target) {
          g.mode = "visit";
          g.timer = 2.9;
          g.hop = 1;
          setBubble({ text: g.target.line, sub: g.target.title });
        } else if (g.rest) {
          g.mode = "idle";
          g.timer = 3.2;
          setBubble({ text: "관측소 앞에서 잠깐 쉬는 중", sub: "밤하늘 보는 시간" });
        } else {
          g.mode = "idle";
          g.timer = g.rng.range(0.8, 1.6);
        }
      } else {
        to.divideScalar(dist);
        // 다른 표본·관측소를 비켜 간다
        const push = tmp.current.push.set(0, 0, 0);
        for (const o of spotsRef.current) {
          if (g.target && o.id === g.target.id && dist < 1.0) continue;
          const dx = p.x - o.x;
          const dz = p.z - o.z;
          const d = Math.hypot(dx, dz);
          const lim = o.r + 0.4;
          if (d < lim && d > 1e-4) {
            push.x += (dx / d) * (lim - d) * 2.2;
            push.z += (dz / d) * (lim - d) * 2.2;
          }
        }
        const dc = Math.hypot(p.x, p.z);
        const limC = OBSERVATORY_R + 0.35;
        if (dc < limC && dc > 1e-4) {
          push.x += (p.x / dc) * (limC - dc) * 2.5;
          push.z += (p.z / dc) * (limC - dc) * 2.5;
        }
        const dir = to.add(push).normalize();
        const step = Math.min(dist, SPEED * dt);
        p.x += dir.x * step;
        p.z += dir.z * step;
        clamp(p);
        g.yaw = lerpAngle(g.yaw, Math.atan2(dir.x, dir.z), Math.min(1, dt * 7));
        moving = true;
        if (g.walkT > 9) pickNext(); // 막혀서 못 가면 다른 곳으로
      }
    } else {
      g.timer -= dt;
      if (g.target) g.yaw = lerpAngle(g.yaw, Math.atan2(g.target.x - p.x, g.target.z - p.z), Math.min(1, dt * 6));
      if (g.timer <= 0) {
        g.mode = "idle";
        g.timer = g.rng.range(0.9, 1.8);
        setBubble(null);
      }
    }

    if (g.hop > 0) g.hop = Math.max(0, g.hop - dt * 2.2);
    const hopY = g.hop > 0 ? Math.sin((1 - g.hop) * Math.PI) * 0.28 : 0;
    const bob = moving ? Math.abs(Math.sin(t * 8.5)) * 0.07 : Math.sin(t * 1.8) * 0.015;
    if (outer.current) {
      outer.current.position.set(p.x, 0, p.z);
      outer.current.rotation.y = g.yaw;
    }
    if (inner.current) {
      inner.current.position.y = r0 + bob + hopY;
      inner.current.rotation.z = moving ? Math.sin(t * 8.5) * 0.07 : 0;
    }
  });

  return (
    <group ref={outer}>
      <group ref={inner} scale={MOMO_SCALE}>
        <MomoCharacter stage={stage} soulColor={soul} />
      </group>
      {bubble && (
        <Html position={[0, r0 * 3.3 + 0.2, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
          <div
            style={{
              background: "rgba(20,17,40,0.92)",
              border: "1px solid #3a3360",
              color: "#fff",
              borderRadius: 14,
              padding: "8px 12px",
              fontSize: 13,
              lineHeight: 1.45,
              width: "max-content",
              maxWidth: 220,
              textAlign: "center",
              boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
              whiteSpace: "normal",
              wordBreak: "keep-all",
            }}
          >
            {bubble.text}
            <div style={{ fontSize: 11, color: "#b8b0e8", marginTop: 3 }}>{bubble.sub}</div>
          </div>
        </Html>
      )}
    </group>
  );
}
