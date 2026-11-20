// 주민 성격 → 걸음걸이·버릇·혼잣말·특기, 그리고 두 주민이 만났을 때의 짧은 콩트.
// 대사는 웃기게, 하지만 누구를 깎아내리지 않게. 욕은 실제 낱말 대신 #$%!·(삐-)로만 보여 준다.
// React·three 의존 없음 (테스트 가능).
import type { RelKind, Resident, RoleId } from "./analyze";
import { jo } from "./copy";

/** 가만히 있을 때의 버릇 */
export type IdleAnim = "hop" | "flutter" | "sway" | "sit" | "scan" | "plod" | "bounce" | "float";

/** 종마다 특기 행동 */
export type Special = "monologue" | "laughfit" | "gather" | "owl" | "zoom" | "question" | "snap" | "scroll" | "nod" | "sparkle" | "call" | "goodnight" | "alone";

export interface Temper {
  /** 걷는 속도 배수 */
  speed: number;
  /** 이웃 집에 놀러 갈 마음 (가중치) */
  social: number;
  /** 혼잣말 빈도 (초당 확률) */
  chatty: number;
  /** 집 근처 서성이는 반경 */
  roam: number;
  idle: IdleAnim;
  special: Special;
  /** 특기를 부릴 마음 (가중치) */
  flair: number;
}

export const TEMPER: Record<RoleId, Temper> = {
  chatter: { speed: 1.1, social: 1.5, chatty: 0.2, roam: 0.28, idle: "flutter", special: "monologue", flair: 0.6 },
  laugher: { speed: 0.9, social: 1.0, chatty: 0.12, roam: 0.2, idle: "bounce", special: "laughfit", flair: 0.7 },
  starter: { speed: 1.25, social: 1.7, chatty: 0.08, roam: 0.35, idle: "hop", special: "gather", flair: 0.7 },
  nightowl: { speed: 0.9, social: 0.7, chatty: 0.05, roam: 0.14, idle: "sit", special: "owl", flair: 0.9 },
  replier: { speed: 1.9, social: 1.1, chatty: 0.06, roam: 0.35, idle: "hop", special: "zoom", flair: 0.8 },
  asker: { speed: 0.45, social: 0.9, chatty: 0.09, roam: 0.12, idle: "plod", special: "question", flair: 0.5 },
  sharer: { speed: 1.0, social: 1.0, chatty: 0.07, roam: 0.3, idle: "scan", special: "snap", flair: 0.9 },
  writer: { speed: 0.75, social: 0.7, chatty: 0.05, roam: 0.18, idle: "sway", special: "scroll", flair: 0.6 },
  listener: { speed: 0.7, social: 0.5, chatty: 0.025, roam: 0.1, idle: "sit", special: "nod", flair: 0.4 },
  emoji: { speed: 0.8, social: 1.0, chatty: 0.1, roam: 0.25, idle: "float", special: "sparkle", flair: 0.6 },
  caller: { speed: 0.9, social: 1.3, chatty: 0.09, roam: 0.2, idle: "bounce", special: "call", flair: 0.7 },
  closer: { speed: 0.55, social: 0.6, chatty: 0.05, roam: 0.12, idle: "plod", special: "goodnight", flair: 0.6 },
};

export type Pick = <T>(xs: readonly T[]) => T;

export interface LineCtx {
  r: Resident;
  /** 가장 가까운 이웃 이름 (없으면 null) */
  friend: string | null;
  /** 기기 현지 시각 (0~23) */
  hour: number;
  pick: Pick;
}

/** 부르는 말: 받침 있으면 '아', 없으면 '야' (서연아, 민지야) */
export const voc = (name: string) => jo(name, "아", "야");

const isNight = (h: number) => h >= 22 || h < 6;

