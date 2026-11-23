// 대화 → 관계 지도.
// '누가 많이 말했나'보다 '누가 누구에게 답하나'를 본다: 말 차례(턴)가 바뀌는 순간을 답장으로 세고,
// 수다스러운 사람끼리 많이 엮이는 것은 기대값으로 나눠(lift) 진짜 가까운 사이를 골라낸다.
// 결과에는 대화 원문이 들어가지 않는다 — 이름·숫자·라벨만 남는다(공유 링크도 이 결과만 담는다).
import { hashString } from "@/specimen/rng";
import type { ChatMsg } from "./parse";

export const ROLE_IDS = ["chatter", "laugher", "starter", "nightowl", "replier", "asker", "sharer", "writer", "listener", "emoji", "caller", "closer"] as const;
export type RoleId = (typeof ROLE_IDS)[number];

// 공유 링크가 순서(번호)로 싣기 때문에 새 라벨은 끝에만 붙인다
export const REL_KINDS = ["bestie", "pingpong", "laugh", "answer", "night", "name", "hidden", "care", "first", "fast", "banter", "agree"] as const;
export type RelKind = (typeof REL_KINDS)[number];

export const VIBES = ["tree", "fountain", "campfire", "board", "bell"] as const;
export type VibeId = (typeof VIBES)[number];

export interface ResidentNums {
  msgs: number;
  /** 답장 걸린 시간 중앙값(초). 답장이 5번 미만이면 -1. 내보내기 시각이 분 단위라 거칠다 */
  replySec: number;
  /** 답장 중 1분 안(같은 분)에 온 비율 — 분 단위 시각에서도 빠르기를 가려낸다 */
  quickPct: number;
  laughPct: number;
  nightPct: number;
  /** 대화(2시간 이상 조용하다가 다시 시작된 묶음)를 먼저 연 비율 */
  startPct: number;
  questionPct: number;
  mediaPct: number;
  emojiPct: number;
  avgLen: number;
}

export interface Resident {
  name: string;
  role: RoleId;
  second: RoleId | null;
  /** 전체 메시지 중 이 사람 몫 */
  share: number;
  /** 0..1 — 가장 말 많은 주민이 1 (생명체·집 크기) */
  size: number;
  hue: number;
  nums: ResidentNums;
}

export interface Bond {
  a: number;
  b: number;
  /** 0..1 가까움 (가장 가까운 쌍이 1) */
  w: number;
  /** 서로 주고받은 답장 수 */
  ex: number;
}

/** 방향이 있는 라벨은 a → b (예: laugh = a 가 말하면 b 가 웃는다) */
export interface Relation {
  kind: RelKind;
  a: number;
  b: number;
  value: number;
  value2?: number;
}

export interface VillageStats {
  messages: number;
  people: number;
  /** 대화가 있었던 날 수 */
  days: number;
  from: number;
  to: number;
  laughPct: number;
  nightPct: number;
  photoPct: number;
  perDay: number;
  /** 주민끼리 주고받은 답장 수 */
  exchanges: number;
}

export interface VillageModel {
  v: 1;
  title: string | null;
  residents: Resident[];
  /** 마을에 집이 없는 나머지 사람 수 (메시지가 적은 순) */
  others: number;
  bonds: Bond[];
  relations: Relation[];
  stats: VillageStats;
  vibe: VibeId;
  seed: number;
  /** 주민에서 뺀 봇(게임·알림 봇) 이름 — 광장의 오락기로 남는다 */
  bots: string[];
}

export interface AnalyzeOptions {
  title?: string | null;
  maxResidents?: number;
}

const REPLY_WINDOW = 10 * 60e3;
const TURN_GAP = 5 * 60e3;
const SESSION_GAP = 2 * 3600e3;
const FAST = 60e3; // 이 값 "미만"이면 빠른 답장 (분 단위 시각 → 같은 분)

