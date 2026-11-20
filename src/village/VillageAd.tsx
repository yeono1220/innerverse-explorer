// 개발 전용: 인스타 광고 시안 프레임 (/village/ad?f=feed|story&v=1..4).
// 가상의 예시 대화로 만든 마을 위에 광고 문구를 얹는다. 헤드리스 브라우저로 정확한 픽셀 크기로 찍어 PNG 로 저장한다.
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Canvas } from "@react-three/fiber";
import { Html, OrthographicCamera } from "@react-three/drei";
import { SPECIMEN_GLOW, SPECIMEN_SOLID } from "@/specimen/materials";
import { ROLE_IDS } from "./analyze";
import { buildCreature } from "./species";
import { CARD_SIZE, drawShareCard, type CardFormat } from "./card";
import { RELATION, SPECIES, VIBE, fmt, maskName, relationLine, relationWho, villageName } from "./copy";
import { snapshot, type ThreeRefs } from "./snapshot";
import { sampleVillage } from "./build";
import { VillageStage } from "./VillagePage";
import type { VillageFocus } from "./VillageWorld";
import { FONT } from "./ui";

export default function VillageAd() {
  const [q] = useSearchParams();
  if (q.get("og")) return <OgFrame />;
  if (q.get("card")) return <CardCheck format={q.get("card") === "story" ? "story" : "feed"} mask={q.get("mask") !== "0"} />;
  if (q.get("demo")) return <BehaviorDemo kind={q.get("demo") ?? ""} />;
  return <AdFrame />;
}

/** 링크 미리보기 이미지(1200×630) — /village/ad?og=1 을 헤드리스 크롬으로 찍어 public/og-village.jpg 로 둔다.
 *  카톡·트위터가 정사각형으로 잘라도 글씨가 남게 가운데에 모은다. 예시 마을(가상의 대화)만 쓴다 */
function OgFrame() {
  const village = useMemo(() => sampleVillage(), []);
  return (
    <div style={{ width: 1200, height: 630, position: "relative", overflow: "hidden", background: "#0d0b1c", color: "#fff", fontFamily: FONT }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 150, height: 640 }}>
        <VillageStage v={village} names={village.realNames} focus={null} selected={null} showTags interactive={false} autoRotate={false} instant />
      </div>
      {/* 3D 이름표(drei Html)는 z-index 가 매우 높다 → 글씨 층을 그보다 위로 */}
      <div style={{ position: "absolute", inset: 0, zIndex: 2147483646, background: "linear-gradient(180deg, rgba(13,11,28,0.96) 0%, rgba(13,11,28,0.82) 36%, rgba(13,11,28,0) 60%)" }} />
      <div style={{ position: "absolute", zIndex: 2147483647, left: 0, right: 0, top: 40, textAlign: "center" }}>
        <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: 4, color: "#a99cff" }}>INNERVERSE · 관계 마을</div>
        <div style={{ fontSize: 66, fontWeight: 900, lineHeight: 1.15, marginTop: 12, letterSpacing: -1 }}>
          우리 단톡방이
          <br />
          마을이 됐어
        </div>
        <div style={{ fontSize: 30, fontWeight: 800, color: "#ffd98a", marginTop: 14 }}>너는 무슨 생명체?</div>
      </div>
      <div style={{ position: "absolute", zIndex: 2147483647, left: 0, right: 0, bottom: 28, display: "flex", justifyContent: "center" }}>
        <div style={{ background: "rgba(13,11,28,0.84)", border: "1px solid rgba(139,127,240,0.55)", borderRadius: 999, padding: "10px 22px", fontSize: 21, fontWeight: 700, color: "#e8e3ff" }}>카톡 대화만 올리면 끝 · 🔒 대화는 폰 밖으로 안 나가요</div>
      </div>
    </div>
  );
}

