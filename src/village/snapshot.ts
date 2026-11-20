// 3D 캔버스 한 장 찍기 (공유 카드용).
import type * as THREE from "three";

export interface ThreeRefs {
  gl: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
}

/** 공유 카드용 한 장: 위로 올린 투영을 잠깐 풀고 가운데 맞춘 장면을 찍는다 */
export function snapshot(t: ThreeRefs | null): HTMLCanvasElement | null {
  if (!t) return null;
  const cam = t.camera as THREE.PerspectiveCamera;
  const view = cam.view && cam.view.enabled ? { ...cam.view } : null;
  const el = t.gl.domElement;
  if (view) {
    cam.clearViewOffset();
    cam.aspect = el.width / Math.max(1, el.height);
    cam.updateProjectionMatrix();
  }
  t.gl.render(t.scene, cam);
  const c = document.createElement("canvas");
  c.width = el.width;
  c.height = el.height;
  c.getContext("2d")?.drawImage(el, 0, 0);
  if (view) cam.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height);
  return c;
}