export const LAUGH_RE = /[ㅋㅎ]{2,}|하하|크크|키키|😂|🤣|😆|😹|\blol\b|lmao/i;
export const QUESTION_RE =/[?？]|(?:니|냐|나요|까|까요|어때|할래|갈래|볼래)\s*[~!.]*\s*$/;
const EMOJI_RE = /\p{Extended_Pictographic}/u;
/** 친해서 하는 막말·비속어 (세기만 하고, 화면엔 #$%! 로 가려서 보여 준다). '미친/존맛' 같은 감탄 강조는 뺀다 */
export const BANTER_RE = /ㅅㅂ|ㅆㅂ|시발|씨발|씨바|씨빨|ㅂㅅ|ㅄ|병신|븅신|개새|새끼|섀끼|ㄱㅅㄲ|닥쳐|꺼져|지랄|ㅈㄹ|좆|미친놈|미친년|또라이|ㄸㄹㅇ|돌았냐|맞을래|죽을래|패버린|바보|멍청이|🖕|(?:^|\s)ㅗ+(?:\s|$)/;
/** 맞장구 (답장의 첫마디) */
export const AGREE_RE = /^(?:ㅇㅇ+|ㅇㅈ|ㄹㅇ|인정|레알|맞아|맞음|맞지|맞네|맞어|그니까|그러니까|그치|그쵸|그래그래|완전|ㄱㄱ|ㅇㅋ|오키|콜|공감|나도|ㅋㅋ+\s?(?:인정|맞아|ㄹㅇ|ㅇㅈ))/;
/** 이름처럼 보여도 흔한 낱말이라 '이름 부르기'로 세지 않는 것 */
const NAME_STOP = new Set(["우리", "하나", "사랑", "하늘", "바다", "보람", "나라", "소망", "기쁨", "가을", "여름", "겨울", "오늘", "내일", "진짜", "정말", "그냥", "아니", "이제", "혹시", "그래", "친구", "엄마", "아빠", "언니", "오빠", "누나", "동생", "나야", "you", "me"]);

