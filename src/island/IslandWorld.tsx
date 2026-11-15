// 떠 있는 섬 장면 (Canvas 안에서 쓴다): 지형 + 일기별 표본 + 돌아다니는 모모 + 따라가기 카메라.
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { GrowthStage } from "@/diorama/growth";
import { hashString } from "@/specimen/assembler";
import { SPECIMEN_GLOW, SPECIMEN_SOLID } from "@/specimen/materials";
import { recipeFromEntry } from "@/specimen/recipe";
import { Specimen } from "@/specimen/Specimen";
import type { DiaryLike, Emo7, SpecimenRecipe } from "@/specimen/types";
import { islandLayout, islandRadius } from "./layout";
import { buildIsland } from "./terrain";
import { MomoWanderer, type MomoCommand, type Spot } from "./MomoWanderer";

export interface IslandDiary extends DiaryLike {
  id: string;
  date: string;
  /** 말풍선·이름표에 쓰는 짧은 제목 */
  title: string;
  /** 이 화면에서 방금 심은 미리보기 일기 */
  planted?: boolean;
}

/** 모모가 표본에 도착해서 하는 말 (대표 감정별, 판단·훈계 없이) */
const LINE_OF: Record<Emo7, string> = {
  joy: "꽃이 활짝 폈다! 그날 정말 좋았구나",
  calm: "돌탑이 한 칸 더 쌓였어. 잔잔한 날이었네",
  love: "하트꽃 향기 좋다. 누가 생각났던 날이지?",
  sad: "비 오던 날이구나. 옆에 잠깐 앉아 있을게",
  anger: "뜨거웠던 날이야. 그만큼 소중한 게 있었던 거지",
  tension: "째깍째깍… 그날 많이 긴장했지? 잘 버텼어",
  empty: "새장 문은 열려 있어. 뭐든 들어올 수 있어",
};

const SPECIMEN_SCALE = 0.8;

interface Item {
  diary: IslandDiary;
  recipe: SpecimenRecipe;
  x: number;
  z: number;
  yaw: number;
}

/** 처음 나타나는 표본은 땅에서 자라 오른다 */
function GrowIn({ animate, children }: { animate: boolean; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const t = useRef(animate ? 0 : 1);
  useFrame((_, dt) => {
    if (!ref.current || t.current >= 1) return;
    t.current = Math.min(1, t.current + dt / 0.9);
    const k = t.current;
    const s = 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.12; // 살짝 튀어 오르며
    ref.current.scale.setScalar(Math.max(0.001, s));
  });
  return (
    <group ref={ref} scale={animate ? 0.001 : 1}>
      {children}
    </group>
  );
}

/** 따라가기: 카메라 중심을 모모 쪽으로 부드럽게 옮긴다 (끄면 섬 가운데로 돌아옴) */
function FollowCam({ enabled, target, home }: { enabled: boolean; target: React.MutableRefObject<THREE.Vector3>; home: number }) {
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3 } | null;
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const zoom = useRef(0);
  useEffect(() => {
    zoom.current = 1.2;
  }, [enabled]);
  const goal = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    if (!controls) return;
    if (enabled) goal.set(target.current.x, 0.35, target.current.z);
    else goal.set(0, 0.25, 0);
    const k = Math.min(1, dt * (enabled ? 3 : 1.6));
    const dx = (goal.x - controls.target.x) * k;
    const dy = (goal.y - controls.target.y) * k;
    const dz = (goal.z - controls.target.z) * k;
    controls.target.x += dx;
    controls.target.y += dy;
    controls.target.z += dz;
    camera.position.x += dx;
    camera.position.y += dy;
    camera.position.z += dz;
    // 켜고 끈 직후 잠깐만 거리를 맞춘다 (사용자가 직접 확대·축소한 건 그 뒤로 존중)
    if (zoom.current > 0) {
      zoom.current -= dt;
      // 세로 화면은 가로 시야가 좁아서 조금 더 뒤에서 본다
      const want = (enabled ? 4.2 : home) * (aspect < 0.8 ? 1.35 : 1);
      const off = camera.position.clone().sub(controls.target);
      const len = off.length();
      off.setLength(len + (want - len) * Math.min(1, dt * 2.5));
      camera.position.copy(controls.target).add(off);
    }
    // controls.update() 는 drei OrbitControls 가 매 프레임 부른다 (여기서 또 부르면 자동 회전이 두 배가 됨)
  });
  return null;
}

