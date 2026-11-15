// /lab — 일기 → 3D 표본 실험실.
// 서버 없이 브라우저 안에서: 일기를 쓰면 규칙 기반으로 감정을 읽고 → 설계도를 만들고 → 3D 모형을 조립한다.
// 예시 진열장, "다른 버전", PNG·GLB 저장으로 표본을 얼마든지 뽑아낼 수 있다.
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Canvas, useThree } from "@react-three/fiber";
import { Billboard, ContactShadows, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { analyzeLocal } from "@/lib/diaryAnalyze";
import { CRISIS_RE } from "@/lib/crisis";
import { roundRectPath } from "@/lib/canvas";
import { EMOTION_COLORS, useDiaryStore } from "@/store/diaryStore";
import { LABEL_OF, type Emo7 } from "@/glass-momo/constants";
import { Specimen } from "./Specimen";
import { SpecimenGpuJanitor } from "./SpecimenGpuJanitor";
import { extractFeatures } from "./features";
import { recipeFromEntry, recipeFromFeatures } from "./recipe";
import { MOTIF_BY_ID } from "./motifs";
import { ACCENT_NAME, ARCHETYPE_NAME } from "./archetypes";
import { SAMPLE_DIARIES, randomDiary } from "./samples";
import type { DiaryFeatures, DiaryLike, SpecimenParams, SpecimenRecipe } from "./types";

const C = {
  bg: "#0f0c1f",
  panel: "#1a1630",
  line: "#2c2650",
  text: "#f4f1ff",
  sub: "#a9a3cc",
  purple: "#8b7ff0",
  gold: "#ffd98a",
};

interface ShelfItem {
  id: string;
  title: string;
  diary: DiaryLike & { body: string };
  recipe: SpecimenRecipe;
}

// ───────── 저장 도우미 ─────────
function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function savePng(gl: THREE.WebGLRenderer | null, name: string) {
  gl?.domElement.toBlob((b) => b && download(name, b), "image/png");
}

async function saveGlb(obj: THREE.Object3D | null, name: string) {
  if (!obj) return;
  const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
  // glTF 에는 flatShading 이 없어서 그대로 내보내면 둥글게 보인다 → 면 법선으로 다시 계산한 사본을 내보낸다
  const copy = obj.clone(true);
  copy.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry = m.geometry.clone();
      m.geometry.computeVertexNormals(); // 정점을 공유하지 않는 지오메트리라 삼각형마다 면 법선이 된다
    }
  });
  new GLTFExporter().parse(
    copy,
    (res) => download(name, new Blob([res as ArrayBuffer], { type: "model/gltf-binary" })),
    (err) => console.error("[lab] GLB 저장 실패", err),
    { binary: true },
  );
}

function useWidth() {
  const [w, setW] = useState(() => (typeof window === "undefined" ? 1024 : window.innerWidth));
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return w;
}

/** 캔버스 안에서 renderer 를 밖으로 넘긴다 (PNG 저장용) */
function GrabGl({ onGl }: { onGl: (gl: THREE.WebGLRenderer) => void }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    onGl(gl);
  }, [gl, onGl]);
  return null;
}

// ───────── 큰 미리보기 ─────────
function Viewer({ recipe, groupRef, onGl }: { recipe: SpecimenRecipe; groupRef: React.RefObject<THREE.Group>; onGl: (gl: THREE.WebGLRenderer) => void }) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [1.55, 1.15, 2.35], fov: 36 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      style={{ width: "100%", height: "100%", borderRadius: 18 }}
    >
      <color attach="background" args={["#15122b"]} />
      <ambientLight intensity={0.6} color="#c9c2f0" />
      <directionalLight position={[2.4, 4, 3]} intensity={1.35} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-3, 1.5, -2]} intensity={0.55} color="#a394f7" />
      <Specimen ref={groupRef} recipe={recipe} castShadow />
      <ContactShadows position={[0, -0.145, 0]} opacity={0.55} scale={3.2} blur={2.4} far={1.2} />
      <OrbitControls target={[0, 0.36, 0]} autoRotate autoRotateSpeed={1.1} enablePan={false} minDistance={1.3} maxDistance={4.5} maxPolarAngle={Math.PI * 0.56} />
      <GrabGl onGl={onGl} />
      <SpecimenGpuJanitor />
    </Canvas>
  );
}