/** 혼잣말 — 종의 버릇 + 실제 숫자 한 숟갈 */
export function idleLine(c: LineCtx): string {
  const { r, pick, friend } = c;
  const pct = (x: number) => `${Math.round(x)}%`;
  switch (r.role) {
    case "chatter":
      return pick(["근데 있잖아~", "아 그거 알아??", "TMI 하나만 할게", `방 메시지 ${pct(r.share * 100)}가 나야 ㅎ`, "짹짹짹짹짹", "나 오늘 말 별로 안 했어 (거짓말)"]);
    case "laugher":
      return pick(["ㅋㅋㅋㅋㅋㅋㅋ", "아 배아파 ㅋㅋㅋ", "방금 뭐였어 ㅋㅋㅋ", "웃음 포자 살포 중 🍄", `내 말의 ${pct(r.nums.laughPct)}가 ㅋㅋ임`]);
    case "starter":
      return pick(["다들 뭐 해?", "심심한 사람 손 ✋", "여기 너무 조용한데?", "내가 또 먼저 말 건다…"]);
    case "nightowl":
      return isNight(c.hour) ? pick(["새벽 감성 충전 완료 🌙", "다들 안 자?", "이제 시작이지", `내 말의 ${pct(r.nums.nightPct)}가 새벽임`]) : pick(["Zzz…", "아직 낮이잖아…", "5분만 더…"]);
    case "replier":
      return pick(["읽자마자 답장 ⚡", "1초 컷", "답장 배달 왔습니다 📮", r.nums.quickPct >= 0 ? `답장 ${pct(r.nums.quickPct)} 1분 컷` : "답장 빛의 속도"]);
    case "asker":
      return pick(["근데 왜?", "그건 어디서 샀어?", "몇 시에 봐?", "??", "궁금한 거 하나만…"]);
    case "sharer":
      return pick(["찰칵 📸", "이 각도 좋다", "사진 올릴게~", "링크 보내줄게 🔗"]);
    case "writer":
      return pick(["(장문 작성 중…)", "그러니까 내 말은…", "3줄 요약: 못 함", "스크롤 주의 📜"]);
    case "listener":
      return pick(["…(듣는 중)", "음 그렇구나", "다 읽었어 ㅎㅎ", "나 여기 있어"]);
    case "emoji":
      return pick(["✨✨", "🥺👉👈", "👍👍👍", "😂😂"]);
    case "caller":
      return friend ? pick([`${voc(friend)}~!`, `${friend} 뭐 해?`, `보고 싶다 ${friend}!`]) : pick(["다들~!", "뭐 해?"]);
    case "closer":
      return pick(["다들 잘 자~ 🌙", "오늘도 수고했어", "그럼 이만…", "굿밤 💤"]);
  }
}

/** 둘이 만났을 때 움직임 (who: 0 = 먼저 말하는 쪽, 1 = 받는 쪽) */
export type Motion = "bonk" | "chase" | "hug" | "highfive" | "laughroll" | "shy" | "hopturn";

export interface Beat {
  who: 0 | 1;
  text: string;
  /** 시작 (초) */
  at: number;
  /** 말풍선 유지 (초) */
  dur: number;
}

export interface PairScript {
  beats: Beat[];
  moves: { kind: Motion; from: number; to: number; who?: 0 | 1 }[];
  length: number;
}

/** 방향이 있는 라벨은 a(말하는 쪽) → b(받는 쪽) 순서를 지켜야 콩트가 맞는다 */
export const DIRECTED_SCRIPT: ReadonlySet<RelKind> = new Set(["laugh", "answer", "name", "care", "first", "fast", "agree"]);

