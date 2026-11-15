// 일기에 등장한 사람들을 행성 표면에 '주민'으로 세우는 3D 레이어.
//   · 모모와 같은 결(구 머리 + 캡슐 몸 + 점 눈)로 코드 생성 — 에셋 0, 모모 옆에 서도 이질감 없음.
//   · 위치는 이름 해시로 결정적 — 같은 사람은 항상 같은 자리(홈·/glass 공통).
//   · 관계 데이터 → 시각 속성 (계산은 services/relationStats.ts):
//       sentiment 긍정/중립/갈등 → 몸 색(초록/하늘/주황). 갈등이면 모모에게서 등을 돌린 자세.
//       언급 횟수 → 크기 0.8~1.3배. 30일 넘게 언급 없음 → 반투명 '잠든' 주민(💤).
//       마지막 언급 시 감정 → 머리 위를 떠다니는 감정색 구슬. 관계 유형 → 머리 장식 하나.
//   · 탭 → onSelect(name). 홈/디오라마에서는 그 이름으로 일기 검색으로 보낸다.
//   · PEOPLE_VARIANT 를 "statue" 로 바꾸면 같은 코드가 회색 석상(받침대·고정 포즈·구슬 없음)이 된다.
import { useEffect, useMemo, useRef } from "react";
import { Billboard } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { useRelationsStore } from "@/store/relationsStore";
import { useDiaryStore, EMOTION_COLORS, type EmotionLabel } from "@/store/diaryStore";
import { sharedRefs } from "@/glass-momo/sharedRefs";
import { mix } from "@/diorama/MomoCharacter";
import { placementToVec3 } from "./placement";
import { roundRectPath } from "@/lib/canvas";
import { decorateRelations, sizeFactor, MAX_RESIDENTS, type Resident, type RelationKind } from "@/services/relationStats";

export type PeopleVariant = "figure" | "statue";
/** 기본 표현. 석상 버전을 보려면 "statue" — 나머지 코드는 같다. */
export const PEOPLE_VARIANT: PeopleVariant = "figure";

const SENTIMENT_COLOR: Record<string, string> = {
  긍정: "#5fc88a",
  갈등: "#e8744e",
  부정: "#e8744e",
  중립: "#9ec8ff",
};
const colorOf = (s: string | null | undefined) => SENTIMENT_COLOR[s ?? ""] ?? "#b8b0d8";
const STONE = "#9a96a8";
const STONE_HI = "#b4b0c2";
const STONE_DARK = "#5c586c";
const SLEEP_TINT = "#8a8798";
const UP = new THREE.Vector3(0, 1, 0);

// 피규어 치수 (머리 반지름 = 1 단위). 발끝~정수리 FIG_H 가 radius*ratio*배율 이 되도록 통째로 스케일한다.
const HEAD_R = 1;
const HEAD_Y = 3.3;
const BODY_R = 0.8;
const BODY_LEN = 1.0;
const BODY_Y = 1.3;
const FIG_H = 4.4;
const LABEL_Y = 5.7;
const ORB_Y = 5.0;

// 문자열 → 0..1 두 개 (fnv 해시)
function hash2(str: string): [number, number] {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const a = (h >>> 0) / 4294967296;
  h = Math.imul(h ^ 0x9e3779b9, 16777619);
  const b = (h >>> 0) / 4294967296;
  return [a, b];
}

/** 이름 해시 → 위도/경도. 모모가 서 있는 정면(lon=π/2, lat=0)과 북극은 피한다. */
function placementOf(name: string) {
  const [a, b] = hash2(name);
  const lat = Math.asin(a * 2 - 1) * 0.55; // ±~0.86rad → 극 회피
  let lon = b * Math.PI * 2;
  const dMomo = Math.acos(Math.cos(lat) * Math.cos(lon - Math.PI / 2));
  if (dMomo < 0.6) lon += 1.4;
  return { lat, lon, seed: a };
}

