// 'AI 마을 이야기' — 브라우저와 개발 서버가 같이 쓰는 부분 (다른 앱 모듈에 기대지 않는다 → vite.config 에서도 불러온다).
export const STORY_SYSTEM = `너는 단톡방 관계 마을의 이야기꾼이야. 아래 JSON은 한 단톡방의 대화 습관과 서로 답장한 통계야(대화 원문은 없어).
규칙:
- 주민은 {주민1} 같은 자리표시자로만 불러. 진짜 이름을 지어내지 마.
- 좋은 쪽으로만 말해. 순위로 깎아내리거나, 연애·갈등·비밀을 추측하지 마.
- 숫자는 JSON에 있는 것만 써.
- '티격태격 찐친'은 친해서 장난으로 막말하는 사이야. 욕설·비속어는 절대 쓰지 말고 귀엽게 표현해.
- 한국어 반말, 따뜻하고 짧게.
- relations 는 입력 relations 와 같은 순서·같은 개수, residents 는 입력 residents 와 같은 순서·같은 개수로 써.
JSON 하나만 출력해: {"intro": "마을 소개 2문장", "relations": ["관계 하나당 1문장"], "residents": ["주민 한 명당 1문장"]}`;

/** 기본 모델 (VILLAGE_STORY_MODEL 로 바꿀 수 있다) — 2026-11-24 사용자 결정으로 Sonnet 5.5 (말투 흉내는 충분하고 Opus 의 절반 값) */
export const STORY_MODEL_DEFAULT = "claude-sonnet-5-5";

/** 1M 토큰당 달러 (claude-api 스킬 가격표, 2026-11-03 기준) — 화면에 대략적인 비용을 보여 주는 데만 쓴다 */
export const STORY_PRICES: Record<string, { input: number; output: number }> = {
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
};
/** 원/달러 가정값 (확인한 환율 아님) */
export const KRW_PER_USD = 1400;

export function storyCostKrw(model: string, inputTokens: number, outputTokens: number): number | null {
  const p = STORY_PRICES[model];
  if (!p) return null;
  return ((inputTokens * p.input + outputTokens * p.output) / 1e6) * KRW_PER_USD;
}

export interface VillageStory {
  intro: string;
  relations: string[];
  residents: string[];
}

/**
 * 개발 서버가 받은 요청 검사: storyPayload 가 만든 모양(숫자 통계·자리표시자)만 통과시킨다.
 * 엉뚱한 글(대화 원문 등)을 실어 보내거나, 이 통로를 아무 프롬프트나 보내는 데 쓰지 못하게.
 */
export function validateStoryRequest(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const user = (body as { user?: unknown }).user;
  if (typeof user !== "string" || user.length > 12000) return null;
  let d: unknown;
  try {
    d = JSON.parse(user);
  } catch {
    return null;
  }
  if (!d || typeof d !== "object") return null;
  const x = d as Record<string, unknown>;
  const keys = Object.keys(x).sort().join(",");
  if (keys !== "bonds,relations,residents,village") return null;
  const residents = x.residents;
  if (!Array.isArray(residents) || residents.length < 1 || residents.length > 16) return null;
  const idOk = (v: unknown) => typeof v === "string" && /^주민\d{1,2}$/.test(v);
  if (!residents.every((r) => r && typeof r === "object" && idOk((r as Record<string, unknown>).id))) return null;
  if (!Array.isArray(x.bonds) || x.bonds.length > 12) return null;
  if (!Array.isArray(x.relations) || x.relations.length > 20) return null;
  // 글자로 된 값은 짧은 라벨뿐이어야 한다 (종 이름·습관·관계 라벨·분위기)
  const strings: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "string") strings.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(d);
  if (strings.some((s) => s.length > 16)) return null;
  return user;
}

/** 모델 답 → 이야기. JSON 이 아니거나 모양이 다르면 null */
export function parseStory(text: string, counts?: { relations: number; residents: number }): VillageStory | null {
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
  const x = d as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const list = (v: unknown, n: number) => (Array.isArray(v) ? v.slice(0, n).map((s) => str(s, 220)) : []);
  const intro = str(x.intro, 400);
  const relations = list(x.relations, counts?.relations ?? 20);
  const residents = list(x.residents, counts?.residents ?? 16);
  if (!intro) return null;
  return { intro, relations, residents };
}
