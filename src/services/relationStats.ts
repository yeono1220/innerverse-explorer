// 행성 주민(relations)의 시각 속성을 "일기 본문"에서 직접 계산한다.
//   · 언급 횟수 → 피규어 크기, 마지막 언급일 → 잠듦(30일), 마지막 언급 시 감정 → 머리 위 구슬
//   · DB(relations.mention_count / last_emotion, 0017)는 캐시일 뿐이라, 일기 전체를 들고 있는
//     프론트에서는 항상 여기서 다시 계산하고 DB 값은 일기가 아직 안 실렸을 때의 폴백으로만 쓴다.
import type { DiaryEntry, EmotionLabel } from "@/store/diaryStore";
import type { RelationRow } from "@/services/memory";

export interface MentionStats {
  /** 이름이 등장한 일기 수 */
  count: number;
  /** 가장 최근에 등장한 일기의 대표 감정 */
  lastEmotion: EmotionLabel | null;
  /** 가장 최근에 등장한 일기의 날짜(ISO) */
  lastDate: string | null;
}

/** 이 날짜(일) 넘게 언급이 없으면 주민이 '잠든다' */
export const SLEEP_AFTER_DAYS = 30;
/** 행성에 표시하는 최대 인원 (언급 순) */
export const MAX_RESIDENTS = 12;

type EntryLike = Pick<DiaryEntry, "body" | "date" | "primary">;

/** '팀장님' → ['팀장님', '팀장'] — 호칭·조사를 떼고도 찾는다. */
export function nameVariants(name: string): string[] {
  const n = name.trim();
  if (!n) return [];
  const out = [n];
  const stripped = n.replace(/(님|씨|이|아|야)$/, "");
  if (stripped.length >= 2 && stripped !== n) out.push(stripped);
  return out;
}

export function mentionStats(entries: readonly EntryLike[], name: string): MentionStats {
  const vars = nameVariants(name);
  if (!vars.length) return { count: 0, lastEmotion: null, lastDate: null };
  let count = 0;
  let last: { date: string; primary: EmotionLabel } | null = null;
  for (const e of entries) {
    const body = e.body ?? "";
    if (!vars.some((v) => body.includes(v))) continue;
    count += 1;
    if (!last || e.date > last.date) last = { date: e.date, primary: e.primary };
  }
  return { count, lastEmotion: last?.primary ?? null, lastDate: last?.date ?? null };
}

export type RelationKind = "family" | "friend" | "work" | "lover" | "other";

/** 관계 유형 — 머리 장식 하나를 고르는 데만 쓴다. relation 과 name 을 합쳐 판정. */
export function relationKind(text: string | null | undefined): RelationKind {
  const r = text ?? "";
  if (/연인|애인|남친|여친|남자친구|여자친구|썸|배우자|남편|아내|와이프/.test(r)) return "lover";
  if (/가족|엄마|아빠|어머니|아버지|부모|형|누나|언니|오빠|동생|할머니|할아버지|이모|삼촌|고모|외?할/.test(r))
    return "family";
  if (/친구|절친|베프|동기|룸메|짝꿍/.test(r)) return "friend";
  if (/동료|상사|팀장|선배|후배|교수|선생|쌤|사장|대표|회사|직장|사수|부장|과장|매니저|고객|클라이언트/.test(r))
    return "work";
  return "other";
}

/** 언급 횟수 → 피규어 배율 0.8~1.3 (1회=0.8, 10회 이상=1.3). 정보 없음(0)은 1.0 */
export function sizeFactor(count: number): number {
  if (count <= 0) return 1;
  return 0.8 + 0.5 * Math.min(1, (count - 1) / 9);
}

export interface Resident extends RelationRow {
  count: number;
  lastEmotion: string | null;
  lastDate: string | null;
  sleeping: boolean;
  kind: RelationKind;
  conflict: boolean;
}

/**
 * relations 행 + 일기 → 행성 주민. 일기에서 계산한 값이 우선, 없으면 DB 캐시, 그래도 없으면 기본.
 * 언급 많은 순(동률이면 최근 순)으로 정렬해 돌려준다.
 */
export function decorateRelations(rows: readonly RelationRow[], entries: readonly EntryLike[], now = Date.now()): Resident[] {
  const out = rows.map<Resident>((r) => {
    const s = entries.length ? mentionStats(entries, r.name) : { count: 0, lastEmotion: null, lastDate: null };
    const count = s.count || r.mention_count || 0;
    const lastEmotion = s.lastEmotion ?? r.last_emotion ?? null;
    const lastDate = s.lastDate ?? r.last_mentioned ?? null;
    const ms = lastDate ? Date.parse(lastDate) : NaN;
    const sleeping = Number.isFinite(ms) ? (now - ms) / 86_400_000 > SLEEP_AFTER_DAYS : false;
    return {
      ...r,
      count,
      lastEmotion,
      lastDate,
      sleeping,
      kind: relationKind(`${r.relation ?? ""} ${r.name}`),
      conflict: /갈등|부정|불편|싫/.test(r.sentiment ?? ""),
    };
  });
  out.sort((a, b) => b.count - a.count || (b.lastDate ?? "").localeCompare(a.lastDate ?? ""));
  return out;
}