const texCache = new Map<string, THREE.Texture>();
/** 이름 라벨 텍스처 (사람당 1회). 잠든 주민은 💤 와 함께 흐리게. */
function labelTexture(name: string, sleeping: boolean): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const key = `${name}|${sleeping ? 1 : 0}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const W = 256;
  const H = 64;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  if (!ctx) return null;
  const font = "Pretendard, 'Segoe UI', sans-serif";
  const short = name.length > 5 ? name.slice(0, 5) + "…" : name;
  const label = sleeping ? `${short} 💤` : short;
  ctx.font = `700 36px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const tw = Math.min(W - 8, ctx.measureText(label).width + 40);
  ctx.fillStyle = sleeping ? "rgba(12,10,22,0.55)" : "rgba(12,10,22,0.82)";
  roundRectPath(ctx, W / 2 - tw / 2, 6, tw, H - 12, (H - 12) / 2); // ctx.roundRect 는 Safari 16 미만에 없음
  ctx.fill();
  ctx.fillStyle = sleeping ? "rgba(255,255,255,0.75)" : "#ffffff";
  ctx.fillText(label, W / 2, H / 2 + 1);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
}

/** 관계 유형별 머리 장식 하나 — 가족 리본 · 친구 캡 · 동료 안경 · 연인 하트 브로치 */
function Accessory({ kind, statue, alpha }: { kind: RelationKind; statue: boolean; alpha: number }) {
  const common = { roughness: statue ? 0.9 : 0.45, flatShading: statue, transparent: alpha < 1, opacity: alpha };
  const col = (c: string) => (statue ? STONE_HI : c);
  switch (kind) {
    case "family":
      return (
        <group position={[0.55, HEAD_Y + 0.8, 0.15]} rotation={[0, 0, -0.4]}>
          <mesh position={[-0.24, 0, 0]} scale={[1, 0.8, 0.6]}>
            <sphereGeometry args={[0.22, 10, 10]} />
            <meshStandardMaterial color={col("#ff8db8")} {...common} />
          </mesh>
          <mesh position={[0.24, 0, 0]} scale={[1, 0.8, 0.6]}>
            <sphereGeometry args={[0.22, 10, 10]} />
            <meshStandardMaterial color={col("#ff8db8")} {...common} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.11, 8, 8]} />
            <meshStandardMaterial color={col("#e86aa0")} {...common} />
          </mesh>
        </group>
      );
    case "friend":
      return (
        <group position={[0, HEAD_Y + 0.85, 0]}>
          <mesh>
            <cylinderGeometry args={[0.72, 0.8, 0.34, 16]} />
            <meshStandardMaterial color={col("#6f9ae8")} {...common} />
          </mesh>
          <mesh position={[0, -0.12, 0.74]}>
            <boxGeometry args={[0.9, 0.08, 0.5]} />
            <meshStandardMaterial color={col("#5a86d6")} {...common} />
          </mesh>
        </group>
      );
    case "work":
      return (
        <group position={[0, HEAD_Y + 0.16, 1.0]}>
          {[-0.36, 0.36].map((x) => (
            <mesh key={x} position={[x, 0, 0]}>
              <torusGeometry args={[0.24, 0.045, 8, 20]} />
              <meshStandardMaterial color={col("#2a2740")} {...common} />
            </mesh>
          ))}
          <mesh>
            <boxGeometry args={[0.26, 0.05, 0.05]} />
            <meshStandardMaterial color={col("#2a2740")} {...common} />
          </mesh>
        </group>
      );
    case "lover":
      return (
        <mesh position={[0, BODY_Y + 0.45, BODY_R + 0.04]} rotation={[0, 0, Math.PI / 4]}>
          <octahedronGeometry args={[0.24, 0]} />
          <meshStandardMaterial
            color={col("#e87fb8")}
            emissive={statue ? "#000000" : "#e87fb8"}
            emissiveIntensity={0.5}
            {...common}
          />
        </mesh>
      );
    default:
      return null;
  }
}

