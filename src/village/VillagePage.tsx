// /village — 관계 마을: 카톡 대화를 주면 관계를 읽어 생명체가 사는 마을을 짓는다.
// 흐름: 첫 화면(예시 마을) → 파일 올리기 → 분석 연출 → 이야기 카드(단짝·티키타카…) → 공유(카드·비밀 링크) → 받은 사람도 '우리 방도 만들기'.
// 대화 파일은 이 브라우저 밖으로 나가지 않고, 원문은 상태(state)에도 남기지 않는다.
// 읽기·분석·인용 고르기는 Web Worker(village.worker.ts) 안에서 하고, 답을 받으면 워커째 닫는다 — 큰 방에서도 화면이 멈추지 않게.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import * as THREE from "three";
import { SpecimenGpuJanitor } from "@/specimen/SpecimenGpuJanitor";
import { fromShared, sampleVillage, type BuiltVillage } from "./build";
import type { PersonaBank } from "./personaPayload";
import type { QuoteBank } from "./quotes";
import { findResident } from "./analyze";
import { useStoryStatus } from "./aiStatus";
import { RELATION, SPECIES, fmt, relationWho, villageName } from "./copy";
import { villageRadius } from "./layout";
import { canonicalVillageUrl } from "./csp";
import { chatToVillageOffThread } from "./offThread";
import type { ChatInput } from "./pipeline";
import { sampleChatText } from "./sample";
import { WrongPassword, fromWire, shareTokenFromHash, unpackShare } from "./share";
import { AiPersona } from "./AiPersona";
import { requestPersona } from "./personaRequest";
import { AiStory } from "./AiStory";
import { ResidentCardMaker } from "./ResidentCardMaker";
import { SharePanel } from "./SharePanel";
import { snapshot, type ThreeRefs } from "./snapshot";
import { VillageWorld, type VillageFocus } from "./VillageWorld";
import { C, FONT, btn, panel, storyCards } from "./ui";
import { Analyzing, Landing, LockScreen, PasteSheet, PrivacySheet, RelationsList, ResidentsGrid, StoryPanel } from "./VillagePanels";

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

function Grab({ onThree }: { onThree: (t: ThreeRefs) => void }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    onThree({ gl, scene, camera });
  }, [gl, scene, camera, onThree]);
  return null;
}

/** 아래 패널에 가리지 않게 화면 속 마을을 위로 올린다 (투영만 옮김 — 카메라·조작은 그대로) */
function ViewShift({ k }: { k: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  useEffect(() => {
    if (k > 0) camera.setViewOffset(width, height * (1 + k), 0, height * k, width, height);
    else {
      camera.clearViewOffset();
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
    }
  }, [camera, width, height, k]);
  useEffect(() => () => camera.clearViewOffset(), [camera]);
  return null;
}

function useNarrow() {
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.innerWidth < 640);
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < 640);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return narrow;
}

type Stage = "landing" | "analyzing" | "result" | "locked" | "viewer";
type Tab = "story" | "rel" | "dex" | "share";

/** 3D 무대 (페이지·광고 시안이 같이 쓴다) */
export function VillageStage({ v, names, focus, selected, showTags, onSelect, onThree, interactive = true, autoRotate = true, shift = 0, instant = false, focusDistance, instantScript = false, quotes = null, persona = null }: { v: BuiltVillage | null; names: string[]; focus: VillageFocus; selected: number | null; showTags: boolean; onSelect?: (i: number) => void; onThree?: (t: ThreeRefs) => void; interactive?: boolean; autoRotate?: boolean; shift?: number; instant?: boolean; focusDistance?: number; instantScript?: boolean; quotes?: QuoteBank | null; persona?: PersonaBank | null }) {
  const R = v ? villageRadius(v.model.residents.length) : 4;
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ position: [0, R * 1.25 + 1.4, R * 1.45 + 1.4], fov: 42 }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
      <color attach="background" args={[C.bg]} />
      <fog attach="fog" args={[C.bg, R * 3.4, R * 8.5]} />
      <hemisphereLight args={["#d9d2ff", "#2a2440", 0.85]} />
      <directionalLight
        position={[R * 1.1, R * 2.2, R * 1.2]}
        intensity={1.3}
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
      {v && <VillageWorld key={v.model.seed} model={v.model} positions={v.positions} paths={v.paths} names={names} showTags={showTags} focus={focus} selected={selected} intro={!instant} onSelect={onSelect} instant={instant} focusDistance={focusDistance} instantScript={instantScript} quotes={quotes} persona={persona} />}
      <OrbitControls makeDefault target={[0, 0.2, 0]} enablePan={false} enabled={interactive} autoRotate={autoRotate && !focus} autoRotateSpeed={0.3} minDistance={2.2} maxDistance={R * 4 + 4} maxPolarAngle={Math.PI * 0.6} />
      {onThree && <Grab onThree={onThree} />}
      <ViewShift k={shift} />
      <SpecimenGpuJanitor />
    </Canvas>
  );
}

