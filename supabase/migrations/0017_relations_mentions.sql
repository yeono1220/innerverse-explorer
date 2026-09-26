-- 0017_relations_mentions.sql
-- 행성 주민(relations)의 시각 속성 캐시 — 언급 횟수 · 마지막 언급 시 감정.
--
-- 배경
--   행성 위 주민 피규어는 "언급 횟수 → 크기, 마지막 언급일 → 잠듦, 마지막 감정 → 머리 위 구슬"로
--   그린다. 진짜 출처는 일기 본문이라 프론트(src/services/relationStats.ts)가 매번 다시 계산하고,
--   여기 컬럼은 일기 전체를 들고 있지 않은 쪽(모모 프롬프트·백엔드·대시보드)을 위한 캐시다.
--   프론트 reflect()가 갱신하며, 컬럼이 없으면 조용히 건너뛴다(이 파일을 안 돌려도 앱은 동작).
--
-- 실행: Supabase SQL Editor. 멱등(백필은 다시 돌려도 같은 값).

alter table public.relations add column if not exists mention_count integer not null default 0;
alter table public.relations add column if not exists last_emotion  text;

comment on column public.relations.mention_count is '이름이 등장한 일기 수(캐시). 출처는 diary_entries.body.';
comment on column public.relations.last_emotion  is '가장 최근에 등장한 일기의 primary_label(캐시).';

-- 기존 행 백필: 본문에 이름이 나온 일기 수, 가장 최근 일기의 감정·날짜
update public.relations r
set    mention_count  = s.cnt,
       last_emotion   = s.emo,
       last_mentioned = greatest(coalesce(r.last_mentioned, s.last_at), s.last_at)
from (
  select r2.id,
         count(d.id)                                                          as cnt,
         (array_agg(d.primary_label order by d.date desc, d.created_at desc))[1] as emo,
         max(d.date)::timestamptz                                             as last_at
  from   public.relations r2
  join   public.diary_entries d
    on   d.user_id = r2.user_id
   and   d.body like '%' || r2.name || '%'
  group  by r2.id
) s
where s.id = r.id;