function Person({
  person,
  radius,
  ratio,
  variant,
  momoLocal,
  onSelect,
}: {
  person: Resident;
  radius: number;
  ratio: number;
  variant: PeopleVariant;
  momoLocal?: readonly [number, number, number];
  onSelect?: (name: string) => void;
}) {
  const grp = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const orb = useRef<THREE.Group>(null);
  const statue = variant === "statue";
  const sleeping = person.sleeping;
  const alpha = sleeping ? 0.45 : 1;

  const p = useMemo(() => placementOf(person.name), [person.name]);
  const base = useMemo(() => placementToVec3(p, radius), [p, radius]);
  const normal = useMemo(() => base.clone().normalize(), [base]);
  const qBase = useMemo(() => new THREE.Quaternion().setFromUnitVectors(UP, normal), [normal]);
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), q: new THREE.Quaternion(), inv: new THREE.Quaternion() }), []);

  // 전체 높이 = radius*ratio*언급배율 → 단위(FIG_H) 대비 스케일
  const s = (radius * ratio * sizeFactor(person.count)) / FIG_H;

  const sentimentColor = colorOf(person.sentiment);
  const bodyColor = statue ? STONE : sleeping ? mix(sentimentColor, SLEEP_TINT, 0.6) : sentimentColor;
  const headColor = statue ? STONE_HI : mix("#f6f3ff", bodyColor, 0.18);
  const positive = !statue && !sleeping && /긍정/.test(person.sentiment ?? "");
  const emo = person.lastEmotion as EmotionLabel | null;
  const orbColor = emo && EMOTION_COLORS[emo] ? EMOTION_COLORS[emo] : null;
  const tex = useMemo(() => labelTexture(person.name, sleeping), [person.name, sleeping]);

  useFrame((state) => {
    const g = grp.current;
    if (!g) return;
    const t = state.clock.elapsedTime + p.seed * 10;

    // 어디를 볼지: 모모 방향(접평면 투영). 갈등이면 등을 돌린다. 석상은 고정 방향.
    let yaw = p.seed * Math.PI * 2;
    if (!statue) {
      if (momoLocal) tmp.v.set(momoLocal[0], momoLocal[1], momoLocal[2]);
      else if (g.parent) g.parent.worldToLocal(tmp.v.copy(sharedRefs.momoWorldPos));
      else tmp.v.set(0, 0, 0);
      tmp.v.sub(base).addScaledVector(normal, -tmp.v.dot(normal));
      tmp.inv.copy(qBase).invert();
      tmp.v.applyQuaternion(tmp.inv);
      if (tmp.v.lengthSq() > 1e-6) yaw = Math.atan2(tmp.v.x, tmp.v.z);
      if (person.conflict) yaw += Math.PI;
    }
    tmp.q.setFromAxisAngle(UP, yaw);
    g.quaternion.copy(qBase).multiply(tmp.q);

    // 호흡 (모모와 같은 squash/stretch). 석상·잠든 주민은 정지.
    if (body.current) {
      const sq = statue || sleeping ? 0 : Math.sin(t * 1.6) * 0.03;
      body.current.scale.set(1 + sq, 1 - sq * 0.8, 1 + sq);
    }
    // 감정 구슬 — 떠다니는 요소는 여기뿐
    if (orb.current) {
      orb.current.position.y = ORB_Y + Math.sin(t * 2.2) * 0.25;
      orb.current.rotation.y = t;
    }
  });

  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect?.(person.name);
  };
  const matProps = { roughness: statue ? 0.9 : 0.42, metalness: 0.04, flatShading: statue, transparent: alpha < 1, opacity: alpha };

  return (
    <group
      ref={grp}
      position={base.toArray()}
      scale={s}
      onClick={click}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "")}
    >
      {/* 탭 영역 (작은 화면에서도 잡히도록 피규어 전체를 감싸는 투명 구) */}
      <mesh position={[0, FIG_H / 2, 0]}>
        <sphereGeometry args={[FIG_H * 0.6, 8, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {statue && (
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[1.25, 1.4, 0.3, 18]} />
          <meshStandardMaterial color={STONE_DARK} roughness={0.95} flatShading transparent={alpha < 1} opacity={alpha} />
        </mesh>
      )}

      {/* 몸 (캡슐) */}
      <mesh ref={body} position={[0, BODY_Y, 0]} castShadow>
        <capsuleGeometry args={[BODY_R, BODY_LEN, 6, 16]} />
        <meshStandardMaterial
          color={bodyColor}
          emissive={bodyColor}
          emissiveIntensity={statue || sleeping ? 0 : 0.12}
          {...matProps}
        />
      </mesh>

      {/* 머리 (구) */}
      <mesh position={[0, HEAD_Y, 0]} castShadow>
        <sphereGeometry args={[HEAD_R, 28, 28]} />
        <meshStandardMaterial color={headColor} {...matProps} />
      </mesh>

      {/* 눈 — 모모와 같은 점 눈 + 하이라이트 */}
      {[-0.35, 0.35].map((x) => (
        <mesh key={x} position={[x, HEAD_Y + 0.18, 0.86]}>
          <sphereGeometry args={[0.13, 10, 10]} />
          <meshBasicMaterial color={statue ? STONE_DARK : "#1a1730"} transparent={alpha < 1} opacity={alpha} />
        </mesh>
      ))}
      {!statue &&
        [-0.32, 0.38].map((x) => (
          <mesh key={x} position={[x, HEAD_Y + 0.22, 0.93]}>
            <sphereGeometry args={[0.04, 6, 6]} />
            <meshBasicMaterial color={"#ffffff"} transparent={alpha < 1} opacity={alpha} />
          </mesh>
        ))}

      {/* 뺨 홍조 — 긍정 관계만 */}
      {positive &&
        [-0.6, 0.6].map((x) => (
          <mesh key={x} position={[x, HEAD_Y, 0.7]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshBasicMaterial color={"#ff8db8"} transparent opacity={0.5} />
          </mesh>
        ))}

      <Accessory kind={person.kind} statue={statue} alpha={alpha} />

      {/* 마지막 언급 시 감정 — 머리 위를 떠다니는 구슬 */}
      {orbColor && !statue && !sleeping && (
        <group ref={orb} position={[1.15, ORB_Y, 0]}>
          <mesh>
            <sphereGeometry args={[0.3, 14, 14]} />
            <meshStandardMaterial color={orbColor} emissive={orbColor} emissiveIntensity={1.1} roughness={0.35} toneMapped={false} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.55, 12, 12]} />
            <meshBasicMaterial color={orbColor} transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
        </group>
      )}

      {/* 이름 라벨 */}
      {tex && (
        <Billboard position={[0, LABEL_Y, 0]}>
          <mesh>
            <planeGeometry args={[4.4, 1.1]} />
            <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
          </mesh>
        </Billboard>
      )}
    </group>
  );
}