const matrix = (n: number) => Array.from({ length: n }, () => new Array<number>(n).fill(0));
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const median = (xs: number[]) => {
  if (!xs.length) return -1;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pct = (x: number, of: number) => (of > 0 ? Math.round((x / of) * 1000) / 10 : 0);

/** 시작 화면에 적은 내 이름 → 주민 번호 (못 찾으면 -1). 똑같은 이름 먼저, 없으면 '김민지 ↔ 민지'처럼 겹치는 이름 */
export function findResident(names: string[], typed: string): number {
  const clean = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
  const t = clean(typed);
  if (!t) return -1;
  const exact = names.findIndex((n) => clean(n) === t);
  if (exact >= 0) return exact;
  const mine = new Set([t, ...nameVariants(typed)]);
  const hits = names.map((n, i) => ({ i, ok: nameVariants(n).some((v) => mine.has(v)) })).filter((h) => h.ok);
  return hits.length === 1 ? hits[0].i : -1;
}

export function nameVariants(name: string): string[] {
  const clean = name.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
  const out = new Set<string>();
  if (clean.length >= 2) out.add(clean);
  if (/^[가-힣]+$/.test(clean)) {
    if (clean.length === 3) out.add(clean.slice(1)); // 김민지 → 민지
    if (clean.length === 4) out.add(clean.slice(2));
  }
  for (const tok of name.toLowerCase().split(/\s+/)) {
    const c = tok.replace(/[^\p{L}\p{N}]/gu, "");
    if (c.length >= (/[가-힣]/.test(c) ? 2 : 3)) out.add(c);
  }
  return [...out].filter((v) => !NAME_STOP.has(v));
}

interface Turn {
  who: number;
  name: string;
  start: number;
  end: number;
  laugh: boolean;
  q: boolean;
  night: boolean;
  session: number;
  /** 이 차례 안에 막말이 있었나 */
  banter: boolean;
  /** 이 차례의 첫마디가 맞장구인가 */
  agree: boolean;
}

/** 사람이 봇에게 보내는 명령어 (/강화, !출석 …) — 관계 계산에서 뺀다 */
export const COMMAND_RE = /^[/!][가-힣A-Za-z]{1,10}(?:\s|$)/;

/**
 * 봇 찾기: 거의 모든 답이 1분 안(기계처럼 즉답)이면서 여러 줄 메시지가 많거나 같은 시작 문구를 되풀이한다.
 * 실제 단톡방(21만 개)에서 사람은 즉답 49~70%·여러 줄 0~1%·반복 14~24%, 봇은 98~99%·45~74%·74~100%로 갈렸다.
 * 이름에 '봇/bot'이 들어가면 기준을 조금 낮춘다.
 */
export function detectBots(msgs: ChatMsg[]): Set<string> {
  interface S {
    n: number;
    multi: number;
    chars: number;
    replies: number;
    quick: number;
    pref: Map<string, number>;
  }
  const stat = new Map<string, S>();
  for (let i = 0; i < msgs.length; i++) {
    const m = msgs[i];
    let s = stat.get(m.who);
    if (!s) {
      s = { n: 0, multi: 0, chars: 0, replies: 0, quick: 0, pref: new Map() };
      stat.set(m.who, s);
    }
    s.n++;
    s.chars += m.text.length;
    if (m.text.includes("\n")) s.multi++;
    const k = m.text.replace(/\d+/g, "#").slice(0, 6);
    s.pref.set(k, (s.pref.get(k) ?? 0) + 1);
    const prev = msgs[i - 1];
    if (prev && prev.who !== m.who) {
      s.replies++;
      if (m.t - prev.t < 60e3) s.quick++;
    }
  }
  const bots = new Set<string>();
  for (const [who, s] of stat) {
    if (s.n < 20) continue;
    const quick = s.replies ? s.quick / s.replies : 0;
    const multi = s.multi / s.n;
    const top = [...s.pref.values()].sort((a, b) => b - a).slice(0, 20).reduce((x, y) => x + y, 0) / s.n;
    const avgLen = s.chars / s.n;
    // 짧은 말(ㅋㅋ·응)을 빨리 되풀이하는 사람은 봇이 아니다 → 반복은 긴 메시지일 때만 본다
    const machine = quick >= 0.9 && (multi >= 0.3 || (top >= 0.5 && avgLen >= 20));
    const hinted = /봇|bot/i.test(who) && (multi >= 0.3 || (quick >= 0.8 && (multi >= 0.2 || avgLen >= 20)));
    if (machine || hinted) bots.add(who);
  }
  // 봇을 빼고 사람이 둘도 안 남으면 판별을 믿지 않는다
  if (stat.size - bots.size < 2) bots.clear();
  return bots;
}

export function analyzeChat(messages: ChatMsg[], opts: AnalyzeOptions = {}): VillageModel {
  const maxResidents = opts.maxResidents ?? 12;
  const named = messages.filter((m) => m.who);
  const bots = detectBots(named);
  // 봇의 말과 봇에게 보낸 명령어는 사람 사이의 관계가 아니다
  const msgs = named.filter((m) => !bots.has(m.who) && !(m.kind === "text" && COMMAND_RE.test(m.text)));
  const total = msgs.length;

  // 1) 주민 = 메시지가 많은 순 최대 N명
  const countBy = new Map<string, number>();
  for (const m of msgs) countBy.set(m.who, (countBy.get(m.who) ?? 0) + 1);
  const people = [...countBy.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const minMsgs = Math.max(2, Math.ceil(total * 0.002));
  let names = people.filter(([, c]) => c >= minMsgs).slice(0, maxResidents).map(([n]) => n);
  if (names.length < 2) names = people.slice(0, Math.min(2, people.length)).map(([n]) => n);
  const n = names.length;
  const idx = new Map(names.map((nm, i) => [nm, i]));

  const cnt = new Array<number>(n).fill(0);
  const textMsgs = [...cnt];
  const chars = [...cnt];
  const laugh = [...cnt];
  const question = [...cnt];
  const emoji = [...cnt];
  const media = [...cnt];
  const night = [...cnt];
  const starts = [...cnt];
  const ends = [...cnt];
  const mentionOut = [...cnt];
  const days = new Set<number>();
  let laughAll = 0;
  let nightAll = 0;
  let photoAll = 0;
  let sessions = 0;
  let prevT = -Infinity;
  let lastWho = -1;
  const turns: Turn[] = [];

  // 2) 메시지 한 번 훑기: 개인 습관 + 말 차례(턴) + 대화 묶음
  for (const m of msgs) {
    const i = idx.get(m.who) ?? -1;
    const newSession = m.t - prevT >= SESSION_GAP;
    if (newSession) {
      sessions++;
      if (i >= 0) starts[i]++;
      if (lastWho >= 0 && turns.length) ends[lastWho]++;
    }
    const dt = new Date(m.t);
    const hour = dt.getHours();
    days.add(dt.getFullYear() * 10000 + (dt.getMonth() + 1) * 100 + dt.getDate());
    const isText = m.kind === "text" || m.kind === "link";
    const isLaugh = isText && LAUGH_RE.test(m.text);
    const isQ = isText && QUESTION_RE.test(m.text);
    const isNight = hour < 5;
    const isMedia = m.kind === "photo" || m.kind === "video" || m.kind === "link" || m.kind === "file";
    if (isLaugh) laughAll++;
    if (isNight) nightAll++;
    if (m.kind === "photo" || m.kind === "video") photoAll++;
    if (i >= 0) {
      cnt[i]++;
      if (isText) {
        textMsgs[i]++;
        chars[i] += m.text.length;
      }
      if (isLaugh) laugh[i]++;
      if (isQ) question[i]++;
      if (isNight) night[i]++;
      if (isMedia) media[i]++;
      if (m.kind === "emoticon" || (isText && EMOJI_RE.test(m.text))) emoji[i]++;
    }
    const isBanter = isText && BANTER_RE.test(m.text);
    const last = turns[turns.length - 1];
    if (last && !newSession && last.name === m.who && m.t - last.end <= TURN_GAP) {
      last.end = m.t;
      last.laugh ||= isLaugh;
      last.q ||= isQ;
      last.banter ||= isBanter;
    } else {
      turns.push({ who: i, name: m.who, start: m.t, end: m.t, laugh: isLaugh, q: isQ, night: isNight, session: sessions, banter: isBanter, agree: isText && AGREE_RE.test(m.text.trim()) });
    }
    prevT = m.t;
    lastWho = i;
  }
  if (lastWho >= 0 && turns.length) ends[lastWho]++;

  // 3) 턴이 바뀌는 순간 = 답장 (10분 안, 같은 대화 묶음 안)
  const rep = matrix(n); // rep[a][b]: a 의 말에 b 가 답함
  const fast = matrix(n);
  const laughRep = matrix(n); // a 의 말에 b 가 웃음으로 답함
  const qa = matrix(n); // a 의 질문에 b 가 답함
  const nightRep = matrix(n);
  const banterRep = matrix(n); // a 의 말에 b 가 막말로 받아침 (친해서 하는 티격태격)
  const agreeRep = matrix(n); // a 의 말에 b 가 맞장구로 시작
  const gaps: number[][] = Array.from({ length: n }, () => []);
  const turnsBy = new Array<number>(n).fill(0);
  for (let k = 0; k < turns.length; k++) {
    const tu = turns[k];
    if (tu.who >= 0) turnsBy[tu.who]++;
    const pv = turns[k - 1];
    if (!pv || pv.session !== tu.session || pv.name === tu.name) continue;
    const gap = tu.start - pv.end;
    if (gap > REPLY_WINDOW) continue;
    if (tu.who >= 0) gaps[tu.who].push(gap);
    if (tu.who < 0 || pv.who < 0) continue;
    rep[pv.who][tu.who]++;
    if (gap < FAST) fast[pv.who][tu.who]++;
    if (tu.laugh) laughRep[pv.who][tu.who]++;
    if (pv.q) qa[pv.who][tu.who]++;
    if (tu.night) nightRep[pv.who][tu.who]++;
    if (tu.banter) banterRep[pv.who][tu.who]++;
    if (tu.agree) agreeRep[pv.who][tu.who]++;
  }

  // 4) 이름 부르기 (같은 이름 조각을 가진 주민끼리는 헷갈리니 뺀다)
  const raw = names.map(nameVariants);
  const owners = new Map<string, number>();
  raw.flat().forEach((v) => owners.set(v, (owners.get(v) ?? 0) + 1));
  const variants = raw.map((vs) => vs.filter((v) => owners.get(v) === 1));
  const men = matrix(n);
  if (n > 1) {
    for (const m of msgs) {
      const a = idx.get(m.who);
      if (a === undefined || (m.kind !== "text" && m.kind !== "link")) continue;
      const low = m.text.toLowerCase();
      for (let b = 0; b < n; b++) {
        if (b !== a && variants[b].some((v) => low.includes(v))) {
          men[a][b]++;
          mentionOut[a]++;
        }
      }
    }
  }

  // 5) 가까움: 주고받은 양 + 기대보다 얼마나 자주 엮였나(lift) + 이름 부르기
  const totalTurns = Math.max(1, sum(turnsBy));
  const s = turnsBy.map((c) => c / totalTurns);
  const sumSq = sum(s.map((x) => x * x));
  let T = 0;
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) T += rep[a][b];
  const exOf = (a: number, b: number) => rep[a][b] + rep[b][a];
  const liftOf = (a: number, b: number) => {
    const e = (T * 2 * s[a] * s[b]) / Math.max(1e-9, 1 - sumSq);
    return e > 0 ? exOf(a, b) / e : 0;
  };
  let maxEx = 0;
  let maxMen = 0;
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++) {
      maxEx = Math.max(maxEx, exOf(a, b));
      maxMen = Math.max(maxMen, men[a][b] + men[b][a]);
    }
  const bonds: Bond[] = [];
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++) {
      const ex = exOf(a, b);
      const m = men[a][b] + men[b][a];
      if (!ex && !m) continue;
      const vol = maxEx ? ex / maxEx : 0;
      const liftN = Math.min(1, Math.max(0, 0.5 + Math.log2(Math.max(liftOf(a, b), 1e-3)) / 3));
      const conf = Math.min(1, ex / 12);
      const w = 0.55 * Math.sqrt(vol) + 0.3 * liftN * conf + 0.15 * (maxMen ? m / maxMen : 0);
      bonds.push({ a, b, w, ex });
    }
  const maxW = Math.max(1e-9, ...bonds.map((x) => x.w));
  bonds.forEach((x) => (x.w = Math.round((x.w / maxW) * 1000) / 1000));
  bonds.sort((x, y) => y.w - x.w || y.ex - x.ex);

  // 6) 관계 라벨 (좋은 쪽으로만 말한다 — 순위·비교로 누군가를 깎아내리지 않는다)
  const medians = gaps.map((g) => (g.length >= 5 ? median(g) / 1000 : -1));
  const quick = gaps.map((g) => (g.length >= 5 ? g.filter((x) => x < FAST).length / g.length : -1));
  const relations = pickRelations(n, { rep, fast, laughRep, qa, nightRep, banterRep, agreeRep, men, bonds, liftOf, starts, quick, textMsgs });

  // 7) 생명체 종(역할)
  const nums: ResidentNums[] = names.map((_, i) => ({
    msgs: cnt[i],
    replySec: medians[i] >= 0 ? Math.round(medians[i]) : -1,
    quickPct: quick[i] >= 0 ? Math.round(quick[i] * 1000) / 10 : -1,
    laughPct: pct(laugh[i], textMsgs[i]),
    nightPct: pct(night[i], cnt[i]),
    startPct: pct(starts[i], sessions),
    questionPct: pct(question[i], textMsgs[i]),
    mediaPct: pct(media[i], cnt[i]),
    emojiPct: pct(emoji[i], cnt[i]),
    avgLen: textMsgs[i] ? Math.round((chars[i] / textMsgs[i]) * 10) / 10 : 0,
  }));
  const roles = assignRoles(n, {
    share: cnt.map((c) => c / Math.max(1, total)),
    laugh: cnt.map((_, i) => (laugh[i] >= 3 ? laugh[i] / Math.max(1, textMsgs[i]) : 0)),
    // 대화를 열고 닫는 건 말수가 많으면 저절로 늘어난다 → 말수 몫 대비로 본다
    start: cnt.map((c, i) => (starts[i] >= 3 ? starts[i] / Math.max(1, sessions) / Math.max(1e-6, c / Math.max(1, total)) : 0)),
    night: cnt.map((c, i) => (night[i] >= 3 ? night[i] / Math.max(1, c) : 0)),
    reply: quick.map((q) => (q > 0 ? q : 0)),
    ask: cnt.map((_, i) => (question[i] >= 3 ? question[i] / Math.max(1, textMsgs[i]) : 0)),
    share2: cnt.map((c, i) => (media[i] >= 3 ? media[i] / Math.max(1, c) : 0)),
    write: cnt.map((_, i) => (textMsgs[i] >= 5 ? chars[i] / textMsgs[i] : 0)),
    emoji: cnt.map((c, i) => (emoji[i] >= 3 ? emoji[i] / Math.max(1, c) : 0)),
    call: cnt.map((_, i) => (mentionOut[i] >= 3 ? mentionOut[i] / Math.max(1, textMsgs[i]) : 0)),
    close: cnt.map((c, i) => (ends[i] >= 3 ? ends[i] / Math.max(1, sessions) / Math.max(1e-6, c / Math.max(1, total)) : 0)),
  });

  const seed = hashString(`${names.join("|")}#${total}`);
  const maxShare = Math.max(...cnt) || 1;
  const order = names.map((nm, i) => ({ i, h: hashString(nm) })).sort((x, y) => x.h - y.h);
  const hueBase = seed % 360;
  const hues = new Array<number>(n).fill(0);
  order.forEach((o, k) => (hues[o.i] = Math.round(hueBase + (k * 360) / Math.max(1, n)) % 360));

  const residents: Resident[] = names.map((name, i) => ({
    name,
    role: roles[i].role,
    second: roles[i].second,
    share: Math.round((cnt[i] / Math.max(1, total)) * 1000) / 1000,
    size: Math.round(Math.sqrt(cnt[i] / maxShare) * 1000) / 1000,
    hue: hues[i],
    nums: nums[i],
  }));

  const from = msgs.length ? msgs[0].t : 0;
  const to = msgs.length ? msgs[msgs.length - 1].t : 0;
  const stats: VillageStats = {
    messages: total,
    people: people.length,
    days: days.size,
    from,
    to,
    laughPct: pct(laughAll, total),
    nightPct: pct(nightAll, total),
    photoPct: pct(photoAll, total),
    perDay: Math.round((total / Math.max(1, days.size)) * 10) / 10,
    exchanges: T,
  };

  return { v: 1, title: opts.title ?? null, residents, others: Math.max(0, people.length - n), bonds, relations, stats, vibe: pickVibe(stats), seed, bots: [...bots] };
}

