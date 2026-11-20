// 'AI 마을 이야기' (선택 기능, 동의 후에만) — Claude API 로 보낼 내용과 받은 답 검사.
// 원칙: 대화 원문을 보내지 않는다(B안). 이름도 '주민1…'로 바꿔 보내고, 답이 오면 기기 안에서 진짜 이름으로 되돌린다.
// 브라우저(보낼 내용 만들기·답 채우기)와 개발 서버(server/villageStory.ts, 보낼 내용·답 검사)가 같이 쓴다.
import type { VillageModel } from "./analyze";
import { RELATION, SPECIES, VIBE } from "./copy";
import { STORY_SYSTEM } from "./storyShared";

export { KRW_PER_USD, STORY_MODEL_DEFAULT, STORY_PRICES, STORY_SYSTEM, parseStory, storyCostKrw, validateStoryRequest, type VillageStory } from "./storyShared";

/** B안: 숫자 통계만 (이름은 자리표시자) */
export function storyPayload(m: VillageModel): { system: string; user: string } {
  const id = (i: number) => `주민${i + 1}`;
  const data = {
    village: { vibe: VIBE[m.vibe].name, messages: m.stats.messages, days: m.stats.days, laughPct: m.stats.laughPct, nightPct: m.stats.nightPct, perDay: m.stats.perDay },
    residents: m.residents.map((r, i) => ({
      id: id(i),
      species: SPECIES[r.role].name,
      trait: SPECIES[r.role].trait,
      second: r.second ? SPECIES[r.second].trait : null,
      share: r.share,
      quickPct: r.nums.quickPct,
      laughPct: r.nums.laughPct,
      nightPct: r.nums.nightPct,
      questionPct: r.nums.questionPct,
    })),
    bonds: m.bonds.slice(0, 12).map((b) => ({ a: id(b.a), b: id(b.b), w: b.w, ex: b.ex })),
    relations: m.relations.map((r) => ({ label: RELATION[r.kind].title, a: id(r.a), b: id(r.b), value: r.value, value2: r.value2 ?? null })),
  };
  return { system: STORY_SYSTEM, user: JSON.stringify(data) };
}

/** 받침 있을 때 / 없을 때 조사 짝 — 모델은 '주민1'에 맞춰 조사를 붙이니, 진짜 이름에 맞게 다시 고른다 */
const JOSA: [string, string][] = [
  ["이랑", "랑"],
  ["이에요", "예요"],
  ["이야", "야"],
  ["이고", "고"],
  ["이며", "며"],
  ["으로", "로"],
  ["은", "는"],
  ["이", "가"],
  ["을", "를"],
  ["과", "와"],
  ["아", "야"],
];
const JOSA_RE = new RegExp(`\\{주민(\\d{1,2})\\}(${JOSA.flat().sort((a, b) => b.length - a.length).join("|")})?`, "g");

/** 마지막 글자의 받침: 0 = 없음(가린 이름·영문 포함), 8 = ㄹ, 그 밖의 양수 = 있음 */
function batchim(word: string): number {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c < 11172 ? c % 28 : 0;
}

/**
 * 답에 들어 있는 자리표시자를 기기 안에서 진짜(또는 가린) 이름으로 바꾸고, 뒤 조사를 받침에 맞춘다
 * (민지+과 → 민지와, 서연+는 → 서연은). 큰 숫자엔 쉼표를 넣는다 (203387 → 203,387).
 */
export function fillNames(text: string, names: string[]): string {
  const filled = text.replace(JOSA_RE, (all, n: string, josa: string | undefined) => {
    const name = names[Number(n) - 1];
    if (name === undefined) return all;
    if (!josa) return name;
    const pair = JOSA.find(([w, wo]) => w === josa || wo === josa);
    if (!pair) return name + josa;
    const b = batchim(name);
    // '으로/로'는 ㄹ 받침 뒤에서도 '로'
    const withB = pair[0] === "으로" ? b > 0 && b !== 8 : b > 0;
    return name + (withB ? pair[0] : pair[1]);
  });
  return filled.replace(/(\d{4,})(?!\d|년|\.\d)/g, (n) => Number(n).toLocaleString("ko-KR"));
}