/** 정식 주소가 아니면(/village// · /vill%61ge …) CSP 가 붙는 /village 로 다시 연다 — 주소가 바뀌니 브라우저가 새로 받는다 */
export default function VillagePage() {
  const fix = canonicalVillageUrl(window.location);
  useEffect(() => {
    if (fix) window.location.replace(fix);
  }, [fix]);
  return fix ? null : <VillageMain />;
}

function VillageMain() {
  const narrow = useNarrow();
  const sample = useMemo(() => sampleVillage(), []);
  const [village, setVillage] = useState<BuiltVillage | null>(null);
  const [stage, setStage] = useState<Stage>("landing");
  const [lines, setLines] = useState<string[]>([]);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("story");
  const [card, setCard] = useState(0);
  const [focus, setFocus] = useState<VillageFocus>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(true);
  const [privacy, setPrivacy] = useState(false);
  const [paste, setPaste] = useState(false);
  const [lockToken, setLockToken] = useState<string | null>(null);
  const [lockBusy, setLockBusy] = useState(false);
  const [lockErr, setLockErr] = useState<string | null>(null);
  const [fromSample, setFromSample] = useState(false);
  /** 말투 복제 결과 (동의 후 받은 AI 대사, 이 마을·이 화면에서만) */
  const [persona, setPersona] = useState<PersonaBank | null>(null);
  /** 시작 화면: 내 이름(마을에서 나를 먼저 보여 줌) · 말투 복제 기본 켜짐 */
  const [myName, setMyName] = useState("");
  const [personaAuto, setPersonaAuto] = useState(true);
  const [personaBusy, setPersonaBusy] = useState(false);
  const [personaErr, setPersonaErr] = useState<string | null>(null);
  const personaRun = useRef(0);
  const aiStatus = useStoryStatus();
  const three = useRef<ThreeRefs | null>(null);
  const nonce = useRef(0);
  const onThree = useCallback((t: ThreeRefs) => {
    three.current = t;
  }, []);

  const viewer = stage === "viewer";
  const shown: BuiltVillage | null = stage === "locked" ? null : stage === "result" || stage === "viewer" ? village : sample;
  const names = useMemo(() => (shown ? shown.realNames : []), [shown]);
  const cards = useMemo(() => (village ? storyCards(village.model, village.quotes?.loner ?? null) : []), [village]);
  // 실제로 한 말: 이 기기에서 만든 마을만(만들 때 첫 화면·분석 화면에서 알린다)
  const quotes = stage === "result" && village?.quotes ? village.quotes : null;
  const personaOn = quotes && persona ? persona : null;

  const openVillage = (v: BuiltVillage, next: Stage) => {
    setVillage(v);
    setPersona(null); // 다른 대화로 만든 마을엔 이전 마을의 말투를 쓰지 않는다
    personaRun.current += 1; // 이전 마을에서 보낸 말투 복제 답은 버린다
    setPersonaBusy(false);
    setPersonaErr(null);
    setStage(next);
    setTab("story");
    setCard(0);
    setSheetOpen(true);
    setSelected(null);
    setFocus(null);
  };

  // 받은 링크로 열었나? (#v=…) — 같은 탭에 링크를 붙여넣어 # 만 바뀌어도 다시 읽는다
  useEffect(() => {
    const read = () => {
      const tk = shareTokenFromHash(window.location.hash);
      if (!tk) return;
      setError(null);
      if (tk.kind === "secret") {
        setLockErr(null);
        setLockToken(tk.token);
        setStage("locked");
        return;
      }
      unpackShare(tk.token)
        .then((w) => openVillage(fromShared(fromWire(w)), "viewer"))
        .catch(() => setError("링크가 깨졌거나 이 브라우저에서 열 수 없어요."));
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const run = async (input: ChatInput, sampleRun = false) => {
    setError(null);
    setStage("analyzing");
    // 계산하는 동안에도 화면이 움직이니(워커) 남은 단계를 미리 흐리게 보여 준다
    setLines(["대화 파일을 이 기기 안에서 여는 중", "누가 누구에게 답했는지 세는 중", "실제로 한 말 중 빵 터진 말을 고르는 중", "주민들의 집터를 고르는 중", "생명체가 알을 깨고 나오는 중"]);
    setStep(0);
    try {
      await sleep(30); // 분석 화면을 먼저 그린다 (워커를 못 쓰는 브라우저는 이 뒤에 잠깐 멈춘다)
      const { built, count } = await chatToVillageOffThread(input);
      const best = built.quotes ? built.quotes.best.reduce((s, b) => s + b.length, 0) : 0;
      const l = [
        `대화 ${fmt(count)}개를 이 기기 안에서 읽었어요`,
        `누가 누구에게 답했는지 ${fmt(built.model.stats.exchanges)}번 셌어요`,
        // 만들 때 알린다: 주민은 실제로 한 말로 말한다 (켜고 끄는 버튼 없음, 이름 가리기를 켜면 숨김)
        best ? `💬 실제로 한 말 중 명대사 ${best}개를 골랐어요 · 이 화면에서만 보여요` : "실제로 한 말 중 고를 만한 말이 적어 지어낸 대사로 말해요",
        `주민 ${built.model.residents.length}명의 집터를 골랐어요`,
        "생명체가 알을 깨고 나오는 중",
      ];
      setLines(l);
      for (let k = 0; k < l.length; k++) {
        setStep(k);
        await sleep(600);
      }
      setFromSample(sampleRun);
      openVillage(built, "result");
      if (!sampleRun) {
        // 시작 화면에 적은 내 이름 → 내 생명체부터 보여 준다 (주민 칸에서 바로 '나는 ○○' 카드)
        const me = findResident(built.realNames, myName);
        if (me >= 0) {
          const r = built.model.residents[me];
          nonce.current += 1;
          setTab("dex");
          setSelected(me);
          setFocus({ kind: "one", i: me, title: `${SPECIES[r.role].icon} 나는 ${SPECIES[r.role].name}`, sub: built.realNames[me], nonce: nonce.current });
        }
        // 말투 복제 (시작 화면에서 켜 둔 경우 — 기본 켜짐)
        if (personaAuto && aiStatus?.configured && built.quotes) {
          const runId = personaRun.current;
          setPersonaBusy(true);
          void requestPersona(built.model, built.quotes).then((res) => {
            if (personaRun.current !== runId) return;
            setPersonaBusy(false);
            if ("bank" in res) setPersona(res.bank);
            else setPersonaErr(res.err);
          });
        }
      }
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "파일을 읽지 못했어요.");
      setStage("landing");
    }
  };

  const onFiles = (files: File[]) => {
    const total = files.reduce((s, f) => s + f.size, 0);
    if (total > 300 * 1024 * 1024) {
      setError("파일이 너무 커요 (300MB까지). 최근 대화만 내보내 주세요.");
      return;
    }
    void run({ files });
  };

  const unlock = async (pass: string) => {
    if (!lockToken) return;
    setLockBusy(true);
    setLockErr(null);
    try {
      const w = await unpackShare(lockToken, pass);
      openVillage(fromShared(fromWire(w)), "viewer");
    } catch (e) {
      setLockErr(e instanceof WrongPassword ? "암호가 맞지 않아요. 하이픈(-)까지 그대로 넣어 주세요." : "링크가 깨졌거나 이 브라우저에서 열 수 없어요.");
    } finally {
      setLockBusy(false);
    }
  };

  const restart = () => {
    window.history.replaceState(null, "", "/village");
    setVillage(null);
    setPersona(null);
    personaRun.current += 1;
    setPersonaBusy(false);
    setFocus(null);
    setSelected(null);
    setLockToken(null);
    setStage("landing");
  };

  // 이야기 카드가 바뀌면 그 두 주민이 길 가운데서 만난다
  useEffect(() => {
    if (!village || tab !== "story") return;
    const c = cards[card];
    if (c?.kind === "loner") {
      nonce.current += 1;
      setFocus({ kind: "alone", i: c.i, title: "🦗 혼잣말 장인", sub: names[c.i], nonce: nonce.current });
    } else if (c?.kind === "rel") {
      const r = village.model.relations[c.i];
      nonce.current += 1;
      setFocus({ kind: "pair", a: r.a, b: r.b, title: `${RELATION[r.kind].icon} ${RELATION[r.kind].title}`, sub: relationWho(r, names), nonce: nonce.current, rel: r.kind });
    } else setFocus(null);
  }, [card, tab, village, cards, names]);

  useEffect(() => {
    if (tab === "share") setFocus(null);
  }, [tab]);

  const pickResident = (i: number) => {
    if (!shown) return;
    setSelected(i);
    nonce.current += 1;
    const r = shown.model.residents[i];
    setFocus({ kind: "one", i, title: `${SPECIES[r.role].icon} ${SPECIES[r.role].name}`, sub: names[i], nonce: nonce.current });
  };

  const pickRelation = (k: number) => {
    if (!village) return;
    const r = village.model.relations[k];
    nonce.current += 1;
    setSelected(null);
    setFocus({ kind: "pair", a: r.a, b: r.b, title: `${RELATION[r.kind].icon} ${RELATION[r.kind].title}`, sub: relationWho(r, names), nonce: nonce.current, rel: r.kind });
  };

  const inResult = (stage === "result" || stage === "viewer") && village;
  const tabs: [Tab, string][] = viewer
    ? [
        ["story", "이야기"],
        ["rel", "관계"],
        ["dex", "주민"],
      ]
    : [
        ["story", "이야기"],
        ["rel", "관계"],
        ["dex", "주민"],
        ["share", "공유"],
      ];

  return (
    <div style={{ position: "fixed", inset: 0, background: C.bg, color: C.text, overflow: "hidden", fontFamily: FONT }}>
      <VillageStage
        v={shown}
        names={names}
        focus={focus}
        selected={selected}
        showTags={!!inResult}
        quotes={quotes}
        persona={personaOn}
        onThree={onThree}
        shift={inResult ? (sheetOpen ? (narrow ? 0.3 : 0.22) : 0.06) : stage === "landing" && narrow ? 0.32 : 0}
        onSelect={
          inResult
            ? (i) => {
                setTab("dex");
                setSheetOpen(true);
                pickResident(i);
              }
            : undefined
        }
      />

      {(stage === "landing" || stage === "analyzing") && <Landing narrow={narrow} error={error} name={myName} onName={setMyName} personaAvailable={!!aiStatus?.configured} personaOn={personaAuto} onPersona={setPersonaAuto} onFiles={onFiles} onSample={() => void run({ text: sampleChatText() }, true)} onPaste={() => setPaste(true)} onPrivacy={() => setPrivacy(true)} />}
      {stage === "analyzing" && <Analyzing lines={lines} step={step} />}
      {stage === "locked" && <LockScreen onOpen={unlock} busy={lockBusy} error={lockErr} />}
      {stage === "locked" && error && <div style={{ position: "absolute", top: 16, left: 16, right: 16, textAlign: "center", color: "#ffb3c7" }}>{error}</div>}

      {inResult && village && (
        <>
          {/* 위: 마을 이름 + 버튼 */}
          <div style={{ position: "absolute", zIndex: 30, top: 12, left: 12, right: 12, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, flexWrap: "wrap", pointerEvents: "none" }}>
            <div style={{ ...panel, padding: "10px 13px", pointerEvents: "auto", maxWidth: 380 }}>
              <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 2, color: C.purple }}>{viewer ? "친구가 보낸 마을 · 대화 원문 없음" : fromSample ? "예시 마을 · 가상의 대화" : "INNERVERSE · 관계 마을"}</div>
              <div style={{ fontSize: narrow ? 16 : 19, fontWeight: 800, marginTop: 2 }}>{villageName(village.model, false)}</div>
              <div style={{ fontSize: 12, color: C.sub }}>
                주민 {village.model.residents.length} · 대화 {fmt(village.model.stats.messages)} · {fmt(village.model.stats.days)}일
              </div>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end", pointerEvents: "auto" }}>
              <button style={btn()} onClick={() => setPrivacy(true)} aria-label="개인정보·암호화 정책">
                🔒
              </button>
              {viewer ? (
                <button style={btn(true)} onClick={restart}>
                  🏡 우리 방도 만들기
                </button>
              ) : (
                <button style={btn()} onClick={restart}>
                  ↺ 다른 대화
                </button>
              )}
            </div>
          </div>

          {/* 아래: 이야기·관계·주민·공유 */}
          <div style={{ position: "absolute", zIndex: 30, left: 10, right: 10, bottom: 10, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
            <div style={{ ...panel, width: "100%", maxWidth: 560, padding: 12, pointerEvents: "auto" }}>
              <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: sheetOpen ? 10 : 0 }}>
                {tabs.map(([t, label]) => (
                  <button
                    key={t}
                    style={{ ...btn(tab === t && sheetOpen), padding: "7px 11px", fontSize: 13 }}
                    onClick={() => {
                      setTab(t);
                      setSheetOpen(true);
                    }}
                  >
                    {label}
                  </button>
                ))}
                <div style={{ flex: 1 }} />
                <button style={{ ...btn(), padding: "7px 10px" }} onClick={() => setSheetOpen((o) => !o)} aria-label={sheetOpen ? "접기" : "펼치기"}>
                  {sheetOpen ? "▾" : "▴"}
                </button>
              </div>
              {sheetOpen && tab === "story" && cards[card] && (
                <StoryPanel
                  model={village.model}
                  names={names}
                  card={cards[card]}
                  index={card}
                  total={cards.length}
                  onPrev={() => setCard((c) => Math.max(0, c - 1))}
                  onNext={() => setCard((c) => Math.min(cards.length - 1, c + 1))}
                  onShare={() => setTab("share")}
                  viewer={viewer}
                  onCta={restart}
                  hideTitle={false}
                  aloneCount={village.quotes?.aloneCount}
                />
              )}
              {sheetOpen && tab === "story" && !viewer && <AiStory model={village.model} names={names} />}
              {sheetOpen && tab === "story" && !viewer && village.quotes && <AiPersona model={village.model} quotes={village.quotes} names={names} bank={persona} onBank={setPersona} pending={personaBusy} autoErr={personaErr} />}
              {sheetOpen && tab === "rel" && <RelationsList model={village.model} names={names} onPick={pickRelation} />}
              {sheetOpen && tab === "dex" && <ResidentsGrid model={village.model} names={names} selected={selected} onPick={pickResident} aloneCount={village.quotes?.aloneCount} loner={village.quotes?.loner ?? null} best={quotes?.best} cardSlot={selected !== null && <ResidentCardMaker model={village.model} index={selected} realNames={village.realNames} loner={village.quotes?.loner === selected} getShot={() => snapshot(three.current, 1.3)} />} />}
              {sheetOpen && tab === "share" && !viewer && <SharePanel model={village.model} positions={village.positions} realNames={village.realNames} getShot={() => snapshot(three.current)} />}
            </div>
          </div>
        </>
      )}

      {stage === "landing" && (
        <div style={{ position: "absolute", zIndex: 30, top: 12, right: 12, display: "flex", gap: 6 }}>
          {/* 일부러 <Link> 가 아니라 <a>: 문서를 새로 받아야 마을 CSP 가 섬 화면에 남지 않는다 (csp.ts) */}
          <a href="/island" style={btn()}>
            🏝️ 모모의 섬
          </a>
        </div>
      )}

      {paste && (
        <PasteSheet
          onClose={() => setPaste(false)}
          onDone={(text) => {
            setPaste(false);
            void run({ text });
          }}
        />
      )}
      {privacy && <PrivacySheet onClose={() => setPrivacy(false)} />}
    </div>
  );
}
