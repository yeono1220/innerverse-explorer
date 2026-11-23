// '말투 복제' (선택 기능, 동의 후에만) — 브라우저 쪽: 보낼 내용 만들기, 받은 대사를 마을에 쓸 모양으로 바꾸기.
// 보낼 내용은 이 기기에서 이미 가드레일을 통과해 골라 둔 말(QuoteBank)에서만 만든다 — 대화 원문 전체는 이미 메모리에 없다.
// 진짜 이름은 '주민N'으로 바꿔 보내고, 받은 대사의 {주민N}은 화면에 띄울 때 이 기기 안에서 이름으로 되돌린다.
import { nameVariants, type VillageModel } from "./analyze";
import { RELATION, SPECIES } from "./copy";
import { PERSONA_LIMITS, PERSONA_SITUATIONS, type PersonaReply, type PersonaSituation } from "./personaShared";
import { pairKey, toneOnly, type QuoteBank } from "./quotes";

export { PERSONA_COUNTS, PERSONA_SITUATIONS, PERSONA_SYSTEM, parsePersona, validatePersonaRequest, type PersonaReply, type PersonaSituation } from "./personaShared";

const id = (i: number) => `주민${i + 1}`;

/**
 * 글 속 주민 이름을 {주민N}으로 바꾼다. 앞 글자가 한글이면 다른 낱말의 일부라 두는데(예: '하루' 이름 ↔ '오늘하루'),
 * 옛 사파리 때문에 lookbehind 정규식 없이 직접 훑는다.
 */
export function maskResidentNames(text: string, names: string[]): string {
  const variants = names.map((nm, j) => ({ j, vs: nameVariants(nm).sort((a, b) => b.length - a.length) }));
  let out = text;
  for (const { j, vs } of variants) {
    for (const v of vs) {
      let low = out.toLowerCase();
      let from = 0;
      for (;;) {
        const at = low.indexOf(v, from);
        if (at < 0) break;
        const prev = at > 0 ? out.charCodeAt(at - 1) : 0;
        const inWord = (prev >= 0xac00 && prev <= 0xd7a3) || (prev >= 97 && prev <= 122) || (prev >= 65 && prev <= 90);
        if (inWord) {
          from = at + v.length;
          continue;
        }
        const tag = `{${id(j)}}`;
        out = out.slice(0, at) + tag + out.slice(at + v.length);
        low = out.toLowerCase();
        from = at + tag.length;
      }
    }
  }
  return out;
}

