// 관계 마을 화면 조각들: 첫 화면 · 분석 연출 · 이야기 카드 · 관계 목록 · 주민 도감 · 공유 · 개인정보 · 잠금 화면.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { VillageModel } from "./analyze";
import { qlineShort, type QLine } from "./quotes";
import { C, FONT, btn, panel, type StoryCard } from "./ui";
import { ACCESSORY_NAME, RELATION, SPECIES, VIBE, fmt, maskName, periodText, relationLine, relationWho, residentFacts, villageName } from "./copy";

// ───────── 첫 화면 (시작하기: 1. 이름 → 2. 톡 파일) ─────────
interface LandingProps {
  narrow: boolean;
  onFiles: (f: File[]) => void;
  onSample: () => void;
  onPaste: () => void;
  onPrivacy: () => void;
  error: string | null;
  /** 단톡방에서 쓰는 내 이름 — 마을이 생기면 내 생명체부터 보여 준다 */
  name: string;
  onName: (v: string) => void;
  /** 말투 복제 통로가 있나 (개발 서버 또는 Vercel 서버 함수 + API 키). 없으면 체크 칸을 숨긴다 */
  personaAvailable: boolean;
  personaOn: boolean;
  onPersona: (v: boolean) => void;
}

export function Landing({ narrow, onFiles, onSample, onPaste, onPrivacy, error, name, onName, personaAvailable, personaOn, onPersona }: LandingProps) {
  const input = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [guide, setGuide] = useState(false);
  const [drag, setDrag] = useState(false);
  const [nudge, setNudge] = useState(false);
  const ready = name.trim().length > 0;
  const pick = () => {
    if (!ready) {
      setNudge(true);
      nameRef.current?.focus();
      return;
    }
    input.current?.click();
  };
  const sending = personaAvailable && personaOn;
  const step = (done: boolean): React.CSSProperties => ({ width: 22, height: 22, borderRadius: 99, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800, flex: "0 0 auto", background: done ? C.gold : C.purple, color: "#1a1533" });
  return (
    <div
      style={{ position: "absolute", zIndex: 30, inset: 0, display: "flex", alignItems: narrow ? "flex-end" : "center", justifyContent: "center", padding: 16, pointerEvents: "none" }}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        if (!e.dataTransfer.files.length) return;
        if (!ready) {
          setNudge(true);
          nameRef.current?.focus();
          return;
        }
        onFiles([...e.dataTransfer.files]);
      }}
    >
      <div style={{ ...panel, width: "100%", maxWidth: 440, padding: narrow ? 18 : 24, pointerEvents: "auto", borderColor: drag ? C.gold : C.line, maxHeight: "calc(100% - 24px)", overflowY: "auto" }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 2, color: C.purple }}>INNERVERSE · 관계 마을</div>
        <h1 style={{ fontSize: narrow ? 24 : 28, lineHeight: 1.3, margin: "8px 0 6px", fontWeight: 800 }}>
          대화만 주면,
          <br />
          우리만의 마을이 생겨요
        </h1>
        <p style={{ fontSize: 13.5, color: C.sub, lineHeight: 1.6, margin: 0 }}>단톡방 친구들이 한 명씩 생명체가 되고, 친한 사이일수록 집이 가까워져요. 너는 무슨 생명체일까?</p>

        <label htmlFor="village-my-name" style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 18, fontSize: 14.5, fontWeight: 800 }}>
          <span style={step(ready)}>{ready ? "✓" : "1"}</span>
          이름을 입력하세요
        </label>
        <input
          id="village-my-name"
          ref={nameRef}
          value={name}
          maxLength={20}
          autoComplete="off"
          placeholder="단톡방에서 쓰는 내 이름 (예: 민지)"
          onChange={(e) => {
            onName(e.target.value);
            setNudge(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") pick();
          }}
          style={{ width: "100%", boxSizing: "border-box", marginTop: 8, background: "#120f26", color: C.text, border: `1px solid ${nudge ? C.gold : C.line}`, borderRadius: 12, padding: "12px 13px", fontSize: 15, fontFamily: "inherit", outline: "none" }}
        />
        {nudge && <div style={{ fontSize: 12, color: C.gold, marginTop: 4 }}>이름을 먼저 적어 주세요. 마을에서 내 생명체를 먼저 보여 드려요.</div>}

        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 16, fontSize: 14.5, fontWeight: 800, opacity: ready ? 1 : 0.55 }}>
          <span style={step(false)}>2</span>
          톡 파일을 주세요
        </div>
        <button style={{ ...btn(true), width: "100%", marginTop: 8, padding: "13px 16px", fontSize: 15.5, opacity: ready ? 1 : 0.55 }} onClick={pick}>
          📂 카톡 대화 파일 올리기
        </button>
        <input
          ref={input}
          type="file"
          accept=".txt,.csv,.zip,text/plain,text/csv,application/zip"
          multiple
          style={{ display: "none" }}
          onChange={(e) => {
            const fs = e.target.files ? [...e.target.files] : [];
            e.target.value = "";
            if (fs.length) onFiles(fs);
          }}
        />
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <button style={{ ...btn(), flex: 1 }} onClick={onSample}>
            👀 예시 마을 보기
          </button>
          <button style={{ ...btn(), flex: 1 }} onClick={onPaste}>
            📋 붙여넣기
          </button>
        </div>

        {personaAvailable && (
          <label style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 12, fontSize: 13, lineHeight: 1.5, background: "#241c40", border: `1px solid ${C.line}`, borderRadius: 12, padding: "10px 12px", cursor: "pointer" }}>
            <input type="checkbox" checked={personaOn} onChange={(e) => onPersona(e.target.checked)} style={{ marginTop: 3 }} />
            <span>
              🤖 <b>말투 복제</b> — 주민이 그 사람 말투로 말해요. 마을이 생기면 짧은 실제 말 일부(이름은 ‘주민1’로 바꿈, 욕·선정적인 말·개인정보는 뺌)가 Claude API로 가요.
            </span>
          </label>
        )}
        {error && <div style={{ marginTop: 12, fontSize: 13, lineHeight: 1.5, background: "#3a1d2e", border: "1px solid #7a3a5a", borderRadius: 12, padding: "9px 11px" }}>{error}</div>}
        <button onClick={onPrivacy} style={{ marginTop: 8, width: "100%", textAlign: "left", background: "#1b2a24", border: "1px solid #2f5a48", color: "#bff0d8", borderRadius: 12, padding: "10px 12px", fontSize: 13, lineHeight: 1.5, cursor: "pointer", fontFamily: "inherit" }}>
          🔒 {sending ? <b>분석은 이 기기 안에서 하고, 원문은 저장하지 않아요.</b> : <b>대화는 이 기기 밖으로 나가지 않아요.</b>} {sending ? "말투 복제를 끄면 아무것도 밖으로 나가지 않아요." : "분석은 전부 브라우저 안에서 하고, 원문은 저장하지 않아요."} <u>개인정보·암호화 정책</u>
        </button>
        <button onClick={() => setGuide((v) => !v)} style={{ marginTop: 10, background: "none", border: "none", color: C.sub, fontSize: 13, cursor: "pointer", padding: 0, fontFamily: "inherit" }}>
          {guide ? "▾" : "▸"} 카톡 대화 내보내는 법
        </button>
        {guide && (
          <ul style={{ fontSize: 12.5, color: C.sub, lineHeight: 1.65, margin: "6px 0 0", paddingLeft: 18 }}>
            <li>
              <b style={{ color: C.text }}>휴대폰</b>: 대화방 오른쪽 위 메뉴(≡) → 설정(⚙) → <b>대화 내용 내보내기</b> → 텍스트만 보내기 → 파일로 저장한 뒤 여기서 고르기
            </li>
            <li>
              <b style={{ color: C.text }}>PC</b>: 대화방 메뉴 → <b>대화 내용 → 내보내기</b> (윈도우는 .txt, 맥은 .csv)
            </li>
            <li>메뉴 이름은 카카오톡 버전마다 조금 달라요. 여러 파일(-1, -2…)로 나뉘었으면 한꺼번에 고르면 돼요. zip도 괜찮아요.</li>
          </ul>
        )}
      </div>
    </div>
  );
}

