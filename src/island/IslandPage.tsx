// /island — 모모의 섬 (시안).
// 일기 한 편 = 섬 위 표본 하나. 기록할수록 섬이 가장자리로 넓어지고, 모모가 그 사이를 돌아다닌다.
// 서버 없이 동작: 내 일기가 있으면 그걸로, 없으면 예시 일기로 섬을 만든다. 아래 칸에 쓴 일기는 저장하지 않는 미리보기.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import * as THREE from "three";
import { STAGES } from "@/diorama/growth";
import { analyzeLocal } from "@/lib/diaryAnalyze";
import { CRISIS_RE } from "@/lib/crisis";
import { EMOTION_COLORS, useDiaryStore } from "@/store/diaryStore";
import { SAMPLE_DIARIES, randomDiary } from "@/specimen/samples";
import { SpecimenGpuJanitor } from "@/specimen/SpecimenGpuJanitor";
import { IslandWorld, type IslandDiary } from "./IslandWorld";
import { growthStageFromDays, islandRadius, localDate, recordedDays } from "./layout";
import type { MomoCommand } from "./MomoWanderer";

const C = { bg: "#0d0b1c", panel: "rgba(22,18,44,0.82)", line: "#3a3360", text: "#f4f1ff", sub: "#b8b0e8", purple: "#8b7ff0", gold: "#ffd98a" };

/** 예시 일기 16편에 날짜를 붙인다 (오래된 것부터, 하루에 한 편) */
function sampleIsland(): IslandDiary[] {
  const n = SAMPLE_DIARIES.length;
  return SAMPLE_DIARIES.map((d, i) => ({ ...d, date: localDate(i - (n - 1)), title: d.title }));
}

function Grab({ onGl }: { onGl: (gl: THREE.WebGLRenderer) => void }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    onGl(gl);
  }, [gl, onGl]);
  return null;
}

function useNarrow() {
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.innerWidth < 560);
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < 560);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return narrow;
}

