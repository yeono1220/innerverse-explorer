// 행성 표면 위 표본 레이어 — 일기 한 편당 표본 하나.
// 위치는 기존 구조물과 같은 규칙(일기 id 해시 → 위도·경도)이라 홈과 /glass 에서 같은 자리에 선다.
// 작은 행성이라 땅 소품은 1개만(compact), 지형 굴곡에 맞춰 살짝 묻어 세운다.
// 표본을 한꺼번에 지으면 첫 화면이 멈추므로 프레임마다 몇 개씩 나눠서 세운다.
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { useDiaryStore } from "@/store/diaryStore";
import { placeStructures, planetSurfaceScale } from "@/diorama/utils";
import { recipeFromEntry } from "./recipe";
import { Specimen } from "./Specimen";
import { SpecimenGpuJanitor } from "./SpecimenGpuJanitor";

const UP = new THREE.Vector3(0, 1, 0);
/** 프레임당 새로 지을 표본 수 (표본 하나 짓는 데 데스크톱 약 5ms) */
const PER_FRAME = 4;

interface Props {
  radius: number;
  /** 단위 표본(높이 약 1) → 행성 위 크기 */
  scale: number;
  /** 최근 일기 몇 편까지 세울지 */
  max?: number;
  /** 북극(홈에서 모모가 서 있는 자리) 근처는 비운다 */
  avoidNorthPole?: boolean;
}

export function PlanetSpecimens({ radius, scale, max = 80, avoidNorthPole = false }: Props) {
  const entries = useDiaryStore((s) => s.entries);
  const items = useMemo(() => {
    const recent = entries.slice(0, max);
    const byId = new Map(recent.map((e) => [e.id, e]));
    return placeStructures(recent)
      .filter((p) => !avoidNorthPole || p.lat < 1.05)
      .map((p) => {
        const e = byId.get(p.id)!;
        const n = new THREE.Vector3(Math.cos(p.lat) * Math.cos(p.lon), Math.sin(p.lat), Math.cos(p.lat) * Math.sin(p.lon));
        const q = new THREE.Quaternion().setFromUnitVectors(UP, n).multiply(new THREE.Quaternion().setFromAxisAngle(UP, p.seed * Math.PI * 2));
        const r = radius * planetSurfaceScale(n, radius) - radius * 0.008; // 굴곡 위에 살짝 묻어서
        return {
          id: p.id,
          recipe: recipeFromEntry(e, { base: false, compact: true }),
          position: n.multiplyScalar(r).toArray() as [number, number, number],
          quaternion: [q.x, q.y, q.z, q.w] as [number, number, number, number],
        };
      });
  }, [entries, max, avoidNorthPole, radius]);

  // 나눠서 세우기
  const [shown, setShown] = useState(PER_FRAME);
  useEffect(() => {
    if (shown >= items.length) return;
    const id = requestAnimationFrame(() => setShown((s) => Math.min(items.length, s + PER_FRAME)));
    return () => cancelAnimationFrame(id);
  }, [shown, items.length]);

  return (
    <group>
      {items.slice(0, shown).map((it) => (
        <Specimen key={it.id} recipe={it.recipe} position={it.position} quaternion={it.quaternion} scale={scale} />
      ))}
      <SpecimenGpuJanitor />
    </group>
  );
}