interface Props {
  /** 오래된 일기부터 (새 일기는 가장자리에 붙는다) */
  diaries: IslandDiary[];
  stage: GrowthStage;
  soul: string;
  follow: boolean;
  command: MomoCommand | null;
  onPick?: (d: IslandDiary) => void;
}

export function IslandWorld({ diaries, stage, soul, follow, command, onPick }: Props) {
  const R = islandRadius(diaries.length);
  const items: Item[] = useMemo(() => {
    const plots = islandLayout(diaries.length);
    return diaries.map((d, i) => ({
      diary: d,
      recipe: recipeFromEntry(d, { base: false }),
      x: plots[i].x,
      z: plots[i].z,
      yaw: ((hashString(d.id) % 628) / 100) as number,
    }));
  }, [diaries]);

  const terrain = useMemo(
    () => buildIsland(R, 7, items.map((it) => ({ x: it.x, z: it.z, ground: it.recipe.palette.ground, fresh: !!it.diary.planted }))),
    [R, items],
  );
  useEffect(
    () => () => {
      terrain.solid.dispose();
      terrain.glow?.dispose();
    },
    [terrain],
  );

  const spots: Spot[] = useMemo(
    () => items.map((it) => ({ id: it.diary.id, x: it.x, z: it.z, r: 0.45, title: it.diary.title, line: LINE_OF[it.recipe.archetype] })),
    [items],
  );

  // 첫 화면에 있던 표본은 그대로, 이후에 생긴 표본만 자라 오르는 연출
  const firstIds = useRef<Set<string> | null>(null);
  if (!firstIds.current) firstIds.current = new Set(diaries.map((d) => d.id));

  // 밖에서 온 명령 + 섬 안에서 누른 곳
  const [cmd, setCmd] = useState<MomoCommand | null>(null);
  const nonce = useRef(1000);
  useEffect(() => {
    if (command) setCmd(command);
  }, [command]);

  const momoPos = useRef(new THREE.Vector3(0, 0, 0.8));
  const island = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (island.current) island.current.position.y = Math.sin(s.clock.elapsedTime * 0.6) * 0.05;
  });

  const onGround = (e: ThreeEvent<MouseEvent>) => {
    if (e.point.y < -0.08) return; // 섬 옆면·밑동은 무시
    e.stopPropagation();
    const local = island.current ? island.current.worldToLocal(e.point.clone()) : e.point;
    nonce.current += 1;
    setCmd({ kind: "goto", x: local.x, z: local.z, nonce: nonce.current });
  };

  return (
    <>
      <group ref={island}>
        <mesh geometry={terrain.solid} material={SPECIMEN_SOLID} receiveShadow castShadow onClick={onGround} />
        {terrain.glow && <mesh geometry={terrain.glow} material={SPECIMEN_GLOW} />}
        {items.map((it) => (
          <group
            key={it.diary.id}
            position={[it.x, 0.024, it.z]}
            rotation={[0, it.yaw, 0]}
            onClick={(e) => {
              e.stopPropagation();
              nonce.current += 1;
              setCmd({ kind: "visit", id: it.diary.id, nonce: nonce.current });
              onPick?.(it.diary);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              document.body.style.cursor = "";
            }}
          >
            <GrowIn animate={!firstIds.current!.has(it.diary.id)}>
              <Specimen recipe={it.recipe} scale={SPECIMEN_SCALE} castShadow />
            </GrowIn>
          </group>
        ))}
        <MomoWanderer spots={spots} radius={R} stage={stage} soul={soul} command={cmd} momoPos={momoPos} />
      </group>
      <FollowCam enabled={follow} target={momoPos} home={R * 1.9 + 1.6} />
    </>
  );
}