// ───────── 붙여넣기 ─────────
export function PasteSheet({ onDone, onClose }: { onDone: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState("");
  return (
    <Modal onClose={onClose} title="대화 붙여넣기">
      <p style={{ fontSize: 13, color: C.sub, margin: "0 0 8px", lineHeight: 1.5 }}>내보낸 대화 파일의 내용을 그대로 붙여넣어 주세요. 여기서도 기기 밖으로 보내지 않아요.</p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={10} placeholder={"[민지] [오후 2:15] 이번 주 토요일 시간 돼?\n[준호] [오후 2:16] 나 돼!"} style={{ width: "100%", boxSizing: "border-box", background: "#120f26", color: C.text, border: `1px solid ${C.line}`, borderRadius: 12, padding: 10, fontSize: 13, fontFamily: "inherit", resize: "vertical" }} />
      <button style={{ ...btn(true), width: "100%", marginTop: 8 }} disabled={!text.trim()} onClick={() => onDone(text)}>
        마을 짓기
      </button>
    </Modal>
  );
}

// ───────── 분석 연출 ─────────
export function Analyzing({ lines, step }: { lines: string[]; step: number }) {
  return (
    <div style={{ position: "absolute", zIndex: 35, inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(13,11,28,0.72)", padding: 16 }}>
      <div style={{ ...panel, width: "100%", maxWidth: 380, padding: 22 }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 2, color: C.purple }}>마을을 짓는 중</div>
        <div style={{ height: 6, background: C.soft, borderRadius: 99, margin: "12px 0 14px", overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${Math.min(100, ((step + 1) / lines.length) * 100)}%`, background: `linear-gradient(90deg, ${C.purple}, ${C.gold})`, transition: "width .5s" }} />
        </div>
        {lines.map((l, i) => (
          <div key={l} style={{ fontSize: 14, lineHeight: 1.55, padding: "3px 0", color: i <= step ? C.text : "#5d5690", transition: "color .3s" }}>
            {i < step ? "✓ " : i === step ? "… " : "· "}
            {l}
          </div>
        ))}
        <div style={{ fontSize: 11.5, color: C.sub, marginTop: 12 }}>🔒 이 화면의 계산은 모두 이 기기 안에서 이루어져요.</div>
      </div>
    </div>
  );
}

// ───────── 이야기 카드 ─────────
export function StoryPanel({ model, names, card, index, total, onPrev, onNext, onShare, viewer, onCta, hideTitle, aloneCount }: { model: VillageModel; names: string[]; card: StoryCard; index: number; total: number; onPrev: () => void; onNext: () => void; onShare: () => void; viewer: boolean; onCta: () => void; hideTitle: boolean; aloneCount?: number[] }) {
  let body: React.ReactNode = null;
  if (card.kind === "intro") {
    body = (
      <>
        <div style={kicker}>마을이 생겼어요</div>
        <div style={big}>{villageName(model, hideTitle)}</div>
        <div style={{ fontSize: 13.5, color: C.sub, lineHeight: 1.6 }}>
          주민 {model.residents.length}명{model.others ? ` (+이웃 ${model.others}명)` : ""} · 대화 {fmt(model.stats.messages)}개 · 대화한 날 {fmt(model.stats.days)}일
          <br />
          {periodText(model)} · 광장엔 <b style={{ color: C.gold }}>{VIBE[model.vibe].name}</b> — {VIBE[model.vibe].line}
          {model.bots.length > 0 && (
            <>
              <br />
              🕹️ 광장 오락기: {model.bots.map((b) => (hideTitle ? maskName(b) : b)).join(", ")} — 봇은 주민이 아니라 오락기가 됐어요
            </>
          )}
        </div>
      </>
    );
  } else if (card.kind === "rel") {
    const r = model.relations[card.i];
    if (r) {
      body = (
        <>
          <div style={kicker}>
            {RELATION[r.kind].icon} {RELATION[r.kind].title}
          </div>
          <div style={big}>{relationWho(r, names)}</div>
          <div style={{ fontSize: 14, color: C.text, lineHeight: 1.6 }}>{relationLine(r, names)}</div>
        </>
      );
    }
  } else if (card.kind === "loner") {
    body = (
      <>
        <div style={kicker}>🦗 혼잣말 장인</div>
        <div style={big}>{names[card.i]}</div>
        <div style={{ fontSize: 14, color: C.text, lineHeight: 1.6 }}>
          아무도 답 안 했는데 혼자 이어 말한 순간이 {fmt(aloneCount?.[card.i] ?? 0)}번. 답이 없어도 꿋꿋해요 — 지금 섬 가장자리에서 그때 한 말을 다시 중얼거리는 중.
        </div>
      </>
    );
  } else if (card.kind === "dex") {
    body = (
      <>
        <div style={kicker}>주민 도감</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 6, marginTop: 6, maxHeight: 150, overflowY: "auto" }}>
          {model.residents.map((r, i) => (
            <div key={i} style={{ background: C.soft, borderRadius: 10, padding: "6px 8px", fontSize: 12.5, lineHeight: 1.35 }}>
              <b>
                {SPECIES[r.role].icon} {names[i]}
              </b>
              <div style={{ color: C.sub, fontSize: 11.5 }}>{SPECIES[r.role].name}</div>
            </div>
          ))}
        </div>
      </>
    );
  } else {
    body = viewer ? (
      <>
        <div style={kicker}>우리 방도 만들어 볼까요?</div>
        <div style={{ fontSize: 14, color: C.text, lineHeight: 1.6 }}>카톡 대화만 올리면 3초 만에 우리 마을이 생겨요. 대화는 기기 밖으로 나가지 않아요.</div>
        <button style={{ ...btn(true), marginTop: 10, width: "100%" }} onClick={onCta}>
          🏡 우리 방도 마을 만들기
        </button>
      </>
    ) : (
      <>
        <div style={kicker}>친구들에게 보여 줄까요?</div>
        <div style={{ fontSize: 14, color: C.text, lineHeight: 1.6 }}>이미지 카드(인스타 피드·스토리)나 링크 하나로 마을을 보낼 수 있어요. 방 밖으로 퍼지는 게 걱정되면 암호를 건 비밀 링크도 있어요. 대화 원문은 들어가지 않아요.</div>
        <button style={{ ...btn(true), marginTop: 10, width: "100%" }} onClick={onShare}>
          📤 공유하기
        </button>
      </>
    );
  }
  return (
    <div>
      <div style={{ minHeight: 112 }}>{body}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
        <button style={{ ...btn(), opacity: index === 0 ? 0.4 : 1 }} disabled={index === 0} onClick={onPrev} aria-label="이전">
          ‹
        </button>
        <div style={{ flex: 1, display: "flex", justifyContent: "center", gap: 5 }}>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} style={{ width: i === index ? 16 : 6, height: 6, borderRadius: 99, background: i === index ? C.gold : "#4a4380", transition: "width .3s" }} />
          ))}
        </div>
        <button style={{ ...btn(index < total - 1), opacity: index === total - 1 ? 0.4 : 1 }} disabled={index === total - 1} onClick={onNext} aria-label="다음">
          다음 ›
        </button>
      </div>
    </div>
  );
}

const kicker: React.CSSProperties = { fontSize: 12.5, fontWeight: 800, color: C.gold, letterSpacing: 0.5 };
const big: React.CSSProperties = { fontSize: 22, fontWeight: 800, margin: "4px 0 6px", lineHeight: 1.3 };

// ───────── 관계 목록 ─────────
export function RelationsList({ model, names, onPick }: { model: VillageModel; names: string[]; onPick: (i: number) => void }) {
  if (!model.relations.length) return <div style={{ fontSize: 13, color: C.sub }}>대화가 조금 더 쌓이면 관계 라벨이 생겨요.</div>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 230, overflowY: "auto" }}>
      {model.relations.map((r, i) => (
        <button key={i} onClick={() => onPick(i)} style={{ textAlign: "left", background: C.soft, border: `1px solid ${C.line}`, borderRadius: 12, padding: "9px 11px", color: C.text, cursor: "pointer", fontFamily: "inherit" }}>
          <div style={{ fontSize: 13.5, fontWeight: 800 }}>
            {RELATION[r.kind].icon} {RELATION[r.kind].title} <span style={{ color: C.sub, fontWeight: 600 }}>· {relationWho(r, names)}</span>
          </div>
          <div style={{ fontSize: 12.5, color: C.sub, marginTop: 2, lineHeight: 1.5 }}>{relationLine(r, names)}</div>
        </button>
      ))}
    </div>
  );
}

// ───────── 주민 도감 ─────────
export function ResidentsGrid({ model, names, selected, onPick, aloneCount, loner, best, cardSlot }: { model: VillageModel; names: string[]; selected: number | null; onPick: (i: number) => void; aloneCount?: number[]; loner?: number | null; best?: QLine[][] | null; cardSlot?: React.ReactNode }) {
  const sel = selected !== null ? model.residents[selected] : null;
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(104px, 1fr))", gap: 6, maxHeight: sel ? 104 : 220, overflowY: "auto" }}>
        {model.residents.map((r, i) => (
          <button key={i} onClick={() => onPick(i)} style={{ textAlign: "left", background: selected === i ? "#3a3170" : C.soft, border: `1px solid ${selected === i ? C.purple : C.line}`, borderRadius: 10, padding: "6px 8px", color: C.text, cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, lineHeight: 1.35 }}>
            <b>
              {SPECIES[r.role].icon} {names[i]}
            </b>
            <div style={{ color: C.sub, fontSize: 11.5 }}>{SPECIES[r.role].name}</div>
          </button>
        ))}
      </div>
      {sel && selected !== null && (
        <div style={{ marginTop: 8, background: C.soft, borderRadius: 12, padding: "10px 12px", fontSize: 13, lineHeight: 1.55 }}>
          <div style={{ fontWeight: 800 }}>
            {SPECIES[sel.role].icon} {names[selected]} · {SPECIES[sel.role].name}
          </div>
          <div style={{ color: C.gold, fontSize: 12.5 }}>
            {SPECIES[sel.role].tag} — {SPECIES[sel.role].desc}
          </div>
          {sel.second && (
            <div style={{ color: C.sub, fontSize: 12.5 }}>
              소품 {ACCESSORY_NAME[sel.second]}: {SPECIES[sel.second].trait}도 잘해요
            </div>
          )}
          <ul style={{ margin: "4px 0 0", paddingLeft: 18, color: C.sub, fontSize: 12.5 }}>
            {[...residentFacts(model, selected, names), ...(aloneCount?.[selected] ? [`${loner === selected ? "🦗 혼잣말 장인 · " : ""}아무도 답 안 한 혼잣말 ${fmt(aloneCount[selected])}번`] : [])].map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          {!!best?.[selected]?.length && (
            <div style={{ marginTop: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: C.gold }}>💬 명대사</div>
              {best[selected].map((l) => (
                <div key={l.text} style={{ fontSize: 12.5, color: C.text, marginTop: 2, lineHeight: 1.45 }}>
                  “{l.text}” <span style={{ color: C.sub, fontSize: 11 }}>{qlineShort(l)}</span>
                </div>
              ))}
            </div>
          )}
          {cardSlot}
        </div>
      )}
    </div>
  );
}

// ───────── 공용 모달 ─────────
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  // 문서 맨 위에 띄운다: 아래 패널(backdrop-filter)이 안에 든 창을 패널 크기에 가두기 때문 — 동의 창은 화면 전체로 읽혀야 한다
  return createPortal(
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(8,6,20,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 60, color: C.text, fontFamily: FONT }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title} style={{ ...panel, width: "100%", maxWidth: wide ? 640 : 460, maxHeight: "calc(100% - 32px)", overflowY: "auto", padding: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <b style={{ fontSize: 16 }}>{title}</b>
          <button onClick={onClose} aria-label="닫기" style={{ background: "none", border: "none", color: C.sub, fontSize: 18, cursor: "pointer" }}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

// ───────── 잠금 화면 (비밀 링크) ─────────
export function LockScreen({ onOpen, busy, error }: { onOpen: (pass: string) => void; busy: boolean; error: string | null }) {
  const [pass, setPass] = useState("");
  return (
    <div style={{ position: "absolute", zIndex: 30, inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (pass.trim()) onOpen(pass.trim());
        }}
        style={{ ...panel, width: "100%", maxWidth: 400, padding: 22 }}
      >
        <div style={{ fontSize: 34 }}>🔒</div>
        <div style={{ fontSize: 20, fontWeight: 800, margin: "6px 0 4px" }}>비밀 마을이 도착했어요</div>
        <p style={{ fontSize: 13.5, color: C.sub, lineHeight: 1.6, margin: "0 0 12px" }}>보낸 친구에게 받은 암호를 넣으면 열려요. 암호는 이 기기 안에서만 쓰이고 어디에도 보내지 않아요.</p>
        <input value={pass} onChange={(e) => setPass(e.target.value)} placeholder="예: 수박-고래-달빛-연필-37" autoFocus autoComplete="off" style={{ width: "100%", boxSizing: "border-box", background: "#120f26", color: C.text, border: `1px solid ${C.line}`, borderRadius: 12, padding: "11px 12px", fontSize: 15, fontFamily: "inherit" }} />
        {error && <div style={{ color: "#ffb3c7", fontSize: 13, marginTop: 8 }}>{error}</div>}
        <button type="submit" disabled={busy || !pass.trim()} style={{ ...btn(true), width: "100%", marginTop: 10, opacity: busy ? 0.6 : 1 }}>
          {busy ? "여는 중…" : "마을 열기"}
        </button>
      </form>
    </div>
  );
}

// ───────── 개인정보·암호화 정책 (앱 안 요약본 — 전문은 저장소 VILLAGE_PRIVACY.md) ─────────
export function PrivacySheet({ onClose }: { onClose: () => void }) {
  const items = useMemo(
    () => [
      ["무엇을 읽나요", "고른 카톡 대화 파일의 보낸 사람·시각·메시지 종류. 메시지 내용은 웃음(ㅋㅋ)·질문(?)·이름 부르기 같은 패턴을 세는 데만 쓰고, 문장 자체는 결과에 남기지 않아요."],
      ["실제로 한 말을 보여 주나요", "이 기기에서 만든 마을에서는 주민이 그 사람이 실제로 했던 짧은 말로 말해요. 아무 말이나 가져오지 않고, 다들 빵 터진 말·매운 말·그 사람 입버릇·둘의 케미가 보이는 주고받기만 골라요. 전화번호·이메일·링크·계좌 같은 긴 숫자·주소가 든 말과 건강·이별·돈 같은 민감한 말은 빼고, 선정적인 말도 빼고, 센 욕은 (삐-)로 가려요. 이 대사는 이 화면에서만 보이고 공유 링크·이미지 카드에는 들어가지 않아요. 말투 복제를 켰을 때만 그중 일부가 Claude API로 가요."],
      ["어디서 처리하나요", "전부 지금 이 브라우저 안에서요. 대화 파일은 우리 서버나 다른 회사(AI 포함)로 전송되지 않아요. 분석 중 네트워크 요청이 없다는 걸 개발자 도구에서 직접 확인할 수 있어요(페이지를 열 때 가는 익명 방문 집계 한 번은 빼고요 — 아래 참고)."],
      ["방문 수를 세나요", "네, 몇 명이 다녀갔는지만 세요(Vercel Web Analytics). 가는 것은 페이지 주소·어디서 왔는지·국가·브라우저 종류 같은 익명 기록이고, 쿠키는 쓰지 않아요. 대화 내용·이름은 애초에 주소에 없고, 공유 링크의 # 뒤(마을 데이터)는 떼고 보내요. 주소에 남는 표시는 ?s=share(공유로 들어왔다는 뜻) 하나뿐이에요."],
      ["얼마나 보관하나요", "보관하지 않아요. 원문 전체는 분석이 끝나면 메모리에서 버리고, 대사로 쓸 짧은 말 몇십 개만 화면을 열어 둔 동안 메모리에 둬요. 화면을 닫으면 모두 사라지고, 기기 저장소·쿠키에도 남기지 않아요."],
      ["공유하면 무엇이 담기나요", "주민 이름·방 이름·생명체 종류·관계 라벨·숫자 통계(메시지 수, 답장 시간 등)만요. 대화 원문·메시지 시각·전화번호는 담기지 않아요. 이미지 카드는 기본으로 이름을 가리고, 공개 링크는 이름이 보이는 게 기본이에요(가리기를 켜면 첫 글자만 남아요)."],
      ["비밀 링크는 어떻게 잠그나요", "암호에서 PBKDF2-SHA256(60만 번)으로 열쇠를 만들고 AES-256-GCM으로 잠가요. 잠긴 데이터는 링크의 # 뒤에만 있고, 브라우저는 # 뒤를 서버에 보내지 않아요. 열쇠·암호는 어디에도 저장하지 않아서 우리도 열 수 없어요."],
      ["솔직한 한계", "공개 링크는 받은 사람 누구나 열 수 있어요(이름이 보이는 링크라면 그 이름도요). 비밀 링크도 링크와 암호를 둘 다 가진 사람은 열 수 있고, 받은 사람이 다시 퍼뜨리거나 캡처하는 건 막을 수 없어요. 서버가 없어서 보낸 링크를 회수할 수도 없어요. 짧은 암호는 시간을 들이면 풀릴 수 있으니 자동 암호(낱말 4개+숫자)를 쓰고, 링크와 암호는 따로 보내 주세요."],
      ["다른 사람의 대화예요", "단톡방엔 친구들의 이야기도 들어 있어요. 마을을 공유하기 전에 방 친구들에게 먼저 물어봐 주세요. 결과는 좋은 쪽으로만 말하고, 누군가를 깎아내리는 순위는 만들지 않아요."],
      ["AI(외부 API)를 쓰나요", "기본으로는 쓰지 않아요. 선택 기능 두 개만 Anthropic(미국)의 Claude API 로 가요: 시작 화면의 '🤖 말투 복제' 체크 칸을 켜 두면 마을이 생길 때 주민마다 가드레일을 통과한 짧은 실제 말 최대 20개와 말투 요약이, 이야기 탭의 '✨ AI 마을 이야기'는 동의 창에서 누르면 숫자 통계만 가요. 둘 다 이름은 '주민1'로 바꿔 보내고, 보낼 내용을 그대로 보여 준 뒤에만 보내요. 체크를 끄고 버튼을 누르지 않으면 아무것도 밖으로 나가지 않아요."],
    ],
    [],
  );
  return (
    <Modal title="개인정보·암호화 정책" onClose={onClose} wide>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {items.map(([h, t]) => (
          <div key={h} style={{ background: C.soft, borderRadius: 12, padding: "9px 12px" }}>
            <div style={{ fontSize: 13.5, fontWeight: 800 }}>{h}</div>
            <div style={{ fontSize: 13, color: C.sub, lineHeight: 1.6, marginTop: 2 }}>{t}</div>
          </div>
        ))}
        <div style={{ fontSize: 11.5, color: C.sub }}>시행일 2026-11-15 · 관계 마을(시안) 기준. 정식 출시 전에 법률 검토를 거쳐 확정해요.</div>
      </div>
    </Modal>
  );
}
