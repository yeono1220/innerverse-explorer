// '말투 복제' (선택 기능, 동의 후에만) — 브라우저와 개발 서버가 같이 쓰는 부분.
// 다른 앱 모듈에 기대지 않는다 (vite.config 에서도 불러오니까).
// 보내는 것: 주민마다 가드레일을 통과한 짧은 실제 말 최대 20개 + 말투 카드(말끝·웃음·이모지·말버릇) + 관계별 실제 주고받기 최대 2개. 이름은 '주민N'.
// 받는 것: 그 사람 말투로 AI 가 새로 지은 상황별 대사 + 관계 대화. 이 기기 화면에만 두고, 공유 링크·이미지 카드·AI 이야기에는 넣지 않는다.

/** 상황별로 받을 대사 수 */
export const PERSONA_COUNTS = { idle: 8, night: 3, meet: 3, alone: 3, poke: 4 } as const;
export type PersonaSituation = keyof typeof PERSONA_COUNTS;
export const PERSONA_SITUATIONS = Object.keys(PERSONA_COUNTS) as PersonaSituation[];

export const PERSONA_LIMITS = { residents: 12, samples: 20, sampleLen: 40, relations: 10, examples: 2, exampleLines: 3, words: 6, endings: 5 } as const;

export const PERSONA_SYSTEM = `너는 단톡방 친구들의 말투를 그대로 흉내 내는 성대모사 작가야.
한 단톡방 사람들을 3D 마을 주민으로 만든 앱에서, 주민이 '진짜 그 사람이 된 것처럼' 말하게 하려고 해.
입력 JSON:
- residents[]: id(주민1…), species(마을에서 맡은 성격), samples(그 사람이 실제로 보낸 짧은 카톡들), style(말끝 비율·웃음 길이·ㅎ 비율·이모지 비율·평균 길이·말버릇 낱말)
- relations[]: i, label(관계), a, b, examples(두 사람이 실제로 주고받은 카톡)

할 일: 주민마다, 그 사람이 실제로 보낼 법한 카톡 한 줄을 상황별로 새로 써.
- idle: 마을을 돌아다니며 혼잣말 ${PERSONA_COUNTS.idle}개
- night: 새벽에 혼자 깨어 있을 때 ${PERSONA_COUNTS.night}개
- meet: 친한 친구 집에 놀러 가서 처음 하는 말 ${PERSONA_COUNTS.meet}개
- alone: 섬 가장자리에 혼자 앉아 있을 때 (아무도 안 들어 줌) ${PERSONA_COUNTS.alone}개
- poke: 누가 갑자기 자기를 콕 찔렀을 때 반응 ${PERSONA_COUNTS.poke}개
그리고 relations 마다 두 사람이 주고받는 3~4줄 대화(pairs). 그 관계가 보이게: 티격태격이면 장난스럽게 받아치기, 맞장구면 신나게 맞장구, 단짝이면 편하게. examples 의 리듬을 따라.

가장 중요한 것 — 그 사람이 쓴 것처럼:
- 말끝(~임 ~노 ~ㅇㅇ ~듯 등), 맞춤법(틀린 맞춤법·줄임말·초성 그대로), 웃음 길이(ㅋ 개수)와 ㅋ/ㅎ, 이모지 습관, 띄어쓰기, 문장 길이를 samples 와 style 에 맞춰.
- 표준어로 다듬지 마. 설명·해설·따옴표·이모지 남발 없이 카톡 한 줄 그대로. 한 줄 30자 안쪽.
- samples 를 그대로 베끼지 말고 새 말을 지어. 말버릇 낱말은 써도 돼.
지킬 것:
- 다른 주민은 {주민2}처럼 자리표시자로만 불러. 진짜 이름·지명·학교·회사를 지어내지 마.
- 그 사람 삶에 대한 사실(직업·연애·가족·건강·돈·사건)을 지어내지 마. 민감한 이야기, 혐오, 성적이거나 선정적인 말은 쓰지 마.
- 욕·비속어·"(삐-)"·상대를 깎아내리는 막말은 아예 쓰지 마. 따라 할 것은 말투(말끝·웃음·줄임말·맞춤법·이모지·리듬)뿐이야.
JSON 하나만 출력해:
{"residents":[{"id":"주민1","idle":[...],"night":[...],"meet":[...],"alone":[...],"poke":[...]}],"pairs":[{"i":0,"lines":[{"who":"주민1","text":"..."}]}]}
residents 는 입력과 같은 순서·같은 개수, pairs 는 입력 relations 마다 하나(i = 그 관계의 i).`;

const ID_RE = /^주민\d{1,2}$/;
/** 서버 쪽 마지막 안전망 (브라우저에서 이미 가드레일을 거친 말만 오지만, 이 통로로 개인정보가 새지 않게 한 번 더) */
const LEAK_RE = [/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/, /\d{2,4}[-\s.]\d{3,4}[-\s.]\d{4}/, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i, /https?:\/\/|www\./i, /\d{6}\s?-\s?[1-4]\d{6}/, /\d{7,}/];

const isStr = (v: unknown, max: number): v is string => typeof v === "string" && v.length > 0 && v.length <= max;
const keysAre = (o: object, keys: string) => Object.keys(o).sort().join(",") === keys;

/**
 * 개발 서버가 받은 요청 검사: personaPayload 가 만든 모양만 통과시킨다.
 * (대화 원문을 통째로 싣거나, 이 통로를 아무 프롬프트나 보내는 데 쓰지 못하게)
 */