// ───────── 진열장 ─────────
const texCache = new Map<string, THREE.CanvasTexture>();
function labelTexture(text: string, selected: boolean): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `${text}|${selected}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 112;
  const ctx = cv.getContext("2d");
  if (!ctx) return null;
  ctx.font = "700 46px Pretendard, 'Malgun Gothic', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const w = Math.min(500, ctx.measureText(text).width + 56);
  ctx.fillStyle = selected ? "rgba(139,127,240,0.95)" : "rgba(26,22,48,0.9)";
  roundRectPath(ctx, 256 - w / 2, 10, w, 92, 46);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(text, 256, 58);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, tex);
  return tex;
}

/** 진열장이 사라질 때 이름표 텍스처를 놓는다 */
function LabelJanitor() {
  useEffect(
    () => () => {
      texCache.forEach((t) => t.dispose());
      texCache.clear();
    },
    [],
  );
  return null;
}

const SPACE_X = 1.35;
const SPACE_Z = 3.15;
/** 진열장 카메라가 내려다보는 각도 (수평에서 약 33°) */
const SHELF_TILT = 0.58;

/**
 * 진열장 전체(받침·표본 키·이름표)가 화면에 들어오는 틀을 계산한다.
 * 정사영 카메라의 화면 세로축 = y·cos(t) − z·sin(t) 이므로 격자의 앞뒤 끝·위아래 끝을 그 축에 투영해 잰다.
 */
function shelfFrame(cols: number, rows: number) {
  const c = Math.cos(SHELF_TILT);
  const s = Math.sin(SHELF_TILT);
  const zBack = -((rows - 1) / 2) * SPACE_Z - 0.62;
  const zFront = ((rows - 1) / 2) * SPACE_Z + 0.85;
  const top = 1.35 * c - zBack * s;
  const bottom = -0.5 * c - zFront * s;
  return { width: cols * SPACE_X + 0.5, height: top - bottom, centerUp: (top + bottom) / 2, c, s };
}

function FitOrtho({ cols, rows }: { cols: number; rows: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.OrthographicCamera;
    const f = shelfFrame(cols, rows);
    const target = new THREE.Vector3(0, f.centerUp / f.c, 0);
    cam.position.set(0, target.y + 20 * f.s, 20 * f.c);
    cam.lookAt(target);
    cam.zoom = Math.min(size.width / f.width, size.height / f.height) * 0.97;
    cam.updateProjectionMatrix();
  }, [camera, size, cols, rows]);
  return null;
}

function ShelfCell({ item, position, selected, onPick }: { item: ShelfItem; position: [number, number, number]; selected: boolean; onPick: (it: ShelfItem) => void }) {
  const [hover, setHover] = useState(false);
  const tex = useMemo(() => labelTexture(item.title, selected), [item.title, selected]);
  return (
    <group position={position}>
      <group
        scale={hover || selected ? 1.08 : 1}
        onClick={(e) => {
          e.stopPropagation();
          onPick(item);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = "";
        }}
      >
        <Specimen recipe={item.recipe} />
      </group>
      {tex && (
        <Billboard position={[0, -0.36, 0.66]}>
          <mesh>
            <planeGeometry args={[1.25, 0.27]} />
            <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
          </mesh>
        </Billboard>
      )}
    </group>
  );
}

function Shelf({ items, cols, selectedId, onPick, onGl }: { items: ShelfItem[]; cols: number; selectedId: string | null; onPick: (it: ShelfItem) => void; onGl: (gl: THREE.WebGLRenderer) => void }) {
  const rows = Math.max(1, Math.ceil(items.length / cols));
  return (
    <Canvas orthographic dpr={[1, 2]} camera={{ position: [0, 6, 10], zoom: 60, near: 0.1, far: 100 }} gl={{ antialias: true, preserveDrawingBuffer: true }} style={{ width: "100%", height: "100%", borderRadius: 18 }}>
      <color attach="background" args={["#120f26"]} />
      <ambientLight intensity={0.7} color="#c9c2f0" />
      <directionalLight position={[3, 6, 5]} intensity={1.2} />
      <directionalLight position={[-4, 2, -3]} intensity={0.45} color="#a394f7" />
      <FitOrtho cols={cols} rows={rows} />
      {items.map((it, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const x = (c - (cols - 1) / 2) * SPACE_X;
        const z = (r - (rows - 1) / 2) * SPACE_Z;
        return <ShelfCell key={it.id} item={it} position={[x, 0, z]} selected={it.id === selectedId} onPick={onPick} />;
      })}
      <GrabGl onGl={onGl} />
      <SpecimenGpuJanitor />
      <LabelJanitor />
    </Canvas>
  );
}

// ───────── 설명 패널 ─────────
const PARAM_LABEL: Array<[keyof SpecimenParams, string]> = [
  ["height", "키"],
  ["spread", "퍼짐"],
  ["count", "가지·개수"],
  ["droop", "처짐"],
  ["jitter", "날카로움"],
  ["bloom", "꽃·장식"],
  ["glow", "빛"],
];

function Bar({ value, color }: { value: number; color: string }) {
  return (
    <div style={{ flex: 1, height: 8, borderRadius: 4, background: "#2a2448", overflow: "hidden" }}>
      <div style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`, height: "100%", background: color, borderRadius: 4 }} />
    </div>
  );
}