function pickVibe(st: VillageStats): VibeId {
  const cand: [VibeId, number][] = [
    ["campfire", st.nightPct / 12],
    ["fountain", st.laughPct / 25],
    ["board", st.photoPct / 8],
    ["bell", st.perDay / 150],
  ];
  cand.sort((x, y) => y[1] - x[1]);
  return cand[0][1] >= 1 ? cand[0][0] : "tree";
}

// ───────── 역할(생명체 종) 배정 ─────────
interface RoleFeats {
  share: number[];
  laugh: number[];
  start: number[];
  night: number[];
  reply: number[];
  ask: number[];
  share2: number[];
  write: number[];
  emoji: number[];
  call: number[];
  close: number[];
}

function assignRoles(n: number, f: RoleFeats): { role: RoleId; second: RoleId | null }[] {
  const meanShare = sum(f.share) / Math.max(1, n);
  const quiet = f.share.map((x) => (x > 0 && x <= meanShare * 0.5 ? meanShare / x : 0));
  const feat: Record<RoleId, number[]> = {
    chatter: f.share,
    laugher: f.laugh,
    starter: f.start,
    nightowl: f.night,
    replier: f.reply,
    asker: f.ask,
    sharer: f.share2,
    writer: f.write,
    listener: quiet,
    emoji: f.emoji,
    caller: f.call,
    closer: f.close,
  };
  // 그룹 평균 대비 몇 배인가 (1 = 평균). 너무 튀는 값은 3에서 자른다.
  const score: Record<RoleId, number[]> = {} as Record<RoleId, number[]>;
  for (const r of ROLE_IDS) {
    const xs = feat[r];
    const mean = sum(xs) / Math.max(1, n);
    // 평균의 몇 배인지를 부드럽게 눌러 담는다 (딱 자르면 동점이 생겨 순서로 정해져 버린다)
    score[r] = xs.map((x) => {
      if (!(mean > 0)) return 0;
      const ratio = x / mean;
      // 말수가 비슷하면 '수다'는 덜 특별하다 — 수다쟁이는 평균보다 확실히 많을 때만
      const adj = r === "chatter" && ratio < 1.15 ? ratio * 0.6 : ratio;
      return 3 * Math.tanh(adj / 3);
    });
  }

  const used = new Map<RoleId, number>();
  const out: { role: RoleId; second: RoleId | null }[] = new Array(n);
  const left = new Set(Array.from({ length: n }, (_, i) => i));
  while (left.size) {
    let best = -1;
    let bestRole: RoleId = "listener";
    let bestScore = -Infinity;
    for (const i of left) {
      for (const r of ROLE_IDS) {
        // 이미 나온 종은 덜 고르되(다양하게), 평균보다 못한 습관을 억지로 붙이진 않는다
        const v = score[r][i] / (1 + 0.45 * (used.get(r) ?? 0));
        if (v > bestScore + 1e-9) {
          bestScore = v;
          best = i;
          bestRole = r;
        }
      }
    }
    if (bestScore <= 0) bestRole = "chatter";
    left.delete(best);
    used.set(bestRole, (used.get(bestRole) ?? 0) + 1);
    out[best] = { role: bestRole, second: null };
  }
  for (let i = 0; i < n; i++) {
    let second: RoleId | null = null;
    let sv = 1.2;
    for (const r of ROLE_IDS) {
      if (r === out[i].role || (r === "listener" && out[i].role === "chatter") || (r === "chatter" && out[i].role === "listener")) continue;
      if (score[r][i] > sv) {
        sv = score[r][i];
        second = r;
      }
    }
    out[i].second = second;
  }
  return out;
}

