// 장기 기억 (PPT 4계층 ③사실·④성향 + 관계) — Supabase에 누적/갱신.
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import { reflect as reflectApi } from "@/lib/api";
import { listDiaryEntries } from "@/services/diaryApi";
import { mentionStats } from "@/services/relationStats";
import type { DiaryEntry } from "@/store/diaryStore";

export interface FactRow {
  id: string;
  kind: string;
  key: string;
  value: string;
}
export interface RelationRow {
  id: string;
  name: string;
  relation: string;
  sentiment: string;
  /** 마지막 언급 시각(ISO). reflect 가 갱신. */
  last_mentioned: string | null;
  /** 아래 둘은 0017 마이그레이션 이후에만 값이 있다(없으면 null). 행성 주민 시각 속성의 캐시 —
   *  진짜 출처는 일기 본문이라 프론트는 services/relationStats.ts 로 매번 다시 계산한다. */
  mention_count: number | null;
  last_emotion: string | null;
}
export interface Memory {
  factSummary: string;
  personaSummary: string;
  facts: FactRow[];
  relations: RelationRow[];
}

const RELATION_COLS = "id,name,relation,sentiment,last_mentioned";
const RELATION_COLS_0017 = RELATION_COLS + ",mention_count,last_emotion";
/** 0017(mention_count/last_emotion) 미적용 DB 에서 한 번 실패하면 이후엔 기본 컬럼만 쓴다. */
let mentionColsMissing = false;
const isMissingColumn = (e: { code?: string; message?: string } | null) =>
  !!e &&
  (e.code === "42703" || e.code === "PGRST204" || /column .* does not exist|could not find .* column/i.test(e.message ?? ""));

type SB = ReturnType<typeof getSupabase>;

async function selectRelations(sb: SB, uid: string): Promise<RelationRow[]> {
  const q = (cols: string) =>
    sb.from("relations").select(cols).eq("user_id", uid).order("last_mentioned", { ascending: false });
  if (!mentionColsMissing) {
    const r = await q(RELATION_COLS_0017);
    if (!r.error) return (r.data as unknown as RelationRow[]) ?? [];
    if (!isMissingColumn(r.error)) return [];
    mentionColsMissing = true;
  }
  const r = await q(RELATION_COLS);
  const rows = (r.data as unknown as Omit<RelationRow, "mention_count" | "last_emotion">[]) ?? [];
  return rows.map((x) => ({ ...x, mention_count: null, last_emotion: null }));
}

/**
 * 행성 주민 시각 속성 캐시(0017: mention_count/last_emotion/last_mentioned)를 일기 본문 기준으로 갱신.
 * 프론트는 매번 다시 계산하지만, 모모 프롬프트·백엔드가 볼 수 있게 DB 에도 남긴다.
 * 컬럼이 없으면(0017 미적용) 한 번 실패하고 이후 건너뛴다.
 */
async function cacheMentionStats(
  sb: SB,
  uid: string,
  existing: RelationRow[],
  fresh: Array<{ name: string; relation: string; sentiment: string }>,
  entries: Array<Pick<DiaryEntry, "body" | "date" | "primary">>,
) {
  if (mentionColsMissing) return;
  const now = new Date().toISOString();
  const byName = new Map<string, { relation: string; sentiment: string; prev: RelationRow | null; fresh: boolean }>();
  for (const x of existing) byName.set(x.name, { relation: x.relation, sentiment: x.sentiment, prev: x, fresh: false });
  for (const x of fresh)
    byName.set(x.name, { relation: x.relation, sentiment: x.sentiment, prev: byName.get(x.name)?.prev ?? null, fresh: true });
  const rows: Array<Record<string, unknown>> = [];
  for (const [name, v] of byName) {
    const s = mentionStats(entries, name);
    if (s.count > 0) {
      rows.push({ user_id: uid, name, relation: v.relation, sentiment: v.sentiment, mention_count: s.count, last_emotion: s.lastEmotion, last_mentioned: s.lastDate });
    } else if (v.fresh) {
      // 모델은 찾았지만 본문에 이름이 그대로 없음(별칭 등) — 최소 1회로 두고 지금을 마지막 언급으로
      rows.push({ user_id: uid, name, relation: v.relation, sentiment: v.sentiment, mention_count: Math.max(v.prev?.mention_count ?? 0, 1), last_emotion: v.prev?.last_emotion ?? null, last_mentioned: now });
    }
  }
  if (!rows.length) return;
  const { error } = await sb.from("relations").upsert(rows, { onConflict: "user_id,name" });
  if (error) {
    if (isMissingColumn(error)) mentionColsMissing = true;
    else console.warn("[memory] 주민 캐시 갱신 실패:", error.message);
  }
}

