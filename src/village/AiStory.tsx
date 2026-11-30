// 'AI 마을 이야기' — Claude 통로(개발 서버 또는 Vercel 서버 함수)에 API 키가 연결돼 있을 때만 버튼이 보인다. 키가 없으면 배포판에서는 조용히 숨고, 개발 서버에서만 '연결 전' 안내를 보인다.
// 보내기 전에 무엇을·누구에게 보내는지 그대로 보여 주고 동의를 받는다. 받은 이야기는 이 화면에만 두고 저장하지 않는다.
import { useMemo, useState } from "react";
import { REASON, useStoryStatus } from "./aiStatus";
import type { VillageModel } from "./analyze";
import { RELATION, SPECIES, fmt } from "./copy";
import { fillNames, storyCostKrw, storyPayload, type VillageStory } from "./llmPayload";
import { C, btn } from "./ui";
import { Modal } from "./VillagePanels";

interface Result {
  story: VillageStory;
  model: string;
  usage: { input: number; output: number };
}

export function AiStory({ model, names }: { model: VillageModel; names: string[] }) {
  const status = useStoryStatus();
  const [open, setOpen] = useState<"consent" | "result" | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const payload = useMemo(() => storyPayload(model), [model]);
  const pretty = useMemo(() => JSON.stringify(JSON.parse(payload.user), null, 1), [payload]);

  if (!status) return null;
  if (!status.configured) {
    if (!import.meta.env.DEV) return null; // 배포판: 키가 없으면 지금처럼 조용히 숨긴다
    return (
      <div style={{ fontSize: 11.5, color: C.sub, marginTop: 8, lineHeight: 1.5 }}>
        ✨ AI 마을 이야기: 연결 전 — {!status.sdk ? "SDK 설치 필요(npm install -D @anthropic-ai/sdk)" : ""}
        {!status.sdk && !status.key ? " · " : ""}
        {!status.key ? ".env.local 에 ANTHROPIC_API_KEY 필요" : ""}
      </div>
    );
  }

  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/__village/story", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user: payload.user }) });
      const j = (await r.json()) as { ok: boolean; reason?: string; detail?: string } & Partial<Result>;
      if (j.ok && j.story && j.model && j.usage) {
        setResult({ story: j.story, model: j.model, usage: j.usage });
        setOpen("result");
      } else setErr(REASON[j.reason ?? ""] ?? `API 오류${j.detail ? `: ${j.detail}` : ""}`);
    } catch {
      setErr("서버에 닿지 않았어요.");
    } finally {
      setBusy(false);
    }
  };

  const cost = result ? storyCostKrw(result.model, result.usage.input, result.usage.output) : null;

  return (
    <>
      <button style={{ ...btn(), width: "100%", marginTop: 8 }} onClick={() => (result ? setOpen("result") : setOpen("consent"))}>
        ✨ {result ? "AI 마을 이야기 다시 보기" : "AI 마을 이야기 받기"}
      </button>
      {open === "consent" && (
        <Modal title="AI 마을 이야기 — 보내기 전에 확인" onClose={() => setOpen(null)} wide>
          <div style={{ fontSize: 13, lineHeight: 1.65 }}>
            <div>
              <b>받는 곳</b>: Anthropic(미국) · Claude API · 모델 <code>{status.model}</code>
            </div>
            <div>
              <b>보내는 것</b>: 아래 숫자 통계만요. 주민 이름은 <b>‘주민1, 주민2…’</b>로 바꿔 보내고, 이야기가 돌아오면 이 화면에서 진짜 이름으로 되돌려요.
            </div>
            <div>
              <b>안 보내는 것</b>: 대화 원문, 진짜 이름, 방 이름, 메시지 시각.
            </div>
            <div>
              <b>쓰임</b>: 이 마을 이야기 한 번 쓰기. 받은 이야기는 이 화면에만 있고 저장하지 않아요. (API 쪽 보관은 Anthropic 정책을 따라요)
            </div>
            <details style={{ marginTop: 8 }}>
              <summary style={{ cursor: "pointer", color: C.gold }}>보낼 내용 그대로 보기 ({fmt(payload.user.length)}자)</summary>
              <pre style={{ maxHeight: 200, overflow: "auto", background: "#120f26", border: `1px solid ${C.line}`, borderRadius: 10, padding: 10, fontSize: 11, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{pretty}</pre>
            </details>
            {err && <div style={{ color: "#ffb3c7", marginTop: 8 }}>{err}</div>}
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button style={{ ...btn(true), flex: 1, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={send}>
                {busy ? "이야기 쓰는 중…" : "동의하고 보내기"}
              </button>
              <button style={btn()} onClick={() => setOpen(null)}>
                취소
              </button>
            </div>
          </div>
        </Modal>
      )}
      {open === "result" && result && (
        <Modal title="✨ AI 마을 이야기" onClose={() => setOpen(null)} wide>
          <div style={{ fontSize: 14, lineHeight: 1.7 }}>
            <p style={{ margin: "0 0 10px" }}>{fillNames(result.story.intro, names)}</p>
            {model.relations.map((r, i) =>
              result.story.relations[i] ? (
                <div key={`r${i}`} style={{ background: C.soft, borderRadius: 10, padding: "7px 10px", marginBottom: 6, fontSize: 13 }}>
                  <b>
                    {RELATION[r.kind].icon} {RELATION[r.kind].title}
                  </b>{" "}
                  {fillNames(result.story.relations[i], names)}
                </div>
              ) : null,
            )}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 6, marginTop: 8 }}>
              {model.residents.map((r, i) =>
                result.story.residents[i] ? (
                  <div key={`p${i}`} style={{ background: C.soft, borderRadius: 10, padding: "7px 10px", fontSize: 12.5 }}>
                    <b>
                      {SPECIES[r.role].icon} {names[i]}
                    </b>
                    <div style={{ color: C.sub }}>{fillNames(result.story.residents[i], names)}</div>
                  </div>
                ) : null,
              )}
            </div>
            <div style={{ fontSize: 11.5, color: C.sub, marginTop: 10 }}>
              Claude {result.model} · 입력 {fmt(result.usage.input)}토큰 · 출력 {fmt(result.usage.output)}토큰
              {cost !== null ? ` · 약 ₩${cost < 10 ? cost.toFixed(1) : fmt(cost)} (₩1,400/$ 가정)` : ""}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