/** 공유 카드 확인용: 실제 앱과 같은 snapshot() + drawShareCard() 로 그린 카드를 화면에 띄운다 */
function CardCheck({ format, mask }: { format: CardFormat; mask: boolean }) {
  const village = useMemo(() => sampleVillage(), []);
  const three = useRef<ThreeRefs | null>(null);
  const out = useRef<HTMLCanvasElement>(null);
  const [done, setDone] = useState(false);
  const [W, H] = CARD_SIZE[format];
  useEffect(() => {
    const id = window.setTimeout(() => {
      const shot = snapshot(three.current);
      const ctx = out.current?.getContext("2d");
      if (!shot || !ctx) return;
      const m = village.model;
      const names = mask ? village.realNames.map(maskName) : village.realNames;
      drawShareCard(ctx, {
        format,
        shot,
        title: villageName(m, mask),
        subtitle: `주민 ${m.residents.length}명 · 대화 ${fmt(m.stats.messages)}개 · ${fmt(m.stats.days)}일`,
        vibeLine: `${VIBE[m.vibe].name} · ${VIBE[m.vibe].line}`,
        relations: m.relations.slice(0, 3).map((r) => ({ icon: RELATION[r.kind].icon, title: RELATION[r.kind].title, who: relationWho(r, names) })),
        residents: m.residents.map((r, i) => ({ icon: SPECIES[r.role].icon, name: names[i], species: SPECIES[r.role].name })),
        footer: `대화만 주면 마을이 생겨요 · ${window.location.host}/village`,
      });
      setDone(true);
    }, 4000);
    return () => window.clearTimeout(id);
  }, [format, mask, village]);
  return (
    <div style={{ width: W, height: H, position: "relative", background: "#0d0b1c" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 900, height: 700, opacity: done ? 0 : 1 }}>
        <VillageStage v={village} names={village.realNames} focus={null} selected={null} showTags={false} interactive={false} autoRotate={false} instant shift={0.2} onThree={(t) => (three.current = t)} />
      </div>
      <canvas ref={out} width={W} height={H} style={{ position: "absolute", inset: 0, width: W, height: H }} />
    </div>
  );
}

