// 관계 마을의 말들 (종 이름·관계 라벨·분위기·한 줄 설명). 판단·순위 대신 좋은 쪽으로만 말한다.
import type { Relation, RelKind, Resident, RoleId, VibeId, VillageModel } from "./analyze";

export interface SpeciesInfo {
  name: string;
  icon: string;
  tag: string;
  desc: string;
  trait: string;
}

export const SPECIES: Record<RoleId, SpeciesInfo> = {
  chatter: { name: "재잘새", icon: "🐦", tag: "말문을 여는 수다쟁이 새", desc: "이 방의 대화를 제일 많이 채워요.", trait: "수다" },
  laugher: { name: "깔깔버섯", icon: "🍄", tag: "ㅋㅋ가 피어나는 버섯", desc: "누가 무슨 말을 해도 제일 잘 웃어 줘요.", trait: "웃음" },
  starter: { name: "반짝여우", icon: "🦊", tag: "대화에 불을 붙이는 여우", desc: "조용한 방에 먼저 말을 걸어요.", trait: "먼저 말 걸기" },
  nightowl: { name: "달밤부엉", icon: "🦉", tag: "새벽을 지키는 부엉이", desc: "모두 잠든 시간에도 깨어 있어요.", trait: "새벽 감성" },
  replier: { name: "답장토끼", icon: "🐰", tag: "귀가 밝은 토끼", desc: "말이 끝나기 무섭게 답장이 와요.", trait: "빠른 답장" },
  asker: { name: "물음달팽이", icon: "🐌", tag: "궁금한 게 많은 달팽이", desc: "질문으로 대화를 이어 가요.", trait: "질문" },
  sharer: { name: "찰칵게", icon: "🦀", tag: "사진을 물어 오는 게", desc: "사진과 링크를 제일 많이 나눠요.", trait: "사진·링크" },
  writer: { name: "두루마리용", icon: "🐉", tag: "긴 이야기를 품은 용", desc: "한 번 말하면 길고 깊게 말해요.", trait: "긴 글" },
  listener: { name: "이끼곰", icon: "🐻", tag: "조용히 듣는 곰", desc: "말은 적어도 늘 이 방에 있어요.", trait: "경청" },
  emoji: { name: "방울해파리", icon: "✨", tag: "이모지를 띄우는 해파리", desc: "말 대신 표정으로 마음을 전해요.", trait: "이모지" },
  caller: { name: "다정고슴도치", icon: "🦔", tag: "이름을 불러 주는 고슴도치", desc: "친구들 이름을 제일 많이 불러요.", trait: "이름 부르기" },
  closer: { name: "마무리거북", icon: "🐢", tag: "대화를 포근히 닫는 거북", desc: "하루의 마지막 인사를 맡아요.", trait: "마무리" },
};

/** 주민 1명 카드의 한 줄: "이 방 ○○ 담당" */
export const DUTY: Record<RoleId, string> = {
  chatter: "수다",
  laugher: "웃음",
  starter: "첫마디",
  nightowl: "새벽",
  replier: "칼답",
  asker: "질문",
  sharer: "사진",
  writer: "장문",
  listener: "경청",
  emoji: "이모지",
  caller: "이름 불러 주기",
  closer: "마무리",
};

export const ACCESSORY_NAME: Record<RoleId, string> = {
  chatter: "작은 말풍선",
  laugher: "반짝이",
  starter: "깃발",
  nightowl: "초승달",
  replier: "날개",
  asker: "더듬이 전구",
  sharer: "목걸이 카메라",
  writer: "깃펜",
  listener: "새싹",
  emoji: "별",
  caller: "하트 배지",
  closer: "등불",
};

export const RELATION: Record<RelKind, { title: string; icon: string }> = {
  bestie: { title: "단짝", icon: "💞" },
  pingpong: { title: "티키타카", icon: "⚡" },
  laugh: { title: "웃음 공급자", icon: "😆" },
  answer: { title: "든든한 답장러", icon: "📮" },
  night: { title: "새벽 동지", icon: "🌙" },
  name: { title: "이름 부르는 사이", icon: "📛" },
  hidden: { title: "숨은 인연", icon: "🔮" },
  care: { title: "더 챙기는 쪽", icon: "💌" },
  first: { title: "먼저 말 거는 쪽", icon: "👋" },
  fast: { title: "답장 속도", icon: "🏃" },
  banter: { title: "티격태격 찐친", icon: "💢" },
  agree: { title: "맞장구 콤비", icon: "🙌" },
};

export const VIBE: Record<VibeId, { name: string; line: string }> = {
  tree: { name: "마을 나무", line: "잔잔하게 오래가는 마을" },
  fountain: { name: "웃음 분수", line: "웃음이 끊이지 않는 마을" },
  campfire: { name: "새벽 모닥불", line: "밤이 깊을수록 따뜻해지는 마을" },
  board: { name: "사진 게시판", line: "추억을 차곡차곡 붙이는 마을" },
  bell: { name: "수다 종탑", line: "하루 종일 종이 울리는 마을" },
};