export function pairScript(kind: RelKind | null, a: string, b: string, pick: Pick): PairScript {
  switch (kind) {
    case "banter":
      return {
        beats: [
          { who: 0, at: 0, dur: 1.5, text: pick(["야 이 #$%야 ㅋㅋ", "너 나와 ㅋㅋㅋ", "아 진짜 (삐-) ㅋㅋ", "한 대 맞을래? ㅋㅋ"]) },
          { who: 1, at: 1.0, dur: 1.5, text: pick(["뭐 (삐-)(삐-)아 ㅋㅋ", "#$%&!! ㅋㅋㅋ", "너나 잘해 ㅋㅋ", "어쩔티비 ㅋㅋ"]) },
          { who: 0, at: 2.6, dur: 1.4, text: "거기 서!!" },
          { who: 1, at: 3.6, dur: 1.5, text: "ㅋㅋㅋ 못 잡지롱" },
          { who: 0, at: 5.8, dur: 1.5, text: pick(["헥헥… 다음에 보자", "…ㅋㅋ 비긴 걸로"]) },
        ],
        moves: [
          { kind: "bonk", from: 0.2, to: 1.3 },
          { kind: "chase", from: 2.6, to: 5.7 },
        ],
        length: 7.4,
      };
    case "agree":
      return {
        beats: [
          { who: 0, at: 0, dur: 1.6, text: pick(["근데 진짜 그거…", "아 오늘 날씨 미쳤다", "이번 주 너무 길지 않냐", "그 집 맛집이더라"]) },
          { who: 1, at: 1.0, dur: 1.5, text: pick(["ㄹㅇ 인정!!", "그니까!!", "ㅇㅈ ㅇㅈ", "맞아 맞아!!"]) },
          { who: 0, at: 2.5, dur: 1.2, text: "그치??" },
          { who: 1, at: 3.1, dur: 1.5, text: "완전!! 🙌" },
        ],
        moves: [
          { kind: "hopturn", from: 1.0, to: 2.4, who: 1 },
          { kind: "highfive", from: 3.1, to: 3.9 },
        ],
        length: 5.2,
      };
    case "bestie":
      return {
        beats: [
          { who: 0, at: 0, dur: 1.6, text: pick(["왔어? 💞", "나 왔다~", "보고 싶었지?"]) },
          { who: 1, at: 1.0, dur: 1.8, text: pick(["ㅎㅎ 당연하지", "오 내 단짝!", "기다렸잖아 💕"]) },
        ],
        moves: [{ kind: "hug", from: 1.0, to: 3.2 }],
        length: 4.4,
      };
    case "pingpong":
      return {
        beats: [
          { who: 0, at: 0, dur: 0.75, text: "ㅋㅋ" },
          { who: 1, at: 0.6, dur: 0.75, text: "ㅋㅋㅋ" },
          { who: 0, at: 1.2, dur: 0.75, text: "ㅋㅋㅋㅋ" },
          { who: 1, at: 1.8, dur: 0.75, text: "ㅋㅋㅋㅋㅋ" },
          { who: 0, at: 2.4, dur: 1.2, text: "아 뭐라는 거야 ㅋㅋ" },
        ],
        moves: [{ kind: "hopturn", from: 0, to: 2.4 }],
        length: 3.8,
      };
    case "laugh":
      return {
        beats: [
          { who: 0, at: 0, dur: 1.5, text: pick(["(아무 말 대잔치)", "내가 웃긴 얘기 해 줄까", "(드립 장전)"]) },
          { who: 1, at: 1.0, dur: 2.2, text: pick(["ㅋㅋㅋㅋㅋ 미쳤다", "아 배아파 ㅋㅋㅋㅋ", "ㅋㅋㅋㅋ 그만해"]) },
        ],
        moves: [{ kind: "laughroll", from: 1.0, to: 3.3, who: 1 }],
        length: 4,
      };
    case "answer":
      return {
        beats: [
          { who: 0, at: 0, dur: 1.6, text: pick(["근데 이거 어떻게 해??", "몇 시에 봐??", "그거 어디서 사?"]) },
          { who: 1, at: 1.1, dur: 1.7, text: pick(["내가 알려줌 ㅇㅇ", "7시! 늦지 마", "링크 보내줄게"]) },
        ],
        moves: [],
        length: 3.6,
      };
    case "night":
      return {
        beats: [
          { who: 0, at: 0, dur: 1.5, text: "아직 안 자?" },
          { who: 1, at: 1.0, dur: 1.8, text: pick(["새벽 3시가 제일 쌩쌩함 🦉", "잠은 죽어서 자는 거지", "라면 끓일까"]) },
        ],
        moves: [],
        length: 3.6,
      };
    case "name":
      return {
        beats: [
          { who: 0, at: 0, dur: 1.0, text: `${voc(b)}~!` },
          { who: 0, at: 0.9, dur: 1.0, text: `${voc(b)}~~!!` },
          { who: 1, at: 1.9, dur: 1.4, text: "왜 ㅋㅋ" },
        ],
        moves: [],
        length: 3.6,
      };
    case "hidden":
      return {
        beats: [
          { who: 0, at: 0, dur: 1.4, text: "(쑥스)" },
          { who: 1, at: 0.8, dur: 1.4, text: "(쑥스쑥스)" },
        ],
        moves: [{ kind: "shy", from: 0, to: 2.6 }],
        length: 3,
      };
    case "care":
      return {
        beats: [
          { who: 0, at: 0, dur: 1.6, text: `이거 ${b} 줄라고 🎁` },
          { who: 1, at: 1.1, dur: 1.6, text: "헐 감동 🥹" },
        ],
        moves: [{ kind: "hug", from: 1.1, to: 2.6 }],
        length: 3.8,
      };
    case "first":
      return {
        beats: [
          { who: 0, at: 0, dur: 1.5, text: "내가 먼저 말 걸었다 ㅎ" },
          { who: 1, at: 1.0, dur: 1.5, text: "또 너야? ㅋㅋ" },
        ],
        moves: [],
        length: 3.3,
      };
    case "fast":
      return {
        beats: [
          { who: 0, at: 0, dur: 1.4, text: "답장 1초 컷 ⚡" },
          { who: 1, at: 1.0, dur: 1.6, text: "난 천천히 갈게…🐢" },
        ],
        moves: [],
        length: 3.3,
      };
    default:
      return {
        beats: [
          { who: 0, at: 0, dur: 1.4, text: pick(["놀러 왔어!", "뭐 해~?", "심심해서 왔지"]) },
          { who: 1, at: 0.9, dur: 1.4, text: pick(["어 왔네?", "들어와~", "ㅎㅇ"]) },
        ],
        moves: [],
        length: 3,
      };
  }
}