interface Props {
  radius: number;
  /** 피규어 높이 (반지름 대비, 언급 배율 적용 전) */
  ratio?: number;
  onSelect?: (name: string) => void;
  /**
   * 이 레이어와 같은 그룹 안에 있는 모모의 로컬 위치. 주민이 그쪽을 바라본다.
   * 생략하면 sharedRefs.momoWorldPos(디오라마처럼 모모가 회전 그룹 밖에 있을 때)를 쓴다.
   */
  momoLocal?: readonly [number, number, number];
  variant?: PeopleVariant;
}

export function PlanetPeople({ radius, ratio = 0.3, onSelect, momoLocal, variant = PEOPLE_VARIANT }: Props) {
  const people = useRelationsStore((s) => s.people);
  const loaded = useRelationsStore((s) => s.loaded);
  const load = useRelationsStore((s) => s.load);
  const entries = useDiaryStore((s) => s.entries);
  useEffect(() => {
    if (!loaded) void load();
  }, [loaded, load]);
  // 시각 속성은 일기 본문에서 계산(DB 컬럼은 폴백). 언급 많은 순 상위 MAX_RESIDENTS 명.
  const residents = useMemo(() => decorateRelations(people, entries).slice(0, MAX_RESIDENTS), [people, entries]);
  return (
    <group>
      {residents.map((r) => (
        <Person key={r.id} person={r} radius={radius} ratio={ratio} variant={variant} momoLocal={momoLocal} onSelect={onSelect} />
      ))}
    </group>
  );
}