function Explain({ features, recipe }: { features: DiaryFeatures; recipe: SpecimenRecipe }) {
  const emos = (Object.entries(features.mix) as Array<[Emo7, number]>).filter(([, v]) => v > 0.01).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const pct = (k: Emo7) => Math.round(features.mix[k] * 100);
  const triggers = new Map(features.motifs.map((h) => [h.id, h.trigger]));
  const h = { fontSize: 12, fontWeight: 800, color: C.purple, letterSpacing: 1, margin: "0 0 8px" } as const;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <div style={h}>① 감정 읽기</div>
        {emos.map(([k, v]) => (
          <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, fontSize: 13 }}>
            <span style={{ width: 34, color: C.text }}>{LABEL_OF[k]}</span>
            <Bar value={v} color={EMOTION_COLORS[LABEL_OF[k]]} />
            <span style={{ width: 36, textAlign: "right", color: C.sub }}>{Math.round(v * 100)}%</span>
          </div>
        ))}
      </div>
      <div>
        <div style={h}>② 모양 정하기</div>
        <div style={{ fontSize: 14, color: C.text, lineHeight: 1.7 }}>
          <b style={{ color: EMOTION_COLORS[LABEL_OF[recipe.archetype]] }}>{ARCHETYPE_NAME[recipe.archetype]}</b>
          <span style={{ color: C.sub }}> ← 대표 감정 {LABEL_OF[recipe.archetype]} {pct(recipe.archetype)}%</span>
          {recipe.accent && (
            <>
              <br />+ <b style={{ color: EMOTION_COLORS[LABEL_OF[recipe.accent]] }}>{ACCENT_NAME[recipe.accent]}</b>
              <span style={{ color: C.sub }}> ← 두 번째 감정 {LABEL_OF[recipe.accent]} {pct(recipe.accent)}%</span>
            </>
          )}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 14px", marginTop: 10 }}>
          {PARAM_LABEL.map(([k, label]) => (
            <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.sub }}>
              <span style={{ width: 52 }}>{label}</span>
              <Bar value={recipe.params[k]} color={C.purple} />
            </div>
          ))}
        </div>
      </div>
      <div>
        <div style={h}>③ 문장 속 물건</div>
        {recipe.motifs.length ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {recipe.motifs.map((id) => (
              <span key={id} style={{ fontSize: 13, color: C.text, background: "#251f45", border: `1px solid ${C.line}`, borderRadius: 999, padding: "4px 10px" }}>
                {MOTIF_BY_ID[id].icon} {MOTIF_BY_ID[id].name}
                <span style={{ color: C.sub }}> ← {id === "voice" ? "음성 기록" : `‘${triggers.get(id) ?? ""}’`}</span>
              </span>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 13, color: C.sub }}>찾은 물건이 없어요. “비가 와서 우산”, “카페에서 커피”, “고양이”처럼 써 보세요.</div>
        )}
      </div>
      <details style={{ fontSize: 12, color: C.sub }}>
        <summary style={{ cursor: "pointer" }}>설계도 JSON 보기 (이 형식만 맞으면 AI·디자이너가 만든 설계도도 그대로 그려짐)</summary>
        <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-all", background: "#120f26", borderRadius: 10, padding: 10, marginTop: 8, maxHeight: 220, overflow: "auto" }}>
          {JSON.stringify(recipe, null, 1)}
        </pre>
      </details>
    </div>
  );
}