/** 특기: 혼자 하는 짧은 행동 (말 + 몇 초) */
export interface SoloAct {
  lines: { text: string; at: number; dur: number }[];
  length: number;
}

export function soloAct(c: LineCtx): SoloAct {
  const s = TEMPER[c.r.role].special;
  const { pick } = c;
  switch (s) {
    case "monologue":
      return { lines: [{ text: "근데 있잖아~", at: 0, dur: 1.2 }, { text: "아 그거 알아??", at: 1.2, dur: 1.2 }, { text: "아 맞다 그거 아니고…", at: 2.4, dur: 1.5 }], length: 4 };
    case "laughfit":
      return { lines: [{ text: "ㅋㅋㅋㅋㅋㅋㅋㅋ", at: 0, dur: 2.4 }], length: 2.6 };
    case "gather":
      return { lines: [{ text: "다들 광장으로~!", at: 0, dur: 2 }], length: 2.2 };
    case "owl":
      return isNight(c.hour) ? { lines: [{ text: "부엉~ 새벽 감성 🌙", at: 0, dur: 2 }], length: 2.2 } : { lines: [{ text: "Zzz…", at: 0, dur: 4.5 }], length: 5 };
    case "zoom":
      return { lines: [{ text: "광장 한 바퀴 ⚡", at: 0, dur: 1.6 }], length: 1.6 };
    case "question":
      return { lines: [{ text: "?", at: 0, dur: 0.8 }, { text: "??", at: 0.8, dur: 0.8 }, { text: "???", at: 1.6, dur: 1.2 }], length: 3 };
    case "snap":
      return { lines: [{ text: "찰칵 📸", at: 0.4, dur: 1.4 }], length: 2 };
    case "scroll":
      return { lines: [{ text: "(장문 작성 중…)", at: 0, dur: 2.2 }, { text: "…(전송 취소)", at: 2.3, dur: 1.4 }], length: 3.8 };
    case "nod":
      return { lines: [{ text: "…끄덕끄덕", at: 0, dur: 2 }], length: 2.4 };
    case "sparkle":
      return { lines: [{ text: pick(["✨🫧✨", "💖✨", "🌈"]), at: 0, dur: 2 }], length: 3 };
    case "call":
      return { lines: [{ text: c.friend ? `${voc(c.friend)}~~!!` : "누구 없어~?", at: 0, dur: 1.6 }], length: 1.8 };
    case "goodnight":
      return { lines: [{ text: "다들 잘 자~ 🌙", at: 0, dur: 2 }], length: 2.2 };
    case "alone":
      return { lines: [{ text: "…", at: 0, dur: 2 }], length: 2.4 };
  }
}