function AdFrame() {
  const [q] = useSearchParams();
  const f: CardFormat = q.get("f") === "story" ? "story" : "feed";
  const v = Math.min(5, Math.max(1, Number(q.get("v")) || 1));
  const [W, H] = CARD_SIZE[f];
  const village = useMemo(() => sampleVillage(), []);
  const names = village.realNames;
  const m = village.model;
  const bestie = m.relations.find((r) => r.kind === "bestie");
  const focus: VillageFocus = v === 2 && bestie ? { kind: "pair", a: bestie.a, b: bestie.b, title: `${RELATION.bestie.icon} ${RELATION.bestie.title}`, sub: relationWho(bestie, names), nonce: 1, rel: "bestie" } : null;

  const head: Record<number, [string, string]> = {
    1: ["단톡방 올리면\n우리 마을이 생겨요", "친할수록 집이 가깝고, 길이 굵어져요"],
    2: ["우리 방 단짝은\n누구일까?", "대화만 주면 관계가 마을이 돼요"],
    3: ["단톡방 친구들이\n생명체가 됐다", "수다쟁이는 재잘새, 잘 웃는 친구는 깔깔버섯"],
    4: ["대화 원문은\n서버로 안 가요", "분석은 폰 안에서, 공유는 마을만"],
    5: ["단톡방 습관이\n생명체가 돼요", "새로 태어난 주민 12종 — 너는 누구야?"],
  };
  const [title, sub] = head[v];
  const big = f === "story" ? 96 : 84;

  return (
    <div style={{ width: W, height: H, position: "relative", overflow: "hidden", background: "#0d0b1c", color: "#fff", fontFamily: FONT }}>
      <div style={{ position: "absolute", inset: 0 }}>
        {v === 5 ? (
          <SpeciesSheet story={f === "story"} />
        ) : (
        <VillageStage v={village} names={names} focus={focus} selected={null} showTags interactive={false} autoRotate={false} instant focusDistance={6.2} shift={f === "story" ? 0.1 : 0.06} />
        )}
      </div>
      {/* 위 글씨 */}
      <div style={{ position: "absolute", zIndex: 30, left: 0, right: 0, top: 0, padding: f === "story" ? "150px 72px 120px" : "84px 72px 110px", background: "linear-gradient(180deg, rgba(13,11,28,0.92) 55%, rgba(13,11,28,0))" }}>
        <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: 3, color: "#a99cff" }}>INNERVERSE · 관계 마을</div>
        <div style={{ fontSize: big, fontWeight: 900, lineHeight: 1.18, marginTop: 18, whiteSpace: "pre-line", letterSpacing: -1 }}>{title}</div>
        <div style={{ fontSize: 38, fontWeight: 600, color: "#d6cffa", marginTop: 22 }}>{sub}</div>
      </div>

      {/* 아래 */}
      <div style={{ position: "absolute", zIndex: 30, left: 0, right: 0, bottom: 0, padding: f === "story" ? (v === 5 ? "30px 64px 150px" : "140px 64px 150px") : v === 5 ? "30px 64px 64px" : "120px 64px 64px", background: v === 5 ? "none" : "linear-gradient(0deg, rgba(13,11,28,0.95) 60%, rgba(13,11,28,0))" }}>
        {v === 1 && (
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 28 }}>
            {m.relations.slice(0, 3).map((r, i) => (
              <div key={i} style={{ background: "rgba(139,127,240,0.3)", borderRadius: 999, padding: "14px 26px", fontSize: 34, fontWeight: 800 }}>
                {RELATION[r.kind].icon} {RELATION[r.kind].title}
              </div>
            ))}
          </div>
        )}
        {v === 2 && bestie && (
          <div style={{ background: "rgba(255,255,255,0.09)", borderRadius: 32, padding: "28px 34px", marginBottom: 28 }}>
            <div style={{ fontSize: 34, fontWeight: 800, color: "#ffd98a" }}>💞 단짝 · {relationWho(bestie, names)}</div>
            <div style={{ fontSize: 32, marginTop: 10, color: "#e8e3ff" }}>{relationLine(bestie, names)}</div>
          </div>
        )}
        {v === 3 && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14, marginBottom: 30 }}>
            {m.residents.slice(0, f === "story" ? 9 : 6).map((r, i) => (
              <div key={i} style={{ background: "rgba(37,31,69,0.9)", border: "2px solid rgba(139,127,240,0.45)", borderRadius: 24, padding: "16px 18px" }}>
                <div style={{ fontSize: 34, fontWeight: 800 }}>
                  {SPECIES[r.role].icon} {names[i]}
                </div>
                <div style={{ fontSize: 26, color: "#d6cffa", marginTop: 4 }}>{SPECIES[r.role].name}</div>
              </div>
            ))}
          </div>
        )}
        {v === 4 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 30 }}>
            {[
              ["🔒", "분석은 폰 안에서", "대화 파일을 어디에도 올리지 않아요"],
              ["🧩", "공유는 마을만", "원문 없이 생명체·관계 라벨·숫자만"],
              ["🔐", "비밀 링크는 암호로", "AES-256으로 잠가서 우리도 못 열어요"],
            ].map(([ic, a, b]) => (
              <div key={a} style={{ background: "rgba(255,255,255,0.08)", borderRadius: 26, padding: "20px 28px", display: "flex", gap: 22, alignItems: "center" }}>
                <div style={{ fontSize: 50 }}>{ic}</div>
                <div>
                  <div style={{ fontSize: 36, fontWeight: 800 }}>{a}</div>
                  <div style={{ fontSize: 28, color: "#d6cffa", marginTop: 2 }}>{b}</div>
                </div>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20 }}>
          <div style={{ background: "linear-gradient(90deg,#8b7ff0,#b69cff)", borderRadius: 999, padding: "24px 40px", fontSize: 38, fontWeight: 900 }}>{v === 3 || v === 5 ? "너는 어떤 생명체야? →" : "대화만 주면 3초 · 무료 →"}</div>
        </div>
        <div style={{ fontSize: 24, color: "#9f97d0", marginTop: 20 }}>
          {v === 5 ? "INNERVERSE 관계 마을 주민 도감 · 🔒 대화는 폰 밖으로 안 나가요" : `예시 화면 · 가상의 대화 ${fmt(m.stats.messages)}개로 만든 마을${v !== 4 ? " · 🔒 대화는 폰 밖으로 안 나가요" : ""}`}
        </div>
      </div>
    </div>
  );
}