// ───────── 페이지 ─────────
export default function SpecimenLab() {
  const width = useWidth();
  const wide = width >= 900;
  const entries = useDiaryStore((s) => s.entries);
  const [useMine, setUseMine] = useState(false);

  const [text, setText] = useState(SAMPLE_DIARIES[0].body);
  const [picked, setPicked] = useState<ShelfItem["diary"] | null>(SAMPLE_DIARIES[0]);
  const [variant, setVariant] = useState(0);
  const deferred = useDeferredValue(text);

  const viewerGroup = useRef<THREE.Group>(null);
  const viewerGl = useRef<THREE.WebGLRenderer | null>(null);
  const shelfGl = useRef<THREE.WebGLRenderer | null>(null);
  const onViewerGl = useCallback((gl: THREE.WebGLRenderer) => {
    viewerGl.current = gl;
  }, []);
  const onShelfGl = useCallback((gl: THREE.WebGLRenderer) => {
    shelfGl.current = gl;
  }, []);

  // 예시·내 일기를 고른 상태면 그 감정 비율을 그대로, 직접 고쳐 쓰면 규칙 기반으로 다시 읽는다
  const diary: DiaryLike = useMemo(() => {
    if (picked && picked.body === deferred) return picked;
    const a = analyzeLocal(deferred.trim() || " ");
    return { id: "lab", body: deferred, emotions: a.emotions, keywords: a.keywords, primary: a.primary };
  }, [picked, deferred]);
  const features = useMemo(() => extractFeatures(diary, variant), [diary, variant]);
  const recipe = useMemo(() => recipeFromFeatures(features, { base: true }), [features]);
  const crisis = CRISIS_RE.test(text);

  const mineAvailable = entries.length > 0;
  const shelf: ShelfItem[] = useMemo(() => {
    const src = useMine && mineAvailable
      ? entries.slice(0, 16).map((e) => ({ id: e.id, title: e.date.slice(5).replace("-", "/") + " " + e.primary, diary: { ...e, body: e.body } }))
      : SAMPLE_DIARIES.map((d) => ({ id: d.id, title: d.title, diary: d }));
    return src.map((s) => ({ ...s, recipe: recipeFromEntry(s.diary, { base: true }) }));
  }, [useMine, mineAvailable, entries]);

  const pick = (it: ShelfItem) => {
    setPicked(it.diary);
    setText(it.diary.body);
    setVariant(0);
  };
  const shuffle = () => {
    setPicked(null);
    setText(randomDiary());
    setVariant(0);
  };

  const cols = width < 560 ? 3 : 4;
  const rows = Math.ceil(shelf.length / cols);
  const btn = (primary = false): React.CSSProperties => ({
    border: `1px solid ${primary ? C.purple : C.line}`,
    background: primary ? C.purple : "#211c3d",
    color: "#fff",
    borderRadius: 12,
    padding: "9px 14px",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
  });

  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.text, padding: "24px 16px 48px" }}>
      <div style={{ maxWidth: 1120, margin: "0 auto", display: "flex", flexDirection: "column", gap: 18 }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 2, color: C.purple }}>INNERVERSE · SPECIMEN LAB</div>
            <h1 style={{ fontSize: 26, fontWeight: 800, margin: "6px 0 4px" }}>일기 → 3D 표본실</h1>
            <p style={{ margin: 0, fontSize: 14, color: C.sub }}>
              서버 없이 브라우저 안에서, 일기 한 줄이 하나뿐인 3D 모형이 됩니다. 감정 비율은 모양과 치수로, 문장 속 단어는 소품으로.
            </p>
          </div>
          <nav style={{ display: "flex", gap: 8 }}>
            <Link to="/island" style={{ ...btn(true), textDecoration: "none" }}>🏝 모모의 섬</Link>
            <Link to="/glass" style={{ ...btn(), textDecoration: "none" }}>🪐 내 행성</Link>
            <Link to="/home" style={{ ...btn(), textDecoration: "none" }}>앱으로</Link>
          </nav>
        </header>

        <section style={{ display: "grid", gridTemplateColumns: wide ? "1.15fr 1fr" : "1fr", gap: 18 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ position: "relative", width: "100%", aspectRatio: "1 / 1", maxHeight: wide ? 620 : 520, background: C.panel, borderRadius: 18, border: `1px solid ${C.line}` }}>
              <Viewer recipe={recipe} groupRef={viewerGroup} onGl={onViewerGl} />
              <div style={{ position: "absolute", left: 14, bottom: 12, fontSize: 12, color: C.sub, pointerEvents: "none" }}>
                드래그해서 돌려 보기 · seed {recipe.seed}
                {variant ? ` · 버전 ${variant + 1}` : ""}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button style={btn(true)} onClick={() => setVariant((v) => v + 1)}>🔁 다른 버전</button>
              <button style={btn()} onClick={shuffle}>🎲 무작위 일기</button>
              <button style={{ ...btn(), opacity: crisis ? 0.4 : 1, cursor: crisis ? "not-allowed" : "pointer" }} disabled={crisis} onClick={() => savePng(viewerGl.current, `innerverse-specimen-${recipe.seed}.png`)}>PNG 저장</button>
              <button style={{ ...btn(), opacity: crisis ? 0.4 : 1, cursor: crisis ? "not-allowed" : "pointer" }} disabled={crisis} onClick={() => void saveGlb(viewerGroup.current, `innerverse-specimen-${recipe.seed}.glb`)}>3D 파일(GLB) 저장</button>
            </div>
          </div>

          <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 18, padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
            <label style={{ fontSize: 12, fontWeight: 800, color: C.purple, letterSpacing: 1 }}>오늘의 일기</label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
              placeholder="예: 비가 와서 우산을 쓰고 한강을 걸었다. 마음이 차분해졌다."
              style={{ width: "100%", resize: "vertical", background: "#120f26", color: C.text, border: `1px solid ${C.line}`, borderRadius: 12, padding: 12, fontSize: 15, lineHeight: 1.6, fontFamily: "inherit" }}
            />
            {crisis && (
              <div style={{ background: "#2b1d3a", border: "1px solid #6b4a8a", borderRadius: 12, padding: 12, fontSize: 13, lineHeight: 1.6 }}>
                지금 많이 힘들다면 혼자 견디지 않아도 돼요.{" "}
                <a href="tel:109" style={{ color: C.gold, fontWeight: 800 }}>자살예방상담전화 109</a> (24시간·무료)에서 바로 이야기를 들어 줘요.
                이 글로 만든 표본은 저장·공유를 막아 두었어요.
              </div>
            )}
            <Explain features={features} recipe={recipe} />
          </div>
        </section>

        <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>표본 진열장</div>
              <div style={{ fontSize: 13, color: C.sub }}>{useMine ? "내 일기로 만든 표본" : "예시 일기 16편 — 눌러서 크게 보기"}</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              {mineAvailable && (
                <button style={btn(useMine)} onClick={() => setUseMine((v) => !v)}>
                  {useMine ? "예시 보기" : `내 일기 ${Math.min(16, entries.length)}편 보기`}
                </button>
              )}
              <button style={{ ...btn(), opacity: crisis ? 0.4 : 1, cursor: crisis ? "not-allowed" : "pointer" }} disabled={crisis} onClick={() => savePng(shelfGl.current, "innerverse-specimen-shelf.png")}>진열장 PNG 저장</button>
            </div>
          </div>
          <div style={{ width: "100%", aspectRatio: `${shelfFrame(cols, rows).width} / ${shelfFrame(cols, rows).height}`, background: C.panel, borderRadius: 18, border: `1px solid ${C.line}` }}>
            <Shelf items={shelf} cols={cols} selectedId={picked && picked.body === text ? picked.id : null} onPick={pick} onGl={onShelfGl} />
          </div>
        </section>
      </div>
    </div>
  );
}