// ───────── 관계 라벨 ─────────
interface RelInput {
  rep: number[][];
  fast: number[][];
  laughRep: number[][];
  qa: number[][];
  nightRep: number[][];
  banterRep: number[][];
  agreeRep: number[][];
  men: number[][];
  bonds: Bond[];
  liftOf: (a: number, b: number) => number;
  starts: number[];
  /** 사람별 글 메시지 수 (이름 부르기를 말버릇 비율로 보려고) */
  textMsgs: number[];
  /** 1분 안 답장 비율 (0..1, 답장이 적으면 -1) */
  quick: number[];
}

interface Cand {
  a: number;
  b: number;
  /** 고르는 기준 점수 */
  v: number;
  value: number;
  value2?: number;
}

function pickRelations(n: number, x: RelInput): Relation[] {
  const out: Relation[] = [];
  if (n < 2) return out;
  const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const use = new Map<string, number>();
  const can = (a: number, b: number, limit = 2) => (use.get(key(a, b)) ?? 0) < limit;
  const add = (kind: RelKind, c: Cand) => {
    out.push({ kind, a: c.a, b: c.b, value: c.value, ...(c.value2 !== undefined ? { value2: c.value2 } : {}) });
    use.set(key(c.a, c.b), (use.get(key(c.a, c.b)) ?? 0) + 1);
  };
  const ex = (a: number, b: number) => x.rep[a][b] + x.rep[b][a];
  const directed = (mtx: number[][], min: number): Cand[] => {
    const cs: Cand[] = [];
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b && mtx[a][b] >= min) cs.push({ a, b, v: mtx[a][b], value: mtx[a][b] });
    return cs;
  };
  const undirected = (f: (a: number, b: number) => Cand | null): Cand[] => {
    const cs: Cand[] = [];
    for (let a = 0; a < n; a++)
      for (let b = a + 1; b < n; b++) {
        const c = f(a, b);
        if (c) cs.push(c);
      }
    return cs;
  };

  const bestie = x.bonds[0];
  if (bestie) add("bestie", { a: bestie.a, b: bestie.b, v: 1, value: bestie.ex });

  if (n === 2) {
    // 1:1 — 두 사람 사이의 결을 본다
    const [a, b] = [0, 1];
    const st = x.starts[a] + x.starts[b];
    if (st >= 4) {
      const lead = x.starts[a] >= x.starts[b] ? a : b;
      const p = Math.round((x.starts[lead] / st) * 100);
      if (p >= 55) add("first", { a: lead, b: lead === a ? b : a, v: 1, value: p });
    }
    if (x.quick[a] >= 0 && x.quick[b] >= 0 && x.quick[a] !== x.quick[b]) {
      const q = x.quick[a] > x.quick[b] ? a : b;
      const s = q === a ? b : a;
      add("fast", { a: q, b: s, v: 1, value: Math.round(x.quick[q] * 100), value2: Math.round(x.quick[s] * 100) });
    }
    const top = (cs: Cand[]) => cs.sort((p, q) => q.v - p.v)[0];
    const lg = top(directed(x.laughRep, 3));
    if (lg) add("laugh", lg);
    const ca = x.rep[b][a] >= x.rep[a][b] ? [a, b] : [b, a]; // ca[0] 이 상대 말에 더 자주 답함
    const more = x.rep[ca[1]][ca[0]];
    const less = x.rep[ca[0]][ca[1]];
    if (more + less >= 20 && more >= less * 1.3) add("care", { a: ca[0], b: ca[1], v: 1, value: more, value2: less });
    const nt = x.nightRep[a][b] + x.nightRep[b][a];
    if (nt >= 3) add("night", { a, b, v: 1, value: nt });
    const an = top(directed(x.qa, 3));
    if (an) add("answer", an);
    const nm = top(directed(x.men, 3));
    if (nm) add("name", nm);
    const bt = x.banterRep[a][b] + x.banterRep[b][a];
    if (bt >= 3) add("banter", { a, b, v: 1, value: bt });
    const ag = top(directed(x.agreeRep, 3));
    if (ag) add("agree", ag);
    return out.slice(0, 8);
  }

  // 단톡방: 라벨마다 1등 후보를 뽑되, '2등과 차이가 큰(그 사이만의 특징인)' 라벨부터 배정한다.
  // 한 쌍에 라벨이 몰리지 않게 쌍마다 최대 2개.
  const isBestie = (a: number, b: number) => !!bestie && key(a, b) === key(bestie.a, bestie.b);
  const groups: { kind: RelKind; cands: Cand[] }[] = [
    {
      kind: "pingpong",
      cands: undirected((a, b) => {
        const e = ex(a, b);
        if (e < 10 || isBestie(a, b)) return null;
        const bal = Math.min(x.rep[a][b], x.rep[b][a]) / Math.max(1, Math.max(x.rep[a][b], x.rep[b][a]));
        const f = x.fast[a][b] + x.fast[b][a];
        const v = e * bal * (0.5 + f / e);
        return v > 0 ? { a, b, v, value: f, value2: e } : null;
      }),
    },
    { kind: "laugh", cands: directed(x.laughRep, 5) },
    { kind: "answer", cands: directed(x.qa, 5) },
    {
      kind: "night",
      cands: undirected((a, b) => {
        const v = x.nightRep[a][b] + x.nightRep[b][a];
        return v >= 4 ? { a, b, v, value: v } : null;
      }),
    },
    // 이름 부르기는 말버릇이라 '자기 말 중 그 친구 이름이 나온 비율'로 고른다 (말 많은 사람이 늘 이기지 않게)
    { kind: "name", cands: directed(x.men, 4).map((c) => ({ ...c, v: (c.value / Math.max(1, x.textMsgs[c.a])) * 100 })) },
    {
      kind: "banter",
      cands: undirected((a, b) => {
        const v = x.banterRep[a][b] + x.banterRep[b][a];
        return v >= 5 ? { a, b, v, value: v } : null;
      }),
    },
    { kind: "agree", cands: directed(x.agreeRep, 5) },
    {
      kind: "care",
      cands: x.bonds.slice(0, Math.max(3, n)).flatMap((bd) =>
        [
          [bd.a, bd.b],
          [bd.b, bd.a],
        ].flatMap(([a, b]) => {
          const more = x.rep[b][a];
          const less = x.rep[a][b];
          return more + less >= 20 && more >= less * 1.5 ? [{ a, b, v: more / Math.max(1, less), value: more, value2: less }] : [];
        }),
      ),
    },
  ];
  const dominance = (cs: Cand[]) => {
    if (!cs.length) return 0;
    const best = cs[0];
    const second = cs.find((c) => key(c.a, c.b) !== key(best.a, best.b));
    return second ? best.v / Math.max(1e-9, second.v) : 2;
  };
  groups.forEach((g) => g.cands.sort((p, q) => q.v - p.v));
  // 티격태격·맞장구는 마을에서 '행동'으로 보여 주는 라벨이라 먼저 자리를 준다. 나머지는 특징이 뚜렷한 순서.
  const FIRST: RelKind[] = ["banter", "agree"];
  groups.sort((g1, g2) => Number(FIRST.includes(g2.kind)) - Number(FIRST.includes(g1.kind)) || dominance(g2.cands) - dominance(g1.cands));
  for (const g of groups) {
    const best = g.cands[0];
    if (!best) continue;
    for (const c of g.cands) {
      if (c.v < best.v * 0.6) break; // 1등보다 한참 약하면 그 라벨은 이번엔 쉰다
      if (can(c.a, c.b)) {
        add(g.kind, c);
        break;
      }
    }
  }

  // 숨은 인연: 아직 라벨이 없는 쌍 중, 기대보다 훨씬 자주 서로 답하는 사이
  const hidden = undirected((a, b) => {
    if (ex(a, b) < 8 || !can(a, b, 1)) return null;
    const l = x.liftOf(a, b);
    return l >= 1.6 ? { a, b, v: l, value: Math.round(l * 10) / 10 } : null;
  }).sort((p, q) => q.v - p.v)[0];
  if (hidden) add("hidden", hidden);

  return out;
}
