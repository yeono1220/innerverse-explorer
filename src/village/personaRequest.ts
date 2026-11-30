// 말투 복제 요청 한 번 — 동의 창(AiPersona)과 시작 화면 자동 실행(VillagePage)이 같이 쓴다. 같은 도메인의 통로(/__village/persona: 개발 서버 또는 Vercel 서버 함수)로만 간다.
import type { VillageModel } from "./analyze";
import { REASON } from "./aiStatus";
import { personaPayload, toPersonaBank, type PersonaBank, type PersonaReply } from "./personaPayload";
import type { QuoteBank } from "./quotes";

/** 말투 복제 요청 한 번 (시작 화면에서 켜 두면 마을이 생기자마자 자동으로, 아니면 아래 동의 창에서) */
export async function requestPersona(model: VillageModel, quotes: QuoteBank): Promise<{ bank: PersonaBank } | { err: string }> {
  try {
    const r = await fetch("/__village/persona", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user: personaPayload(model, quotes) }) });
    const j = (await r.json()) as { ok: boolean; reason?: string; detail?: string; reply?: PersonaReply; model?: string; usage?: { input: number; output: number } };
    if (j.ok && j.reply && j.model && j.usage) return { bank: toPersonaBank(j.reply, model, { model: j.model, usage: j.usage }) };
    return { err: (REASON[j.reason ?? ""] ?? "API 오류") + (j.detail ? ` (${j.detail})` : "") };
  } catch {
    return { err: "서버에 닿지 않았어요." };
  }
}
