// 모든 표본이 공유하는 재질 (정점 색 + flatShading = 앱의 로우폴리 결)
import * as THREE from "three";

export const SPECIMEN_SOLID = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.74, metalness: 0.04 });
/** 꽃·빗방울·불씨 같은 발광 부품 — 조명 없이 밝게 */
export const SPECIMEN_GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

/** 캔버스가 사라질 때: 공유 재질의 셰이더를 놓아 사라진 렌더러가 재질에 붙잡히지 않게 한다 (살아 있는 렌더러는 다시 컴파일) */
export function releaseSpecimenMaterials(): void {
  SPECIMEN_SOLID.dispose();
  SPECIMEN_GLOW.dispose();
}