/** 생명체 12종 도감 — 선반에 줄 세운 정면 그림 (피드 4×3, 스토리 3×4). 정사영 카메라라 이름표가 정확히 맞는다 */
const SHEET_HUES = [205, 18, 28, 255, 330, 300, 8, 150, 35, 190, 345, 95];

function SpeciesSheet({ story }: { story: boolean }) {
  const list = useMemo(() => ROLE_IDS.map((role, i) => ({ role, built: buildCreature({ role, second: null, hue: SHEET_HUES[i] }) })), []);
  useEffect(
    () => () =>
      list.forEach((c) => {
        c.built.solid.dispose();
        c.built.glow?.dispose();
      }),
    [list],
  );
  const cols = story ? 3 : 4;
  const dx = story ? 1.45 : 1.12;
  const rowY = story ? [1.05, -0.08, -1.21, -2.34] : [0.42, -0.48, -1.38];
  const scale = story ? 0.9 : 0.8;
  return (
    <Canvas shadows dpr={1} gl={{ antialias: true, preserveDrawingBuffer: true }}>
      <OrthographicCamera makeDefault position={[0, 1.4, 10]} zoom={230} onUpdate={(c) => c.lookAt(0, 0, 0)} />
      <color attach="background" args={["#0d0b1c"]} />
      <hemisphereLight args={["#e4ddff", "#2a2440", 1.0]} />
      <directionalLight position={[2.5, 5, 6]} intensity={1.3} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} />
      <directionalLight position={[-3, 2, -2]} intensity={0.45} color="#a394f7" />
      {list.map((c, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = (col - (cols - 1) / 2) * dx;
        const y = rowY[row];
        const info = SPECIES[c.role];
        return (
          <group key={c.role} position={[x, y, 0]}>
            <mesh position={[0, -0.03, 0]} receiveShadow>
              <cylinderGeometry args={[0.34, 0.37, 0.06, 28]} />
              <meshStandardMaterial color="#2c2554" roughness={0.9} />
            </mesh>
            <group scale={scale} rotation={[0, -0.25, 0]}>
              <mesh geometry={c.built.solid} material={SPECIMEN_SOLID} castShadow />
              {c.built.glow && <mesh geometry={c.built.glow} material={SPECIMEN_GLOW} />}
            </group>
            <Html position={[0, -0.13, 0.4]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
              <div style={{ textAlign: "center", fontFamily: FONT, color: "#fff", whiteSpace: "nowrap", lineHeight: 1.2 }}>
                <div style={{ fontSize: story ? 30 : 26, fontWeight: 900 }}>{info.name}</div>
                <div style={{ fontSize: story ? 22 : 19, color: "#cfc6ff" }}>{info.trait}</div>
              </div>
            </Html>
          </group>
        );
      })}
    </Canvas>
  );
}

/** 행동 데모: 그 관계의 두 주민이 만나서 콩트를 되풀이하는 장면 (/village/ad?demo=banter|agree|bestie|laugh…) */
function BehaviorDemo({ kind }: { kind: string }) {
  const village = useMemo(() => sampleVillage(), []);
  const names = village.realNames;
  const rel = village.model.relations.find((r) => r.kind === kind) ?? village.model.relations[0];
  const focus: VillageFocus = rel ? { kind: "pair", a: rel.a, b: rel.b, title: RELATION[rel.kind].title, sub: relationWho(rel, names), nonce: 1, rel: rel.kind } : null;
  return (
    <div style={{ width: 1080, height: 1350, position: "relative", background: "#0d0b1c" }}>
      <VillageStage v={village} names={names} focus={focus} selected={null} showTags interactive={false} autoRotate={false} instant instantScript focusDistance={3.6} />
    </div>
  );
}
