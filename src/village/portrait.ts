// 주민 1명 카드용 초상: 그 주민 생명체만 따로 그린다 (마을 카메라 각도·집에 가려지는 것과 무관하게 늘 잘 보이게).
// 잠깐 쓰는 WebGL 하나를 만들어 투명 배경으로 찍고 바로 버린다.
import * as THREE from "three";
import { SPECIMEN_GLOW, SPECIMEN_SOLID } from "@/specimen/materials";
import { buildCreature, type CreatureSpec } from "./species";

export function renderPortrait(spec: CreatureSpec, w = 960, h = 800): HTMLCanvasElement | null {
  let gl: THREE.WebGLRenderer | null = null;
  const c = buildCreature(spec);
  try {
    gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    gl.setPixelRatio(1);
    gl.setSize(w, h, false);
    gl.setClearColor(0x000000, 0);
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight("#e6e0ff", "#3a3258", 1.0));
    const key = new THREE.DirectionalLight("#ffffff", 1.5);
    key.position.set(1.2, 2.2, 2.0);
    scene.add(key);
    const rim = new THREE.DirectionalLight("#a394f7", 0.7);
    rim.position.set(-1.5, 1.0, -1.6);
    scene.add(rim);
    scene.add(new THREE.Mesh(c.solid, SPECIMEN_SOLID));
    if (c.glow) scene.add(new THREE.Mesh(c.glow, SPECIMEN_GLOW));

    // 몸 전체가 화면 높이의 약 70% 를 차지하게, 살짝 옆·위에서
    const box = new THREE.Box3().setFromBufferAttribute(c.solid.getAttribute("position") as THREE.BufferAttribute);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(30, w / h, 0.01, 50);
    const half = THREE.MathUtils.degToRad(cam.fov / 2);
    const fitH = size.y / 0.7 / 2 / Math.tan(half);
    const fitW = Math.max(size.x, size.z) / 0.62 / 2 / Math.tan(half) / cam.aspect;
    const dist = Math.max(fitH, fitW) + Math.max(size.x, size.z) / 2;
    const dir = new THREE.Vector3(Math.sin(0.42), 0.36, Math.cos(0.42)).normalize();
    cam.position.copy(center).addScaledVector(dir, dist);
    cam.lookAt(center.x, center.y - size.y * 0.04, center.z);

    gl.render(scene, cam);
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    out.getContext("2d")?.drawImage(gl.domElement, 0, 0);
    return out;
  } catch {
    return null; // WebGL 을 못 쓰면 카드는 마을 장면만으로 그린다
  } finally {
    c.solid.dispose();
    c.glow?.dispose();
    if (gl) {
      gl.dispose();
      gl.forceContextLoss();
    }
  }
}