export async function getMemory(): Promise<Memory | null> {
  if (!isSupabaseConfigured) return null;
  const sb = getSupabase();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return null;
  const [prof, facts, rels] = await Promise.all([
    sb.from("profiles").select("fact_summary,persona_summary").eq("id", u.user.id).maybeSingle(),
    sb.from("user_facts").select("id,kind,key,value").eq("user_id", u.user.id).order("updated_at", { ascending: false }),
    selectRelations(sb, u.user.id),
  ]);
  return {
    factSummary: prof.data?.fact_summary ?? "",
    personaSummary: prof.data?.persona_summary ?? "",
    facts: (facts.data as FactRow[]) ?? [],
    relations: rels,
  };
}

/** 모모 프롬프트에 넣을 압축 프로필 한 줄. */
export function memoryPromptBlock(m: Memory | null): string {
  if (!m) return "";
  const parts: string[] = [];
  if (m.factSummary) parts.push(m.factSummary);
  if (m.personaSummary) parts.push(m.personaSummary);
  if (m.facts.length) parts.push("사실: " + m.facts.slice(0, 8).map((f) => `${f.key}=${f.value}`).join(", "));
  if (m.relations.length)
    parts.push(
      "관계: " +
        m.relations
          .slice(0, 6)
          .map((r) => `${r.name}(${r.relation}${r.mention_count && r.mention_count > 1 ? `·${r.mention_count}회` : ""})`)
          .join(", "),
    );
  return parts.join(" / ");
}

/** 최근 일기로 사실/성향/관계를 추출해 누적 갱신 (일기 저장 후 비동기 호출). */
export async function reflect(): Promise<void> {
  if (!isSupabaseConfigured) return;
  const sb = getSupabase();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return;
  const uid = u.user.id;

  const recent = await listDiaryEntries();
  if (!recent.length) return;
  const cur = await getMemory();

  const r = await reflectApi({
    diaries: recent.slice(0, 10).map((d) => d.body),
    fact_summary: cur?.factSummary,
    persona_summary: cur?.personaSummary,
  });

  await sb.from("profiles").update({ fact_summary: r.fact_summary, persona_summary: r.persona_summary }).eq("id", uid);

  if (r.facts?.length) {
    await sb.from("user_facts").upsert(
      r.facts.map((f) => ({ user_id: uid, kind: f.kind, key: f.key, value: f.value, updated_at: new Date().toISOString() })),
      { onConflict: "user_id,key" },
    );
  }
  if (r.relations?.length) {
    await sb.from("relations").upsert(
      r.relations.map((x) => ({ user_id: uid, name: x.name, relation: x.relation, sentiment: x.sentiment, last_mentioned: new Date().toISOString() })),
      { onConflict: "user_id,name" },
    );
  }
  await cacheMentionStats(sb, uid, cur?.relations ?? [], r.relations ?? [], recent);
  void refreshRelations();
}

/** 행성 주민 캐시 갱신 (순환 import 방지를 위해 동적 로드) */
async function refreshRelations() {
  try {
    const m = await import("@/store/relationsStore");
    m.useRelationsStore.getState().reset();
    await m.useRelationsStore.getState().load();
  } catch {
    /* ignore */
  }
}

export async function deleteFact(id: string): Promise<void> {
  await getSupabase().from("user_facts").delete().eq("id", id);
}
export async function deleteRelation(id: string): Promise<void> {
  await getSupabase().from("relations").delete().eq("id", id);
  void refreshRelations();
}
