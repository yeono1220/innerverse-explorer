// 실제로 한 말 인용 — 아무 말이나 긁어 오지 않는다.
// '다들 빵 터진 말 · 매운 말 · 그 사람다운 말(입버릇·말버릇) · 둘의 케미가 보이는 주고받기'만 점수로 골라 쓴다.
// 이 기기 화면에서만 쓴다: VillageModel 과 따로 보관해서 공유 링크·이미지 카드·AI 요청에는 절대 들어가지 않는다.
//
// 점수 (말마다):
//  · 😂 웃김 — 그 말 뒤 2분 안에 다른 사람이 ㅋㅋㅋ·미쳤다·천재·레전드로 반응했나 (몇 명이, 얼마나 세게)
//  · 🌶️ 매움 — (삐-)·레전드/킹받/실화/개웃기네 같은 센 말·!!·늘인 말 (주고받기에서는 막말 받아치기도)
//  · 🎤 그 사람다움 — 그 사람만 쓰는 낱말(말버릇), 혼자 여러 번 한 같은 말(입버릇)
//  · 지루함 — ㅇㅇ·ㅇㅋ 같은 대답만 한 말은 빼고, 약속 잡기(몇 시·도착·어디야)·모두가 하는 흔한 말은 깎는다
//  · 케미(주고받기) — 바로 받아침, A→B→A 핑퐁, 남들이 빵 터짐, 상대 말을 받아서 되돌림, 매운 말 주고받기
// 가드레일 (하나라도 걸리면 그 말은 통째로 뺀다):
//  · 개인정보 — 전화번호·이메일·링크·긴 숫자(계좌·카드·인증번호)·단위 없는 4자리 이상 숫자·주민번호·주소·동호수·"계좌/비번" 같은 말
//  · 민감한 말 — 위기·건강·이별·돈·성적인 말 (웃자고 만든 마을에 올라오면 상처가 될 수 있는 말)
//  · 사진/이모티콘 자리표시, 봇 명령어, 여러 줄, 너무 긴 말
//  · 센 욕은 (삐-)
//  · 혼자 하는 대사로는 남에게 묻거나 부르는 말("너…?")·상대를 겨눈 막말은 쓰지 않는다 (맥락이 어색해지니까 — 막말은 주고받기에서만)
import { CRISIS_RE } from "@/lib/crisis";
import { makeRng } from "@/specimen/rng";
import { AGREE_RE, BANTER_RE, COMMAND_RE, LAUGH_RE, QUESTION_RE, nameVariants, type RelKind, type VillageModel } from "./analyze";
import type { ChatMsg } from "./parse";