/** 보낼 내용: 주민마다 고른 실제 말 최대 20개 + 말투 카드, 관계마다 실제 주고받기 최대 2개 */
export function personaPayload(m: VillageModel, q: QuoteBank): string {
  const names = m.residents.map((r) => r.name);
  // 욕·거친 막말·선정적·민감한 말은 보내지 않는다 — 말투만 배우게
  const fit = (t: string) => {
    if (!toneOnly(t)) return null;
    const masked = maskResidentNames(t, names);
    return masked.length <= PERSONA_LIMITS.sampleLen ? masked : null;
  };
  const n = Math.min(m.residents.length, PERSONA_LIMITS.residents);
  const residents = m.residents.slice(0, n).map((r, i) => {
    const said = new Set<string>();
    const add = (t: string | undefined) => {
      const f = t ? fit(t) : null;
      if (f && said.size < PERSONA_LIMITS.samples) said.add(f);
    };
    // 점수 높은 순: 빵 터진 말·매운 말·입버릇 → 질문 → 혼잣말 → 웃음 → 대화 연 말·닫은 말 → 주고받기에서 한 말
    q.idle[i]?.forEach((l) => add(l.text));
    q.asks[i]?.slice(0, 4).forEach((l) => add(l.text));
    q.alone[i]?.flat().slice(0, 4).forEach(add);
    q.laughs[i]?.slice(0, 2).forEach(add);
    q.openers[i]?.slice(0, 2).forEach(add);
    q.closers[i]?.slice(0, 2).forEach(add);
    for (const [key, xs] of Object.entries(q.pairs)) {
      const [ka, kb] = key.slice(key.indexOf(":") + 1).split(">").map(Number); // pairKey = kind:a>b
      for (const ex of xs) {
        const other = ex.first === ka ? kb : ka;
        ex.lines.forEach((t, k) => (k % 2 === 0 ? ex.first : other) === i && add(t));
      }
    }
    const st = q.style[i];
    return {
      id: id(i),
      species: SPECIES[r.role].name,
      samples: [...said],
      style: {
        endings: (st?.endings ?? []).slice(0, PERSONA_LIMITS.endings).map(([e, p]) => `${e} ${p}%`),
        laugh: st && st.laughPct > 0 ? `웃음 ${st.laughPct}% · ㅋ ${st.laughLen}개쯤 · ㅎ ${st.laughHa}%` : "웃음 거의 안 씀",
        emojiPct: st?.emojiPct ?? 0,
        avgLen: st?.avgLen ?? 0,
        words: (st?.words ?? []).slice(0, PERSONA_LIMITS.words),
      },
    };
  });
  const relations = m.relations
    .slice(0, PERSONA_LIMITS.relations)
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => r.a < n && r.b < n)
    .map(({ r, i }) => {
      const exs = q.pairs[pairKey(r.kind, r.a, r.b)] ?? [];
      const examples = exs
        .slice(0, PERSONA_LIMITS.examples)
        .map((ex) => {
          const other = ex.first === r.a ? r.b : r.a;
          return ex.lines.slice(0, PERSONA_LIMITS.exampleLines).map((t, k) => ({ who: id(k % 2 === 0 ? ex.first : other), text: fit(t) }));
        })
        .filter((ex) => ex.every((l) => l.text))
        .map((ex) => ex.map((l) => ({ who: l.who, text: l.text as string })));
      return { i, label: RELATION[r.kind].title, a: id(r.a), b: id(r.b), examples };
    });
  return JSON.stringify({ residents, relations });
}

/** 마을에서 쓸 AI 대사 (이 기기 메모리에만) */
export interface PersonaBank {
  /** 주민 번호 → 상황별 대사 ({주민N} 은 띄울 때 이름으로) */
  lines: Record<PersonaSituation, string[]>[];
  /** pairKey(관계) → 대화 (who = 주민 번호) */
  pairs: Record<string, { who: number; text: string }[][]>;
  model: string;
  usage: { input: number; output: number };
}

/** 받은 대사 → 마을 대사. 화면에 띄우는 말이니 실제 대사와 같은 가드레일을 한 번 더 거친다 */
export function toPersonaBank(reply: PersonaReply, m: VillageModel, meta: { model: string; usage: { input: number; output: number } }): PersonaBank {
  const guard = (t: string) => {
    const c = toneOnly(t);
    return c && !/^\{주민\d{1,2}\}$/.test(c) ? c : null;
  };
  const lines = m.residents.map((_, i) => {
    const got = reply.residents[id(i)];
    const out = {} as Record<PersonaSituation, string[]>;
    for (const s of PERSONA_SITUATIONS) out[s] = (got?.[s] ?? []).map(guard).filter((t): t is string => !!t);
    return out;
  });
  const pairs: PersonaBank["pairs"] = {};
  for (const p of reply.pairs) {
    const r = m.relations[p.i];
    if (!r) continue;
    const dialog = p.lines
      .map((l) => {
        const who = Number(l.who.slice(2)) - 1;
        const text = guard(l.text);
        return text && (who === r.a || who === r.b) ? { who, text } : null;
      })
      .filter((l): l is { who: number; text: string } => !!l);
    if (dialog.length >= 2 && new Set(dialog.map((l) => l.who)).size === 2) (pairs[pairKey(r.kind, r.a, r.b)] ??= []).push(dialog);
  }
  return { lines, pairs, ...meta };
}