export default function IslandPage() {
  const narrow = useNarrow();
  const entries = useDiaryStore((s) => s.entries);
  const usingSamples = entries.length === 0;
  const [planted, setPlanted] = useState<IslandDiary[]>([]);
  const [text, setText] = useState("");
  const [follow, setFollow] = useState(false);
  const [command, setCommand] = useState<MomoCommand | null>(null);
  const [picked, setPicked] = useState<IslandDiary | null>(null);
  const nonce = useRef(0);
  const glRef = useRef<THREE.WebGLRenderer | null>(null);
  const onGl = useCallback((gl: THREE.WebGLRenderer) => {
    glRef.current = gl;
  }, []);

  const base: IslandDiary[] = useMemo(
    () =>
      usingSamples
        ? sampleIsland()
        : [...entries].reverse().map((e) => ({ ...e, title: `${e.date.slice(5).replace("-", "/")} · ${e.primary}` })),
    [entries, usingSamples],
  );
  const diaries = useMemo(() => [...base, ...planted], [base, planted]);
  const days = recordedDays(diaries.map((d) => d.date));
  const stage = growthStageFromDays(days);
  const newest = diaries[diaries.length - 1];
  const soul = newest?.primary ? EMOTION_COLORS[newest.primary] : "#8b7ff0";
  const R = islandRadius(diaries.length);
  const crisis = CRISIS_RE.test(text);

  const plant = (body: string) => {
    const t = body.trim();
    if (!t) return;
    const a = analyzeLocal(t);
    const id = `plant-${planted.length}-${t.length}-${Math.round(performance.now())}`;
    const d: IslandDiary = { id, date: localDate(0), body: t, emotions: a.emotions, keywords: a.keywords, primary: a.primary, title: t.length > 12 ? `${t.slice(0, 12)}…` : t, planted: true };
    setPlanted((p) => [...p, d]);
    nonce.current += 1;
    setCommand({ kind: "visit", id, nonce: nonce.current });
    setText("");
  };

  const savePng = () => {
    glRef.current?.domElement.toBlob((b) => {
      if (!b) return;
      const url = URL.createObjectURL(b);
      const a = document.createElement("a");
      a.href = url;
      a.download = "innerverse-momo-island.png";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    }, "image/png");
  };

  const btn = (on = false): React.CSSProperties => ({
    border: `1px solid ${on ? C.purple : C.line}`,
    background: on ? C.purple : "rgba(33,28,61,0.9)",
    color: "#fff",
    borderRadius: 12,
    padding: "8px 12px",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
    textDecoration: "none",
    whiteSpace: "nowrap",
  });

  return (
    <div style={{ position: "fixed", inset: 0, background: C.bg, color: C.text, overflow: "hidden" }}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, R * 0.95 + 1.4, R * 1.55 + 1.8], fov: 42 }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <color attach="background" args={[C.bg]} />
        <fog attach="fog" args={[C.bg, R * 3.2, R * 8]} />
        <hemisphereLight args={["#d9d2ff", "#2a2440", 0.8]} />
        <directionalLight
          position={[R * 1.1, R * 2.2, R * 1.2]}
          intensity={1.35}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-R * 1.3}
          shadow-camera-right={R * 1.3}
          shadow-camera-top={R * 1.3}
          shadow-camera-bottom={-R * 1.3}
          shadow-camera-near={0.5}
          shadow-camera-far={R * 6}
          shadow-bias={-0.0006}
        />
        <directionalLight position={[-R, R * 0.6, -R]} intensity={0.45} color="#a394f7" />
        <Stars radius={80} depth={30} count={1800} factor={3} fade speed={0.4} />
        <IslandWorld diaries={diaries} stage={stage} soul={soul} follow={follow} command={command} onPick={setPicked} />
        <OrbitControls makeDefault target={[0, 0.25, 0]} enablePan={false} autoRotate={!follow} autoRotateSpeed={0.35} minDistance={2.2} maxDistance={R * 4 + 4} maxPolarAngle={Math.PI * 0.62} />
        <Grab onGl={onGl} />
        <SpecimenGpuJanitor />
      </Canvas>

      {/* 위: 제목 · 상태 · 버튼 */}
      <div style={{ position: "absolute", top: 14, left: 14, right: 14, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap", pointerEvents: "none" }}>
        <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: "12px 14px", maxWidth: 420, pointerEvents: "auto", backdropFilter: "blur(6px)" }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 2, color: C.purple }}>INNERVERSE · 모모의 섬</div>
          <div style={{ fontSize: narrow ? 16 : 20, fontWeight: 800, margin: "4px 0 2px" }}>기록할수록 넓어지는 섬</div>
          {!narrow && (
            <div style={{ fontSize: 12.5, color: C.sub, lineHeight: 1.55 }}>
              일기 한 편이 섬 위의 표본 하나가 돼요. 표본을 누르면 모모가 찾아가고, 빈 땅을 누르면 그리로 걸어가요.
            </div>
          )}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            {[`표본 ${diaries.length}개`, `기록한 날 ${days}일`, `모모 ${STAGES[stage].name}`].map((t) => (
              <span key={t} style={{ fontSize: 12, background: "#251f45", border: `1px solid ${C.line}`, borderRadius: 999, padding: "3px 9px" }}>
                {t}
              </span>
            ))}
          </div>
          {usingSamples && <div style={{ fontSize: 11.5, color: C.gold, marginTop: 8 }}>예시 일기로 만든 섬이에요. 앱에서 일기를 쓰면 내 섬이 됩니다.</div>}
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end", pointerEvents: "auto" }}>
          <button style={btn(follow)} onClick={() => setFollow((v) => !v)}>
            {follow ? "🎥 따라가는 중" : "🎥 모모 따라가기"}
          </button>
          <button style={{ ...btn(), opacity: crisis ? 0.4 : 1 }} disabled={crisis} onClick={savePng}>
            📸 사진
          </button>
          <Link to="/lab" style={btn()}>
            🔬 표본 실험실
          </Link>
          <Link to="/glass" style={btn()}>
            🪐 행성과 비교
          </Link>
        </div>
      </div>

      {/* 누른 표본 정보 */}
      {picked && (
        <div style={{ position: "absolute", right: 14, bottom: 118, maxWidth: 300, background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, padding: "10px 12px", fontSize: 12.5, lineHeight: 1.55, backdropFilter: "blur(6px)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <b>{picked.title}</b>
            <button onClick={() => setPicked(null)} style={{ background: "none", border: "none", color: C.sub, cursor: "pointer" }} aria-label="닫기">
              ✕
            </button>
          </div>
          <div style={{ color: C.sub }}>
            {picked.date} · {picked.primary ?? "차분"}
          </div>
          {picked.body ? <div style={{ marginTop: 4 }}>{picked.body.length > 90 ? `${picked.body.slice(0, 90)}…` : picked.body}</div> : <div style={{ marginTop: 4, color: C.sub }}>음성으로 남긴 마음</div>}
        </div>
      )}

      {/* 아래: 오늘 일기 심기 */}
      <div style={{ position: "absolute", left: 14, right: 14, bottom: 14, display: "flex", justifyContent: "center" }}>
        <div style={{ width: "100%", maxWidth: 640, background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 10, backdropFilter: "blur(6px)" }}>
          {crisis && (
            <div style={{ fontSize: 12.5, lineHeight: 1.55, background: "#2b1d3a", border: "1px solid #6b4a8a", borderRadius: 10, padding: "8px 10px", marginBottom: 8 }}>
              지금 많이 힘들다면 혼자 견디지 않아도 돼요. <a href="tel:109" style={{ color: C.gold, fontWeight: 800 }}>자살예방상담전화 109</a> (24시간·무료)에서 바로 이야기를 들어 줘요.
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              plant(text);
            }}
            style={{ display: "flex", gap: 6 }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="오늘 일기 한 줄 → 섬 가장자리에 새 표본이 자라요"
              style={{ flex: 1, minWidth: 0, background: "#120f26", color: C.text, border: `1px solid ${C.line}`, borderRadius: 12, padding: "10px 12px", fontSize: 14, fontFamily: "inherit" }}
            />
            <button type="submit" style={btn(true)}>
              🌱 심기
            </button>
            <button type="button" style={btn()} onClick={() => plant(randomDiary())} aria-label="무작위 일기 심기">
              🎲
            </button>
          </form>
          <div style={{ fontSize: 11, color: C.sub, marginTop: 6, textAlign: "center" }}>여기서 심은 일기는 저장되지 않는 미리보기예요.</div>
        </div>
      </div>
    </div>
  );
}