// ───────── 조사 (받침 있으면 앞, 없으면 뒤) ─────────
function hasBatchim(word: string): boolean {
  const ch = word.trim().slice(-1);
  const c = ch.charCodeAt(0) - 0xac00;
  if (c < 0 || c > 11171) return false;
  return c % 28 !== 0;
}
export const jo = (word: string, withB: string, withoutB: string) => `${word}${hasBatchim(word) ? withB : withoutB}`;
const iga = (w: string) => jo(w, "이", "가");
const wagwa = (w: string) => jo(w, "과", "와");
const eunneun = (w: string) => jo(w, "은", "는");

export const fmt = (n: number) => Math.round(n).toLocaleString("ko-KR");
export const secs = (s: number) => (s < 60 ? `${Math.max(1, Math.round(s))}초` : `${Math.round(s / 60)}분`);

/** 공개용 이름 가리기: 첫 글자만 남긴다 (김민지 → 김**, 민지 → 민*) */
export function maskName(name: string): string {
  const chars = [...name.replace(/\s+/g, "")];
  if (!chars.length) return "*";
  return chars[0] + "*".repeat(Math.min(2, Math.max(1, chars.length - 1)));
}

export function villageName(m: VillageModel, hideTitle = false): string {
  return !hideTitle && m.title ? `${m.title} 마을` : "우리 마을";
}

export function relationLine(r: Relation, names: string[]): string {
  const A = names[r.a] ?? "?";
  const B = names[r.b] ?? "?";
  switch (r.kind) {
    case "bestie":
      return `${wagwa(A)} ${B}, 서로 주고받은 답장만 ${fmt(r.value)}번이에요.`;
    case "pingpong":
      return `${A} ↔ ${B}, 1분 안에 답한 게 ${fmt(r.value)}번. 말이 끝나기 무섭게 주고받아요.`;
    case "laugh":
      return `${iga(A)} 말하면 ${iga(B)} 웃어요. ㅋㅋ로 답한 게 ${fmt(r.value)}번.`;
    case "answer":
      return `${A}의 질문엔 ${iga(B)} 답해요. 받아 준 질문 ${fmt(r.value)}개.`;
    case "night":
      return `${wagwa(A)} ${B}, 자정 넘어 주고받은 답장 ${fmt(r.value)}번.`;
    case "name":
      return `${iga(A)} ${B} 이름을 ${fmt(r.value)}번 불렀어요.`;
    case "hidden":
      return `${wagwa(A)} ${B}, 말수는 적어도 서로에게 답하는 비율이 평균의 ${r.value}배예요.`;
    case "care":
      return `${iga(A)} ${B} 말에 더 자주 답해요 (${A} ${fmt(r.value)} : ${B} ${fmt(r.value2 ?? 0)}).`;
    case "first":
      return `대화 ${r.value}%를 ${iga(A)} 먼저 시작해요.`;
    case "fast":
      return `${eunneun(A)} 답장의 ${r.value}%를 1분 안에 보내요 (${B} ${r.value2 ?? 0}%).`;
    case "banter":
      return `${wagwa(A)} ${B}, 서로 #$%! 해 가며 받아친 게 ${fmt(r.value)}번. 친하니까 가능한 사이예요.`;
    case "agree":
      return `${iga(A)} 말하면 ${iga(B)} "ㄹㅇ 인정!" — 맞장구로 받아 준 게 ${fmt(r.value)}번.`;
  }
}

/** 관계 라벨의 짧은 대상 표기 (카드·말풍선용) */
export function relationWho(r: Relation, names: string[]): string {
  const directed = r.kind === "laugh" || r.kind === "answer" || r.kind === "name" || r.kind === "care" || r.kind === "first" || r.kind === "fast" || r.kind === "agree";
  return `${names[r.a] ?? "?"} ${directed ? "→" : "↔"} ${names[r.b] ?? "?"}`;
}

export function residentFacts(m: VillageModel, i: number, names: string[]): string[] {
  const r: Resident = m.residents[i];
  const f: string[] = [`메시지 ${fmt(r.nums.msgs)}개 · 방의 ${Math.round(r.share * 100)}%`];
  if (r.nums.quickPct >= 0) f.push(`답장의 ${Math.round(r.nums.quickPct)}%가 1분 안에`);
  const habits = [
    r.nums.laughPct >= 5 ? `웃음 ${r.nums.laughPct}%` : "",
    r.nums.nightPct >= 3 ? `새벽 ${r.nums.nightPct}%` : "",
    r.nums.questionPct >= 5 ? `질문 ${r.nums.questionPct}%` : "",
    r.nums.mediaPct >= 3 ? `사진·링크 ${r.nums.mediaPct}%` : "",
  ].filter(Boolean);
  if (habits.length) f.push(habits.join(" · "));
  const best = m.bonds.find((b) => b.a === i || b.b === i);
  if (best) f.push(`제일 가까운 이웃: ${names[best.a === i ? best.b : best.a]}`);
  return f;
}

export function periodText(m: VillageModel): string {
  if (!m.stats.from || !m.stats.to) return "";
  const d = (t: number) => {
    const x = new Date(t);
    return `${x.getFullYear()}.${x.getMonth() + 1}.${x.getDate()}`;
  };
  return `${d(m.stats.from)} ~ ${d(m.stats.to)}`;
}