export function validatePersonaRequest(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const user = (body as { user?: unknown }).user;
  if (typeof user !== "string" || user.length > 60000) return null;
  let d: unknown;
  try {
    d = JSON.parse(user);
  } catch {
    return null;
  }
  if (!d || typeof d !== "object" || !keysAre(d, "relations,residents")) return null;
  const { residents, relations } = d as { residents: unknown; relations: unknown };
  if (!Array.isArray(residents) || residents.length < 1 || residents.length > PERSONA_LIMITS.residents) return null;
  const ids = new Set<string>();
  for (const r of residents) {
    if (!r || typeof r !== "object" || !keysAre(r, "id,samples,species,style")) return null;
    const x = r as Record<string, unknown>;
    if (!isStr(x.id, 4) || !ID_RE.test(x.id) || ids.has(x.id)) return null;
    ids.add(x.id);
    if (!isStr(x.species, 16)) return null;
    if (!Array.isArray(x.samples) || x.samples.length > PERSONA_LIMITS.samples || !x.samples.every((s) => isStr(s, PERSONA_LIMITS.sampleLen))) return null;
    const st = x.style;
    if (!st || typeof st !== "object" || !keysAre(st, "avgLen,emojiPct,endings,laugh,words")) return null;
    const s = st as Record<string, unknown>;
    if (typeof s.avgLen !== "number" || typeof s.emojiPct !== "number" || !isStr(s.laugh, 30)) return null;
    if (!Array.isArray(s.endings) || s.endings.length > PERSONA_LIMITS.endings || !s.endings.every((e) => isStr(e, 10))) return null;
    if (!Array.isArray(s.words) || s.words.length > PERSONA_LIMITS.words || !s.words.every((w) => isStr(w, 8))) return null;
  }
  if (!Array.isArray(relations) || relations.length > PERSONA_LIMITS.relations) return null;
  for (const r of relations) {
    if (!r || typeof r !== "object" || !keysAre(r, "a,b,examples,i,label")) return null;
    const x = r as Record<string, unknown>;
    if (typeof x.i !== "number" || !isStr(x.label, 16) || !isStr(x.a, 4) || !isStr(x.b, 4) || !ids.has(x.a) || !ids.has(x.b)) return null;
    if (!Array.isArray(x.examples) || x.examples.length > PERSONA_LIMITS.examples) return null;
    for (const ex of x.examples) {
      if (!Array.isArray(ex) || ex.length < 2 || ex.length > PERSONA_LIMITS.exampleLines) return null;
      for (const l of ex) {
        if (!l || typeof l !== "object" || !keysAre(l, "text,who")) return null;
        const y = l as Record<string, unknown>;
        if (!isStr(y.who, 4) || (y.who !== x.a && y.who !== x.b) || !isStr(y.text, PERSONA_LIMITS.sampleLen)) return null;
      }
    }
  }
  // 글자로 된 값 전부: 개인정보 꼴이 있으면 통째로 거절
  const strings: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "string") strings.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(d);
  if (strings.some((s) => LEAK_RE.some((re) => re.test(s)))) return null;
  return user;
}

export interface PersonaReply {
  /** 주민 id → 상황별 대사 ({주민N} 자리표시자가 들어 있을 수 있음) */
  residents: Record<string, Record<PersonaSituation, string[]>>;
  /** 관계 i → 대화 */
  pairs: { i: number; lines: { who: string; text: string }[] }[];
}

/** 모델 답 → 대사. JSON 이 아니거나, 주민 절반 넘게 대사가 비면 null */
export function parsePersona(text: string, ids: string[], relCount: number): PersonaReply | null {
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  let d: unknown;
  try {
    d = JSON.parse(text.slice(a, b + 1));
  } catch {
    return null;
  }
  if (!d || typeof d !== "object") return null;
  const x = d as { residents?: unknown; pairs?: unknown };
  const clean = (v: unknown): string | null => {
    if (typeof v !== "string") return null;
    const t = v.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").trim();
    return t && t.length <= 40 && !/[\r\n]/.test(t) && !LEAK_RE.some((re) => re.test(t)) ? t : null;
  };
  const residents: PersonaReply["residents"] = {};
  const want = new Set(ids);
  if (Array.isArray(x.residents)) {
    for (const r of x.residents) {
      if (!r || typeof r !== "object") continue;
      const y = r as Record<string, unknown>;
      if (typeof y.id !== "string" || !want.has(y.id) || residents[y.id]) continue;
      const lines = {} as Record<PersonaSituation, string[]>;
      for (const s of PERSONA_SITUATIONS) {
        const arr = Array.isArray(y[s]) ? (y[s] as unknown[]) : [];
        lines[s] = [...new Set(arr.map(clean).filter((t): t is string => !!t))].slice(0, PERSONA_COUNTS[s] + 2);
      }
      residents[y.id] = lines;
    }
  }
  const filled = Object.values(residents).filter((l) => PERSONA_SITUATIONS.some((s) => l[s].length)).length;
  if (filled * 2 < ids.length) return null;
  const pairs: PersonaReply["pairs"] = [];
  if (Array.isArray(x.pairs)) {
    for (const p of x.pairs) {
      if (!p || typeof p !== "object") continue;
      const y = p as Record<string, unknown>;
      if (typeof y.i !== "number" || y.i < 0 || y.i >= relCount || !Array.isArray(y.lines)) continue;
      const lines = y.lines
        .map((l) => {
          if (!l || typeof l !== "object") return null;
          const z = l as Record<string, unknown>;
          const t = clean(z.text);
          return typeof z.who === "string" && want.has(z.who) && t ? { who: z.who, text: t } : null;
        })
        .filter((l): l is { who: string; text: string } => !!l)
        .slice(0, 5);
      if (lines.length >= 2 && !pairs.some((q) => q.i === y.i)) pairs.push({ i: y.i, lines });
    }
  }
  return { residents, pairs };
}
