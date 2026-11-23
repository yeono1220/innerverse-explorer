// '말투 복제' — 개발 서버에 Claude API 키가 연결돼 있을 때만 보인다(프로덕션엔 통로가 없어 안 보임).
// 친구들이 실제로 한 짧은 말 일부가 외부 AI 로 가는 유일한 기능이라, 보내기 전에 무엇을·누구에게 보내는지 그대로 보여 주고 따로 동의를 받는다.
// 받은 대사는 이 화면 메모리에만 두고(닫으면 사라짐), 마을에서는 '🤖 ○○ 말투'로 표시한다. 공유 링크·이미지 카드에는 넣지 않는다.
import { useMemo, useState } from "react";
import type { VillageModel } from "./analyze";
import { REASON, useStoryStatus } from "./aiStatus";
import { SPECIES, fmt } from "./copy";
import { fillNames, storyCostKrw } from "./llmPayload";
import { personaPayload, toPersonaBank, type PersonaBank, type PersonaReply } from "./personaPayload";
import { pairKey, type QuoteBank } from "./quotes";
import { C, btn } from "./ui";
import { Modal } from "./VillagePanels";

export function AiPersona({ model, quotes, names, bank, onBank }: { model: VillageModel; quotes: QuoteBank; names: string[]; bank: PersonaBank | null; onBank: (b: PersonaBank) => void }) {
  const status = useStoryStatus();
  const [open, setOpen] = useState<"consent" | "result" | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const user = useMemo(() => personaPayload(model, quotes), [model, quotes]);
  const pretty = useMemo(() => JSON.stringify(JSON.parse(user), null, 1), [user]);
  const samples = useMemo(() => (JSON.parse(user) as { residents: { samples: string[] }[] }).residents.reduce((s, r) => s + r.samples.length, 0), [user]);

  if (!status?.configured) return null; // 연결 안내는 'AI 마을 이야기' 쪽에서 보여 준다

  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/__village/persona", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user }) });
      const j = (await r.json()) as { ok: boolean; reason?: string; detail?: string; reply?: PersonaReply; model?: string; usage?: { input: number; output: number } };
      if (j.ok && j.reply && j.model && j.usage) {
        onBank(toPersonaBank(j.reply, model, { model: j.model, usage: j.usage }));
        setOpen("result");
      } else setErr((REASON[j.reason ?? ""] ?? "API 오류") + (j.detail ? ` (${j.detail})` : ""));
    } catch {
      setErr("개발 서버에 닿지 않았어요.");
    } finally {
      setBusy(false);
    }
  };

  const cost = bank ? storyCostKrw(bank.model, bank.usage.input, bank.usage.output) : null;
  const fill = (t: string) => fillNames(t, names);

  return (
    <>
      <button style={{ ...btn(!!bank), width: "100%", marginTop: 8 }} onClick={() => setOpen(bank ? "result" : "consent")}>
        🤖 {bank ? "말투 복제 결과 보기" : "말투 복제하기 — 주민이 그 사람 말투로 말해요"}
      </button>
      {open === "consent" && (
        <Modal title="🤖 말투 복제 — 보내기 전에 꼭 확인" onClose={() => setOpen(null)} wide>
          <div style={{ fontSize: 13, lineHeight: 1.65 }}>
            <div style={{ background: "#3a2030", border: "1px solid #ff8fab55", borderRadius: 10, padding: "8px 10px", marginBottom: 8 }}>
              ⚠️ <b>친구들이 실제로 한 짧은 말이 외부 AI로 가요.</b> 이 마을에서 대화 내용이 기기 밖으로 나가는 유일한 기능이에요. 방 친구들에게 먼저 물어봐 주세요.
            </div>
            <div>
              <b>받는 곳</b>: Anthropic(미국) · Claude API · 모델 <code>{status.model}</code>
            </div>
            <div>
              <b>보내는 것</b>: 주민마다 이 기기에서 골라 둔 짧은 실제 말 최대 20개(모두 {fmt(samples)}개 · 전화번호·주소·링크·민감한 말·선정적인 말·욕이 든 말은 이미 뺐어요), 말투 요약(말끝·웃음·이모지·말버릇 낱말), 관계마다 실제 주고받기 최대 2개. 이름은 <b>‘주민1, 주민2…’</b>로 바꿔요.
            </div>
            <div>
              <b>안 보내는 것</b>: 나머지 대화 전체, 진짜 이름, 방 이름, 메시지 시각.
            </div>
            <div>
              <b>받는 것</b>: 그 사람 말투로 AI가 <b>새로 지은</b> 대사. 마을에서는 <b>‘🤖 ○○ 말투’</b>로 표시돼요(그 사람이 한 말이 아니에요). 욕·선정적인 말 없이 <b>말투만</b> 따라 해요. 이 화면에만 있다가 닫으면 사라지고, 공유 링크·이미지 카드에는 안 들어가요.
            </div>
            <div>
              <b>비용</b>: 보통 한 번에 ₩200~600쯤(모델이 생각하는 양에 따라 달라요). API 쪽 보관은 Anthropic 정책을 따라요.
            </div>
            <details style={{ marginTop: 8 }}>
              <summary style={{ cursor: "pointer", color: C.gold }}>보낼 내용 그대로 보기 ({fmt(user.length)}자)</summary>
              <pre style={{ maxHeight: 220, overflow: "auto", background: "#120f26", border: `1px solid ${C.line}`, borderRadius: 10, padding: 10, fontSize: 11, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{pretty}</pre>
            </details>
            {err && <div style={{ color: "#ffb3c7", marginTop: 8 }}>{err}</div>}
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button style={{ ...btn(true), flex: 1, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={send}>
                {busy ? "말투 익히는 중… (1분쯤)" : "동의하고 보내기"}
              </button>
              <button style={btn()} onClick={() => setOpen(null)}>
                취소
              </button>
            </div>
          </div>
        </Modal>
      )}
      {open === "result" && bank && (
        <Modal title="🤖 말투 복제 — 마을에 풀어 놨어요" onClose={() => setOpen(null)} wide>
          <div style={{ fontSize: 13, lineHeight: 1.6 }}>
            <div style={{ color: C.sub, marginBottom: 8 }}>말풍선 아래에 ‘🤖 ○○ 말투’가 붙은 말은 AI가 그 사람 말투로 지은 말이에요. 주민을 눌러서 콕 찔러 보세요.</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 6 }}>
              {model.residents.map((r, i) => {
                const l = bank.lines[i];
                const ex = [l?.idle[0], l?.poke[0]].filter((t): t is string => !!t);
                return ex.length ? (
                  <div key={i} style={{ background: C.soft, borderRadius: 10, padding: "7px 10px", fontSize: 12.5 }}>
                    <b>
                      {SPECIES[r.role].icon} {names[i]}
                    </b>
                    {ex.map((t) => (
                      <div key={t} style={{ color: C.text }}>
                        “{fill(t)}”
                      </div>
                    ))}
                  </div>
                ) : null;
              })}
            </div>
            {model.relations.slice(0, 3).map((rel, k) => {
              const d = bank.pairs[pairKey(rel.kind, rel.a, rel.b)]?.[0];
              return d ? (
                <div key={k} style={{ background: C.soft, borderRadius: 10, padding: "7px 10px", marginTop: 6, fontSize: 12.5 }}>
                  {d.map((l, j) => (
                    <div key={j}>
                      <b>{names[l.who]}</b> {fill(l.text)}
                    </div>
                  ))}
                </div>
              ) : null;
            })}
            <div style={{ fontSize: 11.5, color: C.sub, marginTop: 10 }}>
              Claude {bank.model} · 입력 {fmt(bank.usage.input)}토큰 · 출력 {fmt(bank.usage.output)}토큰
              {cost !== null ? ` · 약 ₩${cost < 10 ? cost.toFixed(1) : fmt(cost)} (₩1,400/$ 가정)` : ""}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