/** 말풍선 유지 시간: 긴 말일수록 조금 더 */
export const durOf = (text: string) => Math.min(3.2, Math.max(1.3, 1.2 + text.length * 0.07));

export interface RealLine {
  who: 0 | 1;
  text: string;
}

/**
 * 실제로 주고받은 말로 콩트를 짠다. 대사는 진짜 말, 움직임(박치기·추격·하이파이브…)은 그 관계 것을 대사 타이밍에 맞춰 붙인다.
 * 티격태격은 진짜 말이 끝난 뒤 추격전을 덧붙인다.
 */
export function realScript(kind: RelKind | null, real: RealLine[]): PairScript {
  let at = 0;
  const beats: Beat[] = real.map((l) => {
    const dur = durOf(l.text);
    const b: Beat = { who: l.who, text: l.text, at, dur };
    at += Math.max(0.95, dur * 0.8);
    return b;
  });
  const lastBeat = beats[beats.length - 1];
  const end = lastBeat ? lastBeat.at + lastBeat.dur : 1;
  const second = beats[1]?.at ?? 0.9;
  const moves: PairScript["moves"] = [];
  let length = end + 0.8;
  switch (kind) {
    case "banter":
      moves.push({ kind: "bonk", from: Math.max(0, second - 0.25), to: second + 0.9 });
      moves.push({ kind: "chase", from: end + 0.1, to: end + 3.1 });
      beats.push({ who: 0, text: "거기 서!!", at: end + 0.2, dur: 1.3 }, { who: 1, text: "ㅋㅋㅋㅋ", at: end + 1.4, dur: 1.4 });
      length = end + 3.8;
      break;
    case "agree":
      moves.push({ kind: "hopturn", from: second, to: second + 1.2, who: 1 });
      moves.push({ kind: "highfive", from: Math.max(second, end - 0.7), to: Math.max(second, end - 0.7) + 0.8 });
      break;
    case "bestie":
    case "care":
      moves.push({ kind: "hug", from: second, to: second + 2.2 });
      length = Math.max(length, second + 2.6);
      break;
    case "laugh":
      moves.push({ kind: "laughroll", from: second, to: second + 2.3, who: 1 });
      length = Math.max(length, second + 2.7);
      break;
    case "pingpong":
      moves.push({ kind: "hopturn", from: 0, to: end });
      break;
    case "hidden":
      moves.push({ kind: "shy", from: 0, to: end });
      break;
  }
  return { beats, moves, length };
}

/** 화면에 보이는 대사에 진짜 비속어가 섞이지 않았는지 (테스트용) */
export const PROFANITY_RE = /시발|씨발|병신|개새|새끼|지랄|좆|존나/;