/** 숫자가 있어야 걸리는 것 */
const PII_NUM: RegExp[] = [
  /01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/, // 휴대폰
  /\d{2,4}[-\s.]\d{3,4}[-\s.]\d{4}/, // 전화·카드 묶음
  /\d{6}\s?-\s?[1-4]\d{6}/, // 주민번호
  /\d{7,}/, // 긴 숫자: 계좌·카드·인증번호·주문번호
  /\d{4,}(?![\d,]*\s?(?:원|년|명|개|번째|위|등|%|만|천|억|km|kg|ml|초|분|시간|일|월|층|회|살|점|권|장|잔|병|평|칼로리|kcal))/i, // 단위 없는 4자리 이상 숫자 (도어락·PIN·인증번호일 수 있음)
  /[#*]\s?\d{3,}|\d{3,}\s?[#*]/, // 도어락 비번 꼴
  /\d+\s?동\s?\d+\s?호/, // 아파트 동호수
  /[가-힣]{1,8}(?:대로|로|길)\s?\d{1,4}(?:-\d{1,4})?(?=\s|$|,|번)/, // 도로명 주소
  /\d+\s?번지/,
];
/** 이메일·링크 (@ . : 가 있어야 걸림) */
const PII_NET: RegExp[] = [
  /[\w.+-]+@[\w-]+\.[a-z]{2,}/i, // 이메일
  /https?:\/\/|www\.|\.(?:com|net|kr|io|me|ly|gl|co)\b/i, // 링크
];
const PII_WORD = /계좌|카드\s?번호|비밀번호|비번|인증\s?번호|주민\s?번호|주소|우편번호|송금|입금|이체/;
const SENSITIVE = /힘들|우울|외로|슬퍼|슬프|울었|울어|눈물|아파|아프|병원|수술|입원|진단|약\s?먹|장례|돌아가셨|헤어졌|헤어짐|이별|차였|싸웠|섹스|야동|성관계|임신|낙태|빚|대출|월급|연봉|해고|잘렸|퇴사|이혼/;
/** 선정적인 말 — 실제 대사·말투 복제 모두에서 통째로 뺀다 */
const SEXUAL = /섹시|섹드립|ㅅㅅ|야사|야한|19금|자위|딸치|딸딸이|꼴[려리림린]|떡치|발정|노출|(?:^|[^a-z])av(?:[^a-z]|$)|ㅗㅜㅑ|가슴\s?(?:크|커|만지)|엉덩이\s?만지|벗겨|옷\s?벗|알몸|모텔/i;
const STRONG = /ㅅㅂ|ㅆㅂ|시발|씨발|씨바|씨빨|ㅂㅅ|ㅄ|병신|븅신|개새끼|개새|새끼|섀끼|ㄱㅅㄲ|지랄|ㅈㄹ|좆|존나|ㅈㄴ|졸라|🖕/g;
const PLACEHOLDER = /^(?:사진|동영상|이모티콘|파일|삭제된 메시지|메시지가 삭제|보이스톡|페이스톡|음성메시지|샵검색|\(이모티콘\))/;
/** 남에게 묻거나 부르는 말 — 혼자 하는 대사로는 어색 */
const ADDRESSING = /[?？]|^야[\s!~,]|(?:^|\s)(?:너|니|넌|너는|니가|네가|너도|너네|너희|님|쟤|걔)(?:\s|$|는|가|도|랑|한테|이|를)/;
/** 상대를 겨눈 막말 — 혼잣말로는 어색하니 주고받기(콩트)에서만 */
const TARGETED = /닥쳐|꺼져|맞을래|죽을래|패버린|또라이|ㄸㄹㅇ|돌았냐|미친놈|미친년|바보|멍청이|새끼|섀끼|ㄱㅅㄲ|병신|븅신|ㅂㅅ|ㅄ|🖕|(?:^|\s)ㅗ+(?:\s|$)/;

/** 화면에 띄워도 되는 말이면 (센 욕은 가려서) 돌려주고, 아니면 null */
export function cleanQuote(text: string, maxLen = 40): string | null {
  const t = text.trim();
  if (!t || t.length > maxLen || /[\r\n]/.test(t)) return null;
  if (PLACEHOLDER.test(t) || COMMAND_RE.test(t)) return null;
  if (/\d/.test(t) && PII_NUM.some((re) => re.test(t))) return null;
  if (/[@.:]/.test(t) && PII_NET.some((re) => re.test(t))) return null;
  if (PII_WORD.test(t)) return null;
  if (SENSITIVE.test(t) || SEXUAL.test(t) || CRISIS_RE.test(t)) return null;
  return t.replace(STRONG, "(삐-)");
}

/** 거친 막말 (말투 복제에서는 욕과 함께 통째로 뺀다 — 가벼운 '바보·멍청이' 장난은 둔다) */
const HARSH = /닥쳐|꺼져|맞을래|죽을래|죽여|패버린|또라이|ㄸㄹㅇ|돌았냐|미친놈|미친년|(?:^|\s)ㅗ+(?:\s|$)/;

/** 말투 복제용: 욕(가린 것 포함)·거친 막말이 없어야 통과. 말투(말끝·웃음·줄임말·이모지)만 따라 하게 한다 */
export function toneOnly(text: string): string | null {
  const c = cleanQuote(text);
  return c && !c.includes("(삐-)") && !HARSH.test(c) ? c : null;
}

// ───────── 점수 재료 ─────────
/** 대답만 한 말 — 혼자 하는 대사로는 지루하다 */
const ACK = /^(?:ㅇㅇ+|(?:ㅇㅋ)+|응+|웅+|어+|엉+|넹+|넵+|네+|예+|ㄴㄴ+|ㄱㄱ+|ㄱㄷ|ㅇㅎ+|아하+|오+|오케이|오키|ok|okay|ㅎㅇ+|ㅂㅂ+|ㅂㅇ|ㅃㅇ|굿+|ㄳ|ㄱㅅ|감사(?:합니다|해요)?|고마워|땡큐|ㅠ+|ㅜ+|ㅎ+|ㅋ+|헐+|와+|우와+|오호+|아+|흠+|음+|ㅇㅈ|ㄹㅇ|인정|맞아|ㄷㄷ+|[?!.~]+)[\s.!~?ㅋㅎㅠㅜ]*$/i;
/** 약속·위치 잡는 말 — 지루하다 */
const LOGI = /몇\s?시|도착|출발|가는\s?중|가고\s?있|어디야|어디임|어디얌|지금\s?감|금방\s?감|다\s?왔|늦을|늦어|기다려|좌표|예약|주문|결제|배송|택배|몇\s?분/;
/** 센 말 */
const DRAMA = /레전드|ㄹㅈㄷ|역대급|실화|미쳤|미친|ㅁㅊ|소름|충격|대박|ㄷㄷ|돌았|도랏|에바|오바|노답|극혐|빡치|빡쳐|킹받|열받|어이없|환장|미치겠|망했|최악|존맛|꿀잼|노잼|억울|사기/;
/** 개웃기네·존맛·핵노잼·킹받네 (개강·개인·존재 같은 낱말은 안 걸리게 뒤를 정해 둔다) */
const INTENS = /(?:^|\s)(?:개|존|핵|킹|씹)(?:웃|빡|좋|싫|쩔|꿀|노잼|잼|맛|오바|에바|많|멋|귀|이쁘|예쁘|어이|짜증|피곤|배고|쎄|쌉|추|덥|무섭|소름|신기|부럽|열받|받|똑똑|빠르|비싸|싸|소리|사기|레전드|최고|별로|구려|구리|못생|잘생|이득|손해|억울|극혐|오지|오져|쩐|대박)/;
/** !!·?!·ㅡㅡ·;;·아아아아·진짜진짜 */
const LOUD = /!{2,}|\?!|!\?|ㅡㅡ|;;|([가-힣])\1{3,}|(?:진짜|제발|빨리|아니){2,}/;
/** 웃음·감탄 반응에 붙는 말 */
const REACT_WORD = /미쳤|미친|ㅁㅊ|개웃|웃기|웃겨|웃김|천재|레전드|ㄹㅈㄷ|돌았|도랏|킹받|어이없|실화|뭐야|뭐임|뭔데|ㄷㄷ|헐|대박|아\s?진짜/;
const GOODNIGHT = /잘\s?자|굿\s?밤|굿나잇|자러|잔다|ㅂㅂ|ㅃㅇ|내일\s?봐|이만/;
const EMOJI = /\p{Extended_Pictographic}/u;
/** 받아서 되돌리기(에코)로 치지 않는 흔한 낱말 */
const ECHO_STOP = new Set(["진짜", "근데", "그냥", "아니", "나도", "너무", "완전", "오늘", "내일", "그래", "우리", "이거", "저거", "그거", "지금", "그럼", "약간", "일단"]);

/** 가장 긴 ㅋ·ㅎ 줄 */
function laughRun(t: string): number {
  let best = 0;
  let cur = 0;
  for (const ch of t) {
    if (ch === "ㅋ" || ch === "ㅎ") {
      cur++;
      if (cur > best) best = cur;
    } else cur = 0;
  }
  return best;
}
/** 앞사람 말에 대한 웃음·감탄 반응이면 그 세기 (0~2) */
function reactStrength(t: string): number {
  if (t.length > 40) return 0;
  const run = laughRun(t);
  let s = run >= 7 ? 1.4 : run >= 4 ? 1 : run >= 2 ? 0.4 : 0;
  if (/[😂🤣]/u.test(t)) s = Math.max(s, 1);
  if (REACT_WORD.test(t)) s += 0.5;
  return Math.min(2, s);
}
/** 매운 정도 (0~2.5) */
export function spice(t: string): number {
  let s = 0;
  if (BANTER_RE.test(t)) s += 1;
  if (t.includes("(삐-)")) s += 0.7;
  if (DRAMA.test(t)) s += 0.7;
  if (INTENS.test(t)) s += 0.5;
  if (LOUD.test(t)) s += 0.3;
  return Math.min(2.5, s);
}
/** 웃음·문장부호를 뺀 '내용' 글자 수 */
const content = (t: string) => t.replace(/[^가-힣a-zA-Z0-9]/g, "").length;
/** 같은 말 판별용 (띄어쓰기·ㅋㅋ·문장부호 무시) */
const KEY_SKIP = new Set([..." \t\n\r\u00a0ㅋㅎㅠㅜ~!?.,…^;:'\"()-"].map((ch) => ch.charCodeAt(0)));
const keyOf = (t: string) => {
  let out = "";
  for (let k = 0; k < t.length; k++) {
    const c = t.charCodeAt(k);
    if (!KEY_SKIP.has(c)) out += c >= 65 && c <= 90 ? String.fromCharCode(c + 32) : t[k];
  }
  return out || t.trim();
};
const isWord = (c: number) => (c >= 0xac00 && c <= 0xd7a3) || (c >= 0x3131 && c <= 0x318e) || (c >= 48 && c <= 57) || (c >= 97 && c <= 122) || (c >= 65 && c <= 90);
/** 낱말 (한글·영문·숫자 덩어리, 2글자 이상, 자음만·숫자만은 뺌) — 21만 개를 훑으니 정규식 대신 글자 코드로 */
function tokensOf(t: string): string[] {
  const out: string[] = [];
  const low = t.toLowerCase();
  let start = -1;
  let jamoOnly = true;
  let digitOnly = true;
  for (let k = 0; k <= low.length; k++) {
    const c = k < low.length ? low.charCodeAt(k) : 32;
    if (isWord(c)) {
      if (start < 0) {
        start = k;
        jamoOnly = true;
        digitOnly = true;
      }
      if (!(c >= 0x3131 && c <= 0x318e)) jamoOnly = false;
      if (!(c >= 48 && c <= 57)) digitOnly = false;
    } else if (start >= 0) {
      if (k - start >= 2 && !jamoOnly && !digitOnly) {
        const tok = low.slice(start, k);
        if (!out.includes(tok)) out.push(tok);
      }
      start = -1;
    }
  }
  return out;
}
const popcount = (x: number) => {
  let c = 0;
  while (x) {
    x &= x - 1;
    c++;
  }
  return c;
};
/** b 가 a 의 말을 받아서 되돌렸나 (같은 낱말) */
const echoes = (a: string, b: string) => {
  const low = b.toLowerCase();
  return tokensOf(a).some((tok) => !ECHO_STOP.has(tok) && low.includes(tok));
};

// ───────── 고른 결과 ─────────
/** 실제로 한 말 한 줄 + 왜 골랐나 */
export interface QLine {
  text: string;
  /** funny: 다들 빵 터짐 · spicy: 매운 말 · catch: 입버릇(같은 말을 여러 번) · sig: 말버릇(그 사람만 쓰는 낱말) */
  kind: "funny" | "spicy" | "catch" | "sig";
  /** funny: 반응한 사람 수 · catch: 그 말을 한 횟수 · 그 밖 0 */
  n: number;
}

/** 주민 칸 명대사 옆에 붙이는 짧은 '왜 골랐나' */
export function qlineShort(l: QLine): string {
  if (l.kind === "funny") return l.n >= 2 ? `😂 ${l.n}명 빵 터짐` : "😂 빵 터짐";
  if (l.kind === "spicy") return "🌶️ 매운 맛";
  if (l.kind === "catch") return `🎤 입버릇 ${l.n}번`;
  return "🎤 말버릇";
}

/** 말풍선 아래에 붙이는 '왜 골랐나' */
export function qlineTag(l: QLine): string {
  if (l.kind === "funny") return l.n >= 2 ? `😂 진짜 한 말 · ${l.n}명 빵 터짐` : "😂 진짜 한 말 · 빵 터짐";
  if (l.kind === "spicy") return "🌶️ 진짜 한 말 · 매운 맛";
  if (l.kind === "catch") return `🎤 진짜 입버릇 · ${l.n}번 함`;
  return "🎤 진짜 한 말 · 말버릇";
}

/** 두 사람이 실제로 주고받은 말 (lines[k] 의 말한 사람 = k 짝수면 first, 홀수면 상대) */
export interface Exchange {
  first: number;
  lines: string[];
  /** 이 주고받기에 빵 터진 사람 수 */
  laughs: number;
}

export interface QuoteBank {
  /** 주민별 혼자 해도 어색하지 않은 실제 말 — 빵 터진 말·매운 말·입버릇을 번갈아, 앞일수록 점수 높음 */
  idle: QLine[][];
  /** 주민별 웃음 (깔깔버섯용) — 그냥 ㅋㅋ 말고 센 웃음 */
  laughs: string[][];
  /** 주민별 질문 (물음달팽이용) — 웃기거나 그 사람다운 질문 */
  asks: QLine[][];
  /** 주민별 '아무도 답 안 한 혼잣말' 묶음 (연달아 보낸 실제 말 2~4개) */
  alone: string[][][];
  /** 주민별 혼잣말 묶음 횟수 (가드레일과 무관한 전체 횟수) */
  aloneCount: number[];
  /** 혼잣말 장인 (말수 대비 혼잣말이 가장 많은 주민) */
  loner: number | null;
  /** 대화를 연 말(긴 수다로 이어진 것) / 닫은 말 */
  openers: string[][];
  closers: string[][];
  /** 관계별 실제 주고받기 (케미 점수 높은 순): pairKey(kind, a, b) → 목록 */
  pairs: Record<string, Exchange[]>;
  /** 주민별 명대사 TOP3 (주민 칸에 보여 줌) */
  best: QLine[][];
  /** 주민별 말투 카드 (말끝·웃음·이모지·말버릇) — '말투 복제'(선택, 동의 후)에서 AI 에게 그 사람 말투를 알려 줄 때 */
  style: StyleCard[];
}

/** 한 사람의 말투 요약 (숫자와 짧은 낱말만) */
export interface StyleCard {
  /** 자주 쓰는 말끝(마지막 글자)과 그 비율 % — 예: ["임", 21] */
  endings: [string, number][];
  /** ㅋ·ㅎ 웃음 평균 길이, 웃음 가운데 ㅎ 비율 % */
  laughLen: number;
  laughHa: number;
  /** 웃음이 들어간 말 비율 %, 이모지가 들어간 말 비율 % */
  laughPct: number;
  emojiPct: number;
  /** 짧은 말(40자 이하) 평균 글자 수 */
  avgLen: number;
  /** 말버릇 낱말 (그 사람이 유난히 많이 쓰는 낱말, 이름·숫자는 뺌) */
  words: string[];
}

export const pairKey = (kind: RelKind, a: number, b: number) => `${kind}:${a}>${b}`;

/** 점수 높은 것만 cap 개 (같은 말은 한 번만) */
class Top<T> {
  private items: { key: string; score: number; item: T }[] = [];
  private keys = new Map<string, number>();
  constructor(private cap: number) {}
  push(key: string, score: number, item: T) {
    const had = this.keys.get(key);
    if (had !== undefined) {
      if (score <= had) return;
      const at = this.items.findIndex((x) => x.key === key);
      this.items[at] = { key, score, item };
      this.keys.set(key, score);
      return;
    }
    if (this.items.length < this.cap) {
      this.items.push({ key, score, item });
      this.keys.set(key, score);
      return;
    }
    let mi = 0;
    for (let k = 1; k < this.items.length; k++) if (this.items[k].score < this.items[mi].score) mi = k;
    if (score <= this.items[mi].score) return;
    this.keys.delete(this.items[mi].key);
    this.items[mi] = { key, score, item };
    this.keys.set(key, score);
  }
  /** 점수 높은 순 */
  sorted(): T[] {
    return [...this.items].sort((a, b) => b.score - a.score).map((x) => x.item);
  }
}

/** 여러 목록을 순위대로 번갈아 섞는다 (같은 말은 한 번만) */
function interleave(lists: QLine[][], cap: number): QLine[] {
  const out: QLine[] = [];
  const seen = new Set<string>();
  for (let r = 0; out.length < cap && lists.some((l) => r < l.length); r++) {
    for (const l of lists) {
      const x = l[r];
      if (x && !seen.has(x.text) && out.length < cap) {
        seen.add(x.text);
        out.push(x);
      }
    }
  }
  return out;
}

const QUIET = 30 * 60e3; // 이만큼 아무도 말이 없으면 '혼자'
const RUN_GAP = 20 * 60e3; // 혼잣말 묶음 안에서 내 말 사이 최대 간격
const REPLY = 10 * 60e3;
const SESSION = 2 * 3600e3;
const REACT_WINDOW = 120e3; // 이 안에 나온 웃음만 '그 말에 대한 반응'
/** 혼자 하는 대사로 쓸 최소 점수 (빵 터짐 1명 ≈ 1.3, 매운 말 ≈ 0.6~1.5, 말버릇 ≈ 0.6~2) */
const MIN_LINE = 0.9;
/** 주고받기로 쓸 최소 케미 점수 — 바로 받아친 것(0.8)만으로는 모자라고, 웃음·매운 말·되받기·핑퐁 중 하나는 더 있어야 */
const MIN_PAIR = 1.2;

interface Turn {
  who: number;
  start: number;
  end: number;
  /** 이 턴의 첫·마지막 글 메시지 위치 (없으면 -1) */
  firstK: number;
  lastK: number;
  session: number;
  laugh: boolean;
  q: boolean;
  banter: boolean;
  agree: boolean;
  night: boolean;
}

interface Cand {
  text: string;
  total: number;
  /** 웃김 점수 · 반응한 사람 수 */
  f: number;
  rc: number;
  sp: number;
  pe: number;
  /** 입버릇이면 그 말을 한 횟수 */
  catchN: number;
}

export function buildQuotes(messages: ChatMsg[], model: VillageModel): QuoteBank {
  const names = model.residents.map((r) => r.name);
  const n = names.length;
  const idx = new Map(names.map((nm, i) => [nm, i]));
  const bots = new Set(model.bots);
  const msgs = messages.filter((m) => m.who && !bots.has(m.who) && !(m.kind === "text" && COMMAND_RE.test(m.text)));
  const who = msgs.map((m) => idx.get(m.who) ?? -1);
  const isText = (k: number) => msgs[k].kind === "text";
  const roles = model.residents.map((r) => r.role);
  const rng = makeRng(model.seed ^ 0x51ed270b);
  const jit = () => rng.next() * 0.05; // 동점이면 앞쪽 기록만 남지 않게
  const variants = names.map(nameVariants);
  const mentions = (text: string, j: number) => {
    const low = text.toLowerCase();
    return variants[j].some((v) => low.includes(v));
  };
  const mentionsOther = (text: string, i: number) => {
    const low = text.toLowerCase();
    return variants.some((vs, j) => j !== i && vs.some((v) => low.includes(v)));
  };
  // 시각 → 몇 시 (21만 번 Date 를 만들지 않게 하루 시작을 기억해 둔다)
  let dayStart = Infinity;
  let dayEnd = -Infinity;
  const hourOf = (t: number) => {
    if (t < dayStart || t >= dayEnd) {
      const d = new Date(t);
      d.setHours(0, 0, 0, 0);
      dayStart = d.getTime();
      d.setDate(d.getDate() + 1);
      dayEnd = d.getTime();
    }
    return Math.min(23, Math.floor((t - dayStart) / 3600e3));
  };

  // 0) 말버릇·입버릇 재료: 낱말을 누가 얼마나 쓰나, 같은 말을 누가 몇 번 했나.
  //    21만 개를 훑으니 한 번만 자르고 낱말·같은 말에 번호를 매겨 번호로 들고 다닌다.
  const grow = (a: Int32Array, need: number) => {
    if (need <= a.length) return a;
    const b = new Int32Array(Math.max(need, a.length * 2));
    b.set(a);
    return b;
  };
  const tokId = new Map<string, number>();
  let tokCnt = new Int32Array(4096 * n); // [낱말번호 * n + 사람]
  const tokStart = new Int32Array(msgs.length + 1); // 말 k 의 낱말 = tokIds[tokStart[k] .. tokStart[k+1])
  let tokIds = new Int32Array(Math.max(4096, msgs.length * 2));
  let tp = 0;
  const tokN = new Array<number>(n).fill(0);
  const lineIdOf = new Int32Array(msgs.length).fill(-1); // 같은 말 번호 (24자 이하만)
  const lineId = new Map<string, number>();
  let lineCnt = new Int32Array(4096 * n); // [같은말번호 * n + 사람]
  let lineMask = new Int32Array(4096); // 같은 말을 한 사람들 (비트)
  // 말투 카드 재료
  const endCnt = names.map(() => new Map<string, number>());
  const endN = new Array<number>(n).fill(0);
  const shortN = new Array<number>(n).fill(0);
  const shortLen = new Array<number>(n).fill(0);
  const laughMsgs = new Array<number>(n).fill(0);
  const laughChars = new Array<number>(n).fill(0);
  const haChars = new Array<number>(n).fill(0);
  const emojiMsgs = new Array<number>(n).fill(0);
  for (let k = 0; k < msgs.length; k++) {
    tokStart[k] = tp;
    const i = who[k];
    if (i < 0 || !isText(k)) continue;
    const t = msgs[k].text.trim();
    if (t.length > 40) continue; // 인용 후보가 될 수 있는 짧은 말로만 센다 (긴 글은 낱말이 쏟아져 치우침)
    shortN[i]++;
    shortLen[i] += t.length;
    // 말끝: 뒤의 ㅋㅎ·문장부호·이모지를 떼고 남은 마지막 한글 글자
    for (let q = t.length - 1; q >= 0; q--) {
      const c = t.charCodeAt(q);
      if (c >= 0xac00 && c <= 0xd7a3) {
        const e = t[q];
        endCnt[i].set(e, (endCnt[i].get(e) ?? 0) + 1);
        endN[i]++;
        break;
      }
      if (c >= 0x3131 && c <= 0x318e && c !== 0x314b && c !== 0x314e && c !== 0x3160 && c !== 0x315c) break; // ㅇㅇ 같은 자음 말끝은 세지 않음
    }
    let run = 0;
    let ha = 0;
    for (let q = 0; q < t.length; q++) {
      const c = t.charCodeAt(q);
      if (c === 0x314b) run++;
      else if (c === 0x314e) {
        run++;
        ha++;
      }
    }
    if (run >= 2) {
      laughMsgs[i]++;
      laughChars[i] += run;
      haChars[i] += ha;
    }
    if (EMOJI.test(t)) emojiMsgs[i]++;
    for (const tok of tokensOf(t)) {
      let id = tokId.get(tok);
      if (id === undefined) {
        id = tokId.size;
        tokId.set(tok, id);
        tokCnt = grow(tokCnt, (id + 1) * n);
      }
      tokCnt[id * n + i]++;
      tokIds = grow(tokIds, tp + 1);
      tokIds[tp++] = id;
      tokN[i]++;
    }
    if (t.length <= 24) {
      const key = keyOf(t);
      let id = lineId.get(key);
      if (id === undefined) {
        id = lineId.size;
        lineId.set(key, id);
        lineCnt = grow(lineCnt, (id + 1) * n);
        lineMask = grow(lineMask, id + 1);
      }
      lineCnt[id * n + i]++;
      lineMask[id] |= 1 << i;
      lineIdOf[k] = id;
    }
  }
  tokStart[msgs.length] = tp;
  const U = tokId.size;
  const tokAll = new Int32Array(U);
  for (let id = 0; id < U; id++) for (let j = 0; j < n; j++) tokAll[id] += tokCnt[id * n + j];
  const totalTok = tokN.reduce((a, b) => a + b, 0) || 1;
  // 말버릇: 그 낱말 쓰임의 상당 부분을 그 사람이 차지 (말수 몫보다 훨씬 많이)
  const sig = names.map((_, i) => {
    const m = new Map<number, number>();
    const need = Math.min(0.75, Math.max(0.35, (2.5 * tokN[i]) / totalTok));
    for (let id = 0; id < U; id++) {
      const c = tokCnt[id * n + i];
      if (c >= 4 && c / tokAll[id] >= need) m.set(id, 0.6 + 0.4 * Math.min(1, Math.log2(c) / 5));
    }
    return m;
  });
  /** 말 k 가 그 사람다운가: 말버릇 낱말 + 입버릇(혼자 같은 말을 3번 이상, 남은 거의 안 함) */
  const personaK = (k: number): { pe: number; catchN: number } => {
    const i = who[k];
    if (i < 0) return { pe: 0, catchN: 0 };
    let p = 0;
    const sm = sig[i];
    if (sm.size) for (let q = tokStart[k]; q < tokStart[k + 1]; q++) p += sm.get(tokIds[q]) ?? 0;
    let catchN = 0;
    const lid = lineIdOf[k];
    if (lid >= 0) {
      const self = lineCnt[lid * n + i];
      if (self >= 3 && popcount(lineMask[lid] & ~(1 << i)) <= 1 && content(msgs[k].text) >= 3) catchN = self;
    }
    return { pe: Math.min(2, p + (catchN ? 0.8 : 0)), catchN };
  };
  /** 세 명 이상이 똑같이 한 흔한 말 */
  const genericK = (k: number) => lineIdOf[k] >= 0 && popcount(lineMask[lineIdOf[k]]) >= 3;
  // 말마다 한 번만 계산해 두기 (주고받기에서 같은 말을 여러 관계로 다시 보므로)
  const cleanArr: (string | null | undefined)[] = new Array(msgs.length);
  const cleanAt = (k: number): string | null => {
    let v = cleanArr[k];
    if (v === undefined) {
      const raw = msgs[k].text.trim();
      v = raw.length <= 40 ? cleanQuote(raw, 40) : null;
      cleanArr[k] = v;
    }
    return v;
  };
  const peArr = new Float32Array(msgs.length).fill(NaN);
  const peAt = (k: number): number => {
    if (Number.isNaN(peArr[k])) peArr[k] = personaK(k).pe;
    return peArr[k];
  };

  // 1) 웃음 반응: 반응한 말 → 2분 안 바로 앞의 '남의 말'에 점수 (반응한 사람마다 가장 센 것만)
  const reactors = new Map<number, Map<number, number>>();
  for (let k = 0; k < msgs.length; k++) {
    const i = who[k];
    if (i < 0 || !isText(k)) continue;
    const s = reactStrength(msgs[k].text);
    if (s <= 0) continue;
    for (let j = k - 1; j >= 0 && j >= k - 8; j--) {
      if (msgs[k].t - msgs[j].t > REACT_WINDOW) break;
      if (msgs[j].who === msgs[k].who) continue;
      // 앞사람 말도 그냥 웃음이면 더 앞을 본다 (웃음 릴레이)
      if (isText(j) && reactStrength(msgs[j].text) >= 1 && content(msgs[j].text) <= 6) continue;
      const box = reactors.get(j) ?? new Map<number, number>();
      box.set(i, Math.max(box.get(i) ?? 0, s));
      reactors.set(j, box);
      break;
    }
  }
  const funnyOf = (k: number): { f: number; rc: number } => {
    const box = k >= 0 ? reactors.get(k) : undefined;
    if (!box) return { f: 0, rc: 0 };
    let f = 0;
    box.forEach((s) => (f += s));
    return { f: Math.min(4, f) + (box.size >= 2 ? 0.5 : 0), rc: box.size };
  };

  // 2) 한 번 훑기: 말마다 점수 + 대화 묶음(연 말·닫은 말) + 혼잣말 묶음 + 턴
  const funnyT = names.map(() => new Top<Cand>(12));
  const spicyT = names.map(() => new Top<Cand>(12));
  const persT = names.map(() => new Top<Cand>(12));
  const askT = names.map(() => new Top<Cand>(12));
  const laughT = names.map(() => new Top<string>(12));
  const openT = names.map(() => new Top<string>(10));
  const closeT = names.map(() => new Top<string>(10));
  const aloneT = names.map(() => new Top<string[]>(8));
  const aloneCount = new Array<number>(n).fill(0);

  let opener: { k: number; i: number } | null = null;
  let sessMsgs = 0;
  const flushOpener = () => {
    if (!opener) return;
    const raw = msgs[opener.k].text.trim();
    const c = cleanQuote(raw);
    if (c && !ACK.test(c) && content(c) >= 2) {
      // 긴 수다로 이어진 첫마디일수록
      let s = Math.min(1.5, Math.log2(1 + sessMsgs) / 3) + 0.9 * spice(c) + peAt(opener.k);
      if (LOGI.test(raw)) s -= 0.5;
      if (genericK(opener.k)) s -= 0.5;
      if (s >= 0.8) openT[opener.i].push(keyOf(c), s + jit(), c);
    }
    opener = null;
  };
  const closerAt = (j: number) => {
    const ci = who[j];
    if (ci < 0 || !isText(j)) return;
    const raw = msgs[j].text.trim();
    const c = cleanQuote(raw);
    if (!c) return;
    const gn = GOODNIGHT.test(c);
    if (ACK.test(c) && !gn) return;
    let s = 0.9 * spice(c) + peAt(j) + (gn ? 0.5 : 0);
    if (genericK(j)) s -= 0.5;
    if (LOGI.test(raw)) s -= 0.5;
    if (s >= 0.8) closeT[ci].push(keyOf(c), s + jit(), c);
  };

  const turns: Turn[] = [];
  let session = 0;
  let runStart = -1; // 지금 이어지는 '같은 사람 연속 말'의 시작 위치
  const closeRun = (end: number, nextT: number) => {
    if (runStart < 0) return;
    const first = msgs[runStart];
    const i = who[runStart];
    const before = runStart > 0 ? first.t - msgs[runStart - 1].t : Infinity;
    const count = end - runStart + 1;
    const after = nextT - msgs[end].t;
    if (i >= 0 && count >= 2 && before >= QUIET && after >= QUIET) {
      aloneCount[i]++;
      const lines: string[] = [];
      let s = 0;
      for (let k = runStart; k <= end && lines.length < 4; k++) {
        if (!isText(k)) continue;
        const raw = msgs[k].text.trim();
        const c = cleanQuote(raw, 36);
        if (!c) continue;
        let ls = 0.9 * spice(c) + peAt(k);
        if (ACK.test(c)) ls -= 1;
        if (LOGI.test(raw)) ls -= 0.6;
        if (TARGETED.test(c)) ls -= 0.5;
        if (QUESTION_RE.test(c)) ls += 0.3; // 아무도 답 안 한 질문이 제일 웃기다
        s += ls;
        lines.push(c);
      }
      if (lines.length >= 2) {
        const score = s / lines.length + 0.25 * (lines.length - 2);
        if (score > -0.3) aloneT[i].push(keyOf(lines.join("|")), score + jit(), lines);
      }
    }
    runStart = -1;
  };

  for (let k = 0; k < msgs.length; k++) {
    const m = msgs[k];
    const i = who[k];
    const gap = k > 0 ? m.t - msgs[k - 1].t : Infinity;
    const newSession = gap >= SESSION;
    if (newSession) {
      flushOpener();
      if (k > 0) closerAt(k - 1);
      session++;
      sessMsgs = 0;
      opener = i >= 0 && isText(k) ? { k, i } : null;
    }
    sessMsgs++;
    // 혼잣말 묶음: 말한 사람이 바뀌거나 내 말 사이가 너무 벌어지면 끊는다
    if (runStart >= 0 && (m.who !== msgs[runStart].who || gap > RUN_GAP)) closeRun(k - 1, m.t);
    if (runStart < 0) runStart = k;

    if (i >= 0 && isText(k) && m.text.length <= 40) {
      const raw = m.text.trim();
      // 싼 검사 먼저: 웃음 줄 후보도, 혼잣말 후보도 아니면 가드레일 검사까지 갈 필요가 없다
      const laughy = raw.length <= 20 && LAUGH_RE.test(raw);
      const lineOk = raw.length <= 32 && content(raw) >= 3 && !ACK.test(raw) && !LOGI.test(raw) && !genericK(k);
      const c = laughy || lineOk ? cleanAt(k) : null;
      if (c) {
        const { f, rc } = funnyOf(k);
        // 웃음 (깔깔버섯): 그냥 ㅋㅋ 말고 길고 센 웃음, 웃음이 웃음을 부른 것
        if (c.length <= 20 && LAUGH_RE.test(c)) {
          const run = laughRun(c);
          if (run >= 4 || content(c) >= 2) {
            const ls = Math.min(2, run / 3) + (REACT_WORD.test(c) ? 0.8 : 0) + 0.5 * spice(c) + 0.6 * Math.min(2, f) + (content(c) >= 2 ? 0.4 : 0);
            if (ls >= 1.2) laughT[i].push(content(c) >= 2 ? keyOf(c) : run >= 10 ? "ㅋ:long" : "ㅋ:mid", ls + jit(), c); // 그냥 ㅋ 줄은 길이별로 하나씩만
          }
        }
        // 약속 잡기·모두가 하는 말은 웃음이 따라왔어도 맥락 없이는 밋밋하다 → 혼자 하는 대사로는 안 씀 (주고받기에서만)
        if (lineOk && content(c) >= 3) {
          const { pe, catchN } = personaK(k);
          peArr[k] = pe;
          const sp = spice(c);
          let total = 1.3 * f + 0.9 * sp + pe;
          if (c.length < 4) total -= 0.5;
          if (AGREE_RE.test(c)) total -= 0.6; // "ㄹㅇ 그니까" 같은 받는 말은 혼자 하면 어색
          if (roles[i] === "nightowl" && hourOf(m.t) < 5) total += 0.4;
          if (roles[i] === "emoji" && EMOJI.test(c)) total += 0.3;
          if (total >= MIN_LINE) {
            const cand: Cand = { text: c, total, f, rc, sp, pe, catchN };
            const key = keyOf(c);
            const solo = !ADDRESSING.test(c) && !mentionsOther(c, i) && !TARGETED.test(c);
            if (solo) {
              if (f >= 1) funnyT[i].push(key, total + jit(), cand);
              if (sp >= 0.7) spicyT[i].push(key, total + jit(), cand);
              if (pe >= 0.9) persT[i].push(key, total + jit(), cand);
            }
            if (QUESTION_RE.test(c) && content(c) >= 3 && !mentionsOther(c, i)) askT[i].push(key, total + jit(), cand);
          }
        }
      }
    }

    const last = turns[turns.length - 1];
    const text = isText(k) ? m.text : "";
    if (last && !newSession && i >= 0 && last.who === i && m.t - last.end <= 5 * 60e3) {
      last.end = m.t;
      if (text) {
        last.lastK = k;
        if (last.firstK < 0) last.firstK = k;
      }
      last.laugh ||= LAUGH_RE.test(text);
      last.q ||= QUESTION_RE.test(text);
      last.banter ||= BANTER_RE.test(text);
    } else {
      turns.push({ who: i, start: m.t, end: m.t, firstK: text ? k : -1, lastK: text ? k : -1, session, laugh: LAUGH_RE.test(text), q: QUESTION_RE.test(text), banter: BANTER_RE.test(text), agree: AGREE_RE.test(text.trim()), night: hourOf(m.t) < 5 });
    }
  }
  closeRun(msgs.length - 1, Infinity);
  flushOpener();
  if (msgs.length) closerAt(msgs.length - 1);

  // 3) 관계별 실제 주고받기 (A 의 말 → B 의 답 → 있으면 A 의 다음 말), 케미 점수 높은 순
  const pairT = new Map<string, Top<Exchange>>();
  const rels = model.relations;
  for (let k = 1; k < turns.length; k++) {
    const pv = turns[k - 1];
    const tu = turns[k];
    if (pv.who < 0 || tu.who < 0 || pv.who === tu.who || pv.session !== tu.session || tu.start - pv.end > REPLY) continue;
    if (pv.lastK < 0 || tu.firstK < 0) continue;
    const nx = turns[k + 1];
    const quick3 = !!nx && nx.who === pv.who && nx.session === tu.session && nx.start - tu.end < 60e3 && tu.start - pv.end < 60e3;
    const aRaw = msgs[pv.lastK].text;
    const bRaw = msgs[tu.firstK].text;
    let a1: string | null | undefined;
    let b1: string | null | undefined;
    for (const r of rels) {
      const pair = (r.a === pv.who && r.b === tu.who) || (r.a === tu.who && r.b === pv.who);
      if (!pair) continue;
      const ab = r.a === pv.who && r.b === tu.who; // a 가 말하고 b 가 받음
      let fits = false;
      switch (r.kind) {
        case "bestie":
        case "hidden":
        case "first":
        case "fast":
          fits = true;
          break;
        case "pingpong":
          fits = quick3;
          break;
        case "night":
          fits = tu.night;
          break;
        case "banter":
          fits = tu.banter;
          break;
        case "laugh":
          fits = ab && tu.laugh;
          break;
        case "answer":
          fits = ab && pv.q;
          break;
        case "agree":
          fits = ab && tu.agree;
          break;
        case "name":
          fits = ab && mentions(aRaw, r.b);
          break;
        case "care":
          fits = r.a === tu.who && r.b === pv.who; // a 가 b 의 말을 받아 준다
          break;
      }
      if (!fits) continue;
      if (a1 === undefined) a1 = cleanAt(pv.lastK);
      if (b1 === undefined) b1 = cleanAt(tu.firstK);
      if (!a1 || !b1) continue;
      const ackA = ACK.test(a1);
      const ackB = ACK.test(b1);
      if (ackA && ackB) continue;
      if (ackB && r.kind !== "agree" && r.kind !== "laugh") continue; // 'ㅇㅇ'으로만 받은 건 케미가 아니다 (맞장구·웃음은 그게 핵심)
      const lines = [a1, b1];
      let cK = -1;
      if (nx && nx.who === pv.who && nx.session === tu.session && nx.start - tu.end <= REPLY && nx.firstK >= 0) {
        const c1 = cleanAt(nx.firstK);
        if (c1 && !ACK.test(c1)) {
          lines.push(c1);
          cK = nx.firstK;
        }
      }
      const gap = tu.start - pv.end;
      let s = gap <= 15e3 ? 0.8 : gap <= 60e3 ? 0.4 : 0; // 바로 받아침
      if (lines.length === 3) s += 0.6; // 핑퐁
      s += 0.6 * lines.reduce((acc, l) => acc + spice(l), 0); // 매운 말 주고받기
      const fb = funnyOf(tu.firstK);
      const fc = funnyOf(cK);
      const fa = funnyOf(pv.lastK);
      s += 1.2 * Math.min(3, Math.max(fb.f, fc.f)) + 0.5 * Math.min(2, fa.f); // 남들이 빵 터짐
      if (echoes(a1, b1) || (lines[2] && echoes(b1, lines[2]))) s += 0.4; // 받아서 되돌림
      s += 0.5 * (peAt(pv.lastK) + peAt(tu.firstK));
      if (r.kind === "agree" && (spice(a1) > 0 || fa.f > 0)) s += 0.5; // 센 말에 맞장구
      if (LOGI.test(aRaw) || LOGI.test(bRaw)) s -= 0.6; // 약속 잡기가 끼면 밋밋
      const gA = genericK(pv.lastK);
      const gB = genericK(tu.firstK);
      if (gA && gB) s -= 0.5;
      else if (gA || gB) s -= 0.2;
      if (s < MIN_PAIR) continue;
      const key = pairKey(r.kind, r.a, r.b);
      let box = pairT.get(key);
      if (!box) {
        box = new Top<Exchange>(8);
        pairT.set(key, box);
      }
      box.push(keyOf(lines.join("|")), s + jit(), { first: pv.who, lines, laughs: Math.max(fb.rc, fc.rc) });
    }
  }

  // 4) 혼잣말 장인: 말수 대비 혼잣말 묶음이 가장 많은 주민 (3번 이상)
  let loner: number | null = null;
  let bestRate = 0;
  for (let i = 0; i < n; i++) {
    if (aloneCount[i] < 3) continue;
    const rate = aloneCount[i] / Math.max(1, model.residents[i].nums.msgs);
    if (rate > bestRate) {
      bestRate = rate;
      loner = i;
    }
  }

  // 5) 정리: 빵 터진 말·매운 말·그 사람다운 말을 번갈아
  const kindOf = (c: Cand): QLine["kind"] => (c.f >= 1 ? "funny" : c.sp >= 0.7 ? "spicy" : c.catchN ? "catch" : "sig");
  const toLine = (c: Cand, kind: QLine["kind"] = kindOf(c)): QLine => ({ text: c.text, kind, n: kind === "funny" ? c.rc : kind === "catch" ? c.catchN : 0 });
  const idle = names.map((_, i) =>
    interleave(
      [funnyT[i].sorted().map((c) => toLine(c, "funny")), spicyT[i].sorted().map((c) => toLine(c, "spicy")), persT[i].sorted().map((c) => toLine(c, c.catchN ? "catch" : "sig"))],
      24,
    ),
  );
  const best = names.map((_, i) => {
    const all = [...funnyT[i].sorted(), ...spicyT[i].sorted(), ...persT[i].sorted()].sort((a, b) => b.total - a.total);
    const out: QLine[] = [];
    for (const c of all) {
      if (out.length >= 3 || c.total < 1.5) break;
      if (!out.some((x) => x.text === c.text)) out.push(toLine(c));
    }
    return out;
  });
  const pairs: Record<string, Exchange[]> = {};
  pairT.forEach((box, key) => (pairs[key] = box.sorted()));
  // 말투 카드: 말버릇 낱말은 번호 → 글자로 되돌린다 (필요한 것만)
  const wanted = new Set<number>();
  const topSig = sig.map((m, i) =>
    [...m.keys()]
      .sort((a, b) => tokCnt[b * n + i] - tokCnt[a * n + i])
      .slice(0, 24)
      .map((id) => (wanted.add(id), id)),
  );
  const tokText = new Map<number, string>();
  if (wanted.size) tokId.forEach((id, tok) => wanted.has(id) && tokText.set(id, tok));
  const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
  const style: StyleCard[] = names.map((_, i) => ({
    endings: [...endCnt[i].entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([e, c]) => [e, pct(c, endN[i])] as [string, number]),
    laughLen: laughMsgs[i] ? Math.round((laughChars[i] / laughMsgs[i]) * 10) / 10 : 0,
    laughHa: pct(haChars[i], laughChars[i]),
    laughPct: pct(laughMsgs[i], shortN[i]),
    emojiPct: pct(emojiMsgs[i], shortN[i]),
    avgLen: shortN[i] ? Math.round((shortLen[i] / shortN[i]) * 10) / 10 : 0,
    // 이름·숫자·가드레일에 걸리는 낱말은 빼고 6개
    words: topSig[i]
      .map((id) => tokText.get(id) ?? "")
      .filter((w) => w && w.length <= 8 && !/\d/.test(w) && cleanQuote(w) === w && !variants.some((vs) => vs.some((v) => w.includes(v) || v.includes(w))))
      .slice(0, 6),
  }));
  return {
    idle,
    laughs: laughT.map((b) => b.sorted()),
    asks: askT.map((b) => b.sorted().map((c) => toLine(c))),
    alone: aloneT.map((b) => b.sorted()),
    aloneCount,
    loner,
    openers: openT.map((b) => b.sorted()),
    closers: closeT.map((b) => b.sorted()),
    pairs,
    best,
    style,
  };
}
