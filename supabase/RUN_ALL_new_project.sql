-- INNERVERSE 새 Supabase 프로젝트 전체 스키마 (2026-11-10 생성)
-- 새 프로젝트의 SQL Editor 에 전체 붙여넣기 → Run. 'Potential issue detected' 경고가 뜨면 Run query.
-- 순서: 0001~0011 → 0013(두 개) → 0014~0017 → 0012(시드 RPC는 0015·0016 컬럼을 쓰므로 맨 마지막).
-- 원본은 supabase/migrations/ 이며, 이 파일은 그 내용을 순서대로 이어 붙인 것이다.


-- ==================== 0001_init.sql ====================

-- INNERVERSE 2.0 — 초기 스키마 + RLS
-- 출처: BACKEND_AI_PLAN.md 2절. Supabase(Postgres) 기준.
-- 적용: supabase db push  /  또는 SQL editor 에 그대로 실행.
--
-- RLS 원칙(2절): 기본 user_id = auth.uid() 만 읽기/쓰기.
--   친구·방문 가능한 행성만 예외적 읽기. 일기 원문은 동의 통과 + 마스킹 후에만 집계.
-- 5감정 키(pos/calm/ten/sad/emp)는 절대 불변.

create extension if not exists "pgcrypto";

-- ─────────────────────────────────────────────────────────────
-- updated_at 자동 갱신 트리거 함수
-- ─────────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;

-- ─────────────────────────────────────────────────────────────
-- 1) 유저 프로필  (auth.users 와 1:1)
-- ─────────────────────────────────────────────────────────────
create table if not exists public.users (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text,
  nickname      text,
  streak        int  not null default 0,
  growth_stage  int  not null default 1 check (growth_stage between 1 and 7), -- StageMomo
  plan          text not null default 'free' check (plan in ('free','premium')),
  consent_level int  not null default 100 check (consent_level in (0,70,100)), -- 데이터 개방 비율
  coins         int  not null default 0,
  created_at    timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- 2) 일기 (멀티모달)
-- ─────────────────────────────────────────────────────────────
create table if not exists public.diaries (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  text       text,
  audio_url  text,
  photo_url  text,
  source     text not null default 'text' check (source in ('text','voice','photo')),
  input_meta jsonb,  -- {duration, typing_speed, paste_ratio, edit_count} ← 조작 검증
  created_at timestamptz not null default now()
);
create index if not exists diaries_user_idx on public.diaries(user_id, created_at desc);

-- ─────────────────────────────────────────────────────────────
-- 3) 감정 분석 결과 (5감정)
-- ─────────────────────────────────────────────────────────────
create table if not exists public.emotion_analyses (
  id           uuid primary key default gen_random_uuid(),
  diary_id     uuid not null references public.diaries(id) on delete cascade,
  user_id      uuid not null references public.users(id) on delete cascade,
  pos int not null default 0 check (pos between 0 and 100),
  calm int not null default 0 check (calm between 0 and 100),
  ten int not null default 0 check (ten between 0 and 100),
  sad int not null default 0 check (sad between 0 and 100),
  emp int not null default 0 check (emp between 0 and 100),
  dominant     text check (dominant in ('bloom','calm','tense','wither','void')),
  keywords     jsonb,
  crisis_score float not null default 0,  -- 0~1 위기 신호
  created_at   timestamptz not null default now()
);
create index if not exists emo_user_idx on public.emotion_analyses(user_id, created_at desc);

-- ─────────────────────────────────────────────────────────────
-- 4) 행성 현재 상태
-- ─────────────────────────────────────────────────────────────
create table if not exists public.planets (
  user_id    uuid primary key references public.users(id) on delete cascade,
  branch     text check (branch in ('bloom','calm','tense','wither','void')),
  color      text,
  stage      int not null default 1,
  updated_at timestamptz not null default now()
);
create trigger planets_set_updated before update on public.planets
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- 5) 소셜
-- ─────────────────────────────────────────────────────────────
create table if not exists public.friends (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  friend_id  uuid not null references public.users(id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  unique (user_id, friend_id)
);

create table if not exists public.planet_visits (
  id          uuid primary key default gen_random_uuid(),
  visitor_id  uuid not null references public.users(id) on delete cascade,
  host_id     uuid not null references public.users(id) on delete cascade,
  coins_spent int not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.hearts (
  id         uuid primary key default gen_random_uuid(),
  from_user  uuid not null references public.users(id) on delete cascade,
  to_user    uuid not null references public.users(id) on delete cascade,
  diary_id   uuid references public.diaries(id) on delete set null,
  kind       text,  -- 위로의 하트(유료 아이템) 종류
  created_at timestamptz not null default now()
);

create table if not exists public.exchange_diaries (
  id         uuid primary key default gen_random_uuid(),
  user_a     uuid not null references public.users(id) on delete cascade,
  user_b     uuid not null references public.users(id) on delete cascade,
  diary_a    uuid references public.diaries(id) on delete set null,
  diary_b    uuid references public.diaries(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- 6) 케어 (닥터컨텍)
-- ─────────────────────────────────────────────────────────────
create table if not exists public.crisis_events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  diary_id   uuid references public.diaries(id) on delete set null,
  risk_score float not null default 0,
  signal     text,
  action     text check (action in ('escalated','dismissed')),  -- 사용자 선택
  created_at timestamptz not null default now()
);

create table if not exists public.counselors (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  specialty  text,
  type       text check (type in ('counselor','psychiatry')),  -- 상담사|정신과
  rating     float,
  is_partner boolean not null default false
);

create table if not exists public.bookings (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.users(id) on delete cascade,
  counselor_id uuid references public.counselors(id) on delete set null,
  status       text not null default 'pending',
  scheduled_at timestamptz,
  fee          int,
  commission   int,  -- 중개 수수료 (B2B2C 캐시카우)
  created_at   timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- 7) 결제 / 데이터 권한
-- ─────────────────────────────────────────────────────────────
create table if not exists public.transactions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  amount     int not null default 0,
  kind       text check (kind in ('coin','subscription','item')),
  created_at timestamptz not null default now()
);

create table if not exists public.consents (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.users(id) on delete cascade,
  scope         text,
  granted       boolean not null default false,
  masking_level int not null default 0,
  updated_at    timestamptz not null default now()
);
create trigger consents_set_updated before update on public.consents
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- 8) 주간 리뷰
-- ─────────────────────────────────────────────────────────────
create table if not exists public.weekly_reviews (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.users(id) on delete cascade,
  week            date,
  summary         text,
  dominant        text check (dominant in ('bloom','calm','tense','wither','void')),
  recommendations jsonb,
  created_at      timestamptz not null default now()
);

-- ═════════════════════════════════════════════════════════════
-- RLS
-- ═════════════════════════════════════════════════════════════
alter table public.users            enable row level security;
alter table public.diaries          enable row level security;
alter table public.emotion_analyses enable row level security;
alter table public.planets          enable row level security;
alter table public.friends          enable row level security;
alter table public.planet_visits    enable row level security;
alter table public.hearts           enable row level security;
alter table public.exchange_diaries enable row level security;
alter table public.crisis_events    enable row level security;
alter table public.counselors       enable row level security;
alter table public.bookings         enable row level security;
alter table public.transactions     enable row level security;
alter table public.consents         enable row level security;
alter table public.weekly_reviews   enable row level security;

-- 본인 행만 (id = auth.uid())
create policy users_self on public.users
  for all using (id = auth.uid()) with check (id = auth.uid());

-- 본인 소유(user_id = auth.uid()) 전용 — 민감 데이터
create policy diaries_owner on public.diaries
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy emo_owner on public.emotion_analyses
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy crisis_owner on public.crisis_events
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy bookings_owner on public.bookings
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy tx_owner on public.transactions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy consents_owner on public.consents
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy weekly_owner on public.weekly_reviews
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 행성: 쓰기는 본인만, 읽기는 인증 유저 누구나(친구 방문 허용)
create policy planets_write on public.planets
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy planets_read on public.planets
  for select using (auth.role() = 'authenticated');

-- 양자 관계 테이블: 당사자만
create policy friends_party on public.friends
  for all using (user_id = auth.uid() or friend_id = auth.uid())
  with check (user_id = auth.uid());
create policy visits_party on public.planet_visits
  for all using (visitor_id = auth.uid() or host_id = auth.uid())
  with check (visitor_id = auth.uid());
create policy hearts_party on public.hearts
  for all using (from_user = auth.uid() or to_user = auth.uid())
  with check (from_user = auth.uid());
create policy exchange_party on public.exchange_diaries
  for all using (user_a = auth.uid() or user_b = auth.uid())
  with check (user_a = auth.uid() or user_b = auth.uid());

-- 상담사 목록: 인증 유저 읽기 전용 (쓰기는 서비스 롤로만)
create policy counselors_read on public.counselors
  for select using (auth.role() = 'authenticated');


-- ==================== 0002_social_and_seed.sql ====================

-- INNERVERSE 2.0 — Phase 2/3 보강: 공개 프로필 뷰 · 상담사 시드 · 코인 RPC
-- 0001_init.sql 적용 후 실행.

-- ─────────────────────────────────────────────────────────────
-- 공개 프로필 뷰 (소셜용) — 민감정보(email) 제외, nickname/성장단계만 노출.
-- users 본체는 self-only RLS 유지. 친구 닉네임 등은 이 뷰로만 읽는다.
-- ─────────────────────────────────────────────────────────────
create or replace view public.user_cards as
  select id, nickname, growth_stage
  from public.users;

grant select on public.user_cards to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 코인 차감 (원자적). 잔액 부족이면 예외. security definer 지만 auth.uid() 로 스코프됨.
-- 행성 방문·위로의 하트 등 C2C 결제에 사용.
-- ─────────────────────────────────────────────────────────────
create or replace function public.spend_coins(amount int, reason text default 'coin')
returns int
language plpgsql
security definer
set search_path = public
as $$
declare bal int;
begin
  if amount < 0 then raise exception 'amount must be >= 0'; end if;
  select coins into bal from public.users where id = auth.uid() for update;
  if bal is null then raise exception 'profile not found'; end if;
  if bal < amount then raise exception 'insufficient coins'; end if;
  update public.users set coins = bal - amount where id = auth.uid();
  insert into public.transactions(user_id, amount, kind)
    values (auth.uid(), -amount, case when reason in ('coin','subscription','item') then reason else 'coin' end);
  return bal - amount;
end; $$;

grant execute on function public.spend_coins(int, text) to authenticated;

-- 코인 적립 (출석 보상 등)
create or replace function public.add_coins(amount int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare bal int;
begin
  update public.users set coins = coins + greatest(0, amount) where id = auth.uid()
    returning coins into bal;
  insert into public.transactions(user_id, amount, kind) values (auth.uid(), greatest(0, amount), 'coin');
  return bal;
end; $$;

grant execute on function public.add_coins(int) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 상담사 / 정신과 시드 (counselors 는 인증 유저 공개읽기)
-- ⚠️ 데모 데이터. 실제 제휴 시 교체.
-- ─────────────────────────────────────────────────────────────
insert into public.counselors (name, specialty, type, rating, is_partner) values
  ('마음돌봄 심리상담센터', '불안·우울 · CBT',        'counselor',  4.8, true),
  ('서울온마음 정신건강의학과', '비대면 진료 · 약물상담', 'psychiatry', 4.7, true),
  ('연(緣) 상담연구소',      '대인관계 · 청년',        'counselor',  4.6, true),
  ('숲속정신건강의학과의원', '수면·번아웃',            'psychiatry', 4.5, false),
  ('토닥 EAP 상담',         '직장 스트레스 · EAP',     'counselor',  4.4, false)
on conflict do nothing;


-- ==================== 0003_app.sql ====================

-- INNERVERSE 앱 — 인증 연동용 테이블 (profiles + diary_entries) + RLS
-- 앱 프론트의 userStore / diaryStore 데이터 모델에 1:1 대응.
-- Supabase SQL Editor 에 그대로 실행. (0001/0002 와 독립적으로 동작)

create extension if not exists "pgcrypto";

-- ── 프로필 (userStore 대응) ──
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  email        text,
  nickname     text,
  planet_color text default 'green' check (planet_color in ('green','purple','blue','amber','love','void')),
  planet_name  text,
  level        int  default 7,
  streak       int  default 0,
  stardust     int  default 132,
  created_at   timestamptz default now()
);

-- ── 일기 (diaryStore.DiaryEntry 대응) ──
create table if not exists public.diary_entries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  date          date,
  preview       text,
  body          text,
  audio_sec     int  default 0,
  emotions      jsonb,          -- [{ "label": "차분", "pct": 48 }, ...]
  keywords      jsonb,          -- ["카페","휴식",...]
  primary_label text,           -- 'primary'는 예약어라 별칭 사용
  crisis_score  float default 0,
  created_at    timestamptz default now()
);
create index if not exists diary_entries_user_idx on public.diary_entries(user_id, created_at desc);

-- ── RLS: 본인 데이터만 ──
alter table public.profiles      enable row level security;
alter table public.diary_entries enable row level security;

create policy profiles_self on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

create policy diary_owner on public.diary_entries
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 가입 시 프로필 자동 생성 (auth.users insert → profiles)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, nickname, planet_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'nickname', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'nickname', '나') || '의 행성'
  )
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ==================== 0004_rag.sql ====================

-- INNERVERSE — RAG (장기 기억) : pgvector 의미검색
-- PPT 아키텍처 ②장기기억(일기=기억 1조각, pgvector 의미검색) 구현.
-- 0003_app.sql 적용 후 실행.

-- 1) pgvector 확장
create extension if not exists vector;

-- 2) 일기에 임베딩 컬럼 (Gemini text-embedding-004 = 768차원)
alter table public.diary_entries
  add column if not exists embedding vector(768);

-- 3) 의미검색 RPC — 내 일기 중 쿼리와 가장 가까운 top N.
--    sql/stable + invoker 권한 → diary_entries RLS(user_id=auth.uid())가 그대로 적용되어
--    남의 일기는 절대 검색되지 않음.
create or replace function public.match_diaries(
  query_embedding vector(768),
  match_count int default 3
)
returns table (id uuid, body text, primary_label text, date date, similarity float)
language sql
stable
as $$
  select
    d.id,
    d.body,
    d.primary_label,
    d.date,
    1 - (d.embedding <=> query_embedding) as similarity
  from public.diary_entries d
  where d.user_id = auth.uid()
    and d.embedding is not null
  order by d.embedding <=> query_embedding
  limit greatest(1, match_count);
$$;

grant execute on function public.match_diaries(vector, int) to authenticated;

-- (선택) 임베딩 검색 인덱스 — 데이터 많아지면 성능↑. 적어도 무방.
-- create index if not exists diary_entries_embedding_idx
--   on public.diary_entries using ivfflat (embedding vector_cosine_ops) with (lists = 100);


-- ==================== 0005_memory.sql ====================

-- INNERVERSE — 장기 기억 4계층 (PPT 765:852 구현)
-- ① 단기(대화)=비저장, ② 장기(일기+벡터)=0004, ③ 사실 요약, ④ 성향 요약
--   + 구조화된 사실/관계/시계열 지표.
-- 0003/0004 적용 후 실행.

-- ③④ 요약 (프로필에 한 단락씩 누적)
alter table public.profiles add column if not exists fact_summary text;     -- ③ 사실 요약
alter table public.profiles add column if not exists persona_summary text;  -- ④ 성향·패턴 요약

-- ③ 구조화된 사실 (직업·거주지·키 등)
create table if not exists public.user_facts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  kind            text default 'slow' check (kind in ('permanent', 'slow', 'tracked')),
  key             text not null,                 -- '직업','거주지','키' …
  value           text,
  confidence      float default 0.7,
  source_diary_id uuid references public.diary_entries(id) on delete set null,
  updated_at      timestamptz default now(),
  unique (user_id, key)
);

-- 관계 그래프 (사람별 노드)
create table if not exists public.relations (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  name           text not null,
  relation       text,        -- 친구·상사·가족 …
  sentiment      text,        -- 긍정·중립·갈등 …
  note           text,
  last_mentioned timestamptz default now(),
  unique (user_id, name)
);

-- 시계열 지표 (키·몸무게·수면 …) — 추세 추적용
create table if not exists public.body_metrics (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  date       date default current_date,
  kind       text,   -- 'weight'|'sleep'|'height' …
  value      float,
  created_at timestamptz default now()
);
create index if not exists body_metrics_user_idx on public.body_metrics(user_id, kind, date);

-- RLS: 본인 데이터만
alter table public.user_facts   enable row level security;
alter table public.relations    enable row level security;
alter table public.body_metrics enable row level security;

create policy user_facts_owner on public.user_facts
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy relations_owner on public.relations
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy body_metrics_owner on public.body_metrics
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());


-- ==================== 0006_momo_chat.sql ====================

-- INNERVERSE — momo 대화 저장 + 대화→당일 일기 자동생성 파이프라인
-- 0005_memory.sql 적용 후 실행.
--
-- 설계: '롤링 실드(rolling seal)' 모델 —
--   · 당일 데이터(챗/일기)는 평문 → 모델(AI)이 접근 가능
--   · 과거 데이터는 봉인(sealed=true) → 이후 암호문(content_enc/body_enc)만 접근
--   (실제 암호화 배선은 후속 슬라이스. 여기선 경계·봉인 컬럼만 미리 둔다.)

-- 1) momo 대화 턴 저장 (RAG 소스 + 당일 일기 자동생성 소스)
create table if not exists public.momo_messages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  day         date not null default current_date,          -- 당일/과거 경계
  role        text not null check (role in ('user','momo')),
  content     text not null,                                -- 당일=평문, 과거=봉인 대상
  emo         text,                                         -- 감정 태그(선택)
  embedding   vector(768),                                  -- RAG(선택)
  sealed      boolean not null default false,               -- 과거 봉인 여부
  sealed_at   timestamptz,
  content_enc jsonb,                                        -- 봉인 시 암호문 {iv,ct} (후속)
  created_at  timestamptz not null default now()
);
create index if not exists momo_messages_user_day_idx on public.momo_messages(user_id, day);

alter table public.momo_messages enable row level security;
create policy momo_messages_owner on public.momo_messages
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 2) diary_entries: 출처 + 봉인 컬럼 (당일/과거 모델)
alter table public.diary_entries add column if not exists source     text default 'manual';   -- manual|momo_chat|voice|photo
alter table public.diary_entries add column if not exists sealed     boolean not null default false;
alter table public.diary_entries add column if not exists sealed_at  timestamptz;
alter table public.diary_entries add column if not exists body_enc   jsonb;                    -- 봉인 시 {iv,ct}

-- 3) momo 대화 의미검색 RPC — RLS invoker라 남의 대화는 검색 불가.
--    봉인(과거)된 턴은 평문 검색에서 제외 → 과거는 파생 요약을 통해서만 참조.
create or replace function public.match_momo_messages(
  query_embedding vector(768),
  match_count int default 5
)
returns table (id uuid, content text, day date, similarity float)
language sql stable
as $$
  select m.id, m.content, m.day,
         1 - (m.embedding <=> query_embedding) as similarity
  from public.momo_messages m
  where m.user_id = auth.uid()
    and m.embedding is not null
    and m.sealed = false
  order by m.embedding <=> query_embedding
  limit greatest(1, match_count);
$$;
grant execute on function public.match_momo_messages(vector, int) to authenticated;


-- ==================== 0007_emotion_7unify.sql ====================

-- 0007_emotion_7unify.sql
-- ─────────────────────────────────────────────────────────────
-- 감정 체계 7종 통일 (기쁨/차분/사랑/슬픔/분노/긴장/공허).
-- 행성 분기도 5종 → 7종 확장: bloom/calm/love/wither/rage/tense/void
--   (사랑=love, 분노=rage 가 1등 시민이 됨 — 과거엔 pos/ten 으로 접혔음)
--
-- 0001_init.sql 의 테이블(emotion_analyses/planets/weekly_reviews)은 현재 앱이
-- 직접 쓰지 않는 레거시지만(실사용 저장 경로는 0003 diary_entries 의 JSON),
-- 스키마 일관성을 위해 함께 7종으로 정렬한다.
--
-- 안전/멱등: 값 파괴 없음(컬럼 추가 + CHECK 확장만). 여러 번 실행해도 안전.
-- ※ 인라인 CHECK 의 자동 제약명은 Postgres 규칙상 "<table>_<column>_check" 이다.
-- ─────────────────────────────────────────────────────────────

begin;

-- 1) 행성 분기 CHECK 5종 → 7종 (love, rage 추가) ─ 레거시 3개 테이블
alter table public.emotion_analyses drop constraint if exists emotion_analyses_dominant_check;
alter table public.emotion_analyses
  add constraint emotion_analyses_dominant_check
  check (dominant in ('bloom','calm','love','wither','rage','tense','void'));

alter table public.planets drop constraint if exists planets_branch_check;
alter table public.planets
  add constraint planets_branch_check
  check (branch in ('bloom','calm','love','wither','rage','tense','void'));

alter table public.weekly_reviews drop constraint if exists weekly_reviews_dominant_check;
alter table public.weekly_reviews
  add constraint weekly_reviews_dominant_check
  check (dominant in ('bloom','calm','love','wither','rage','tense','void'));

-- 2) emotion_analyses 를 7감정 라벨 저장으로 정렬.
--    구 5감정 축 컬럼(pos/calm/ten/sad/emp)은 폐기 대상이나 파괴적 삭제 대신
--    7감정 JSON 컬럼을 추가해 신규 경로가 diary_entries 와 동일 형태로 저장하도록 한다.
alter table public.emotion_analyses
  add column if not exists emotions jsonb;        -- [{ "label": "사랑", "pct": 40 }, ...] (7감정)
alter table public.emotion_analyses
  add column if not exists primary_label text;    -- 대표 7감정 라벨

-- 신규 primary_label 은 7감정 라벨만 허용(과거 행 보호 위해 NULL 허용).
alter table public.emotion_analyses drop constraint if exists emotion_analyses_primary_label_check;
alter table public.emotion_analyses
  add constraint emotion_analyses_primary_label_check
  check (primary_label is null or primary_label in
         ('기쁨','차분','사랑','슬픔','분노','긴장','공허'));

comment on column public.emotion_analyses.emotions is
  '7감정 비중 [{label,pct}] — 단일 소스. (구 pos/calm/ten/sad/emp 5축 컬럼은 폐기 예정)';
comment on column public.emotion_analyses.primary_label is
  '대표 7감정 라벨(기쁨/차분/사랑/슬픔/분노/긴장/공허).';

-- 3) 실사용 테이블 diary_entries 는 이미 7감정 호환(emotions jsonb + primary_label text).
--    문서화만 남긴다(하드 CHECK 는 과거 행 보호 위해 생략).
comment on column public.diary_entries.emotions is
  '7감정 비중 [{label,pct}] — 유효 라벨: 기쁨/차분/사랑/슬픔/분노/긴장/공허.';
comment on column public.diary_entries.primary_label is
  '대표 7감정 라벨(기쁨/차분/사랑/슬픔/분노/긴장/공허).';

commit;


-- ==================== 0008_grants.sql ====================

-- 0008_grants.sql
-- 목적: public 스키마의 모든 테이블/시퀀스/함수에 anon·authenticated 롤 권한을 복구한다.
--
-- 배경:
--   0001~0007 마이그레이션은 테이블마다 RLS(행 수준 보안)는 켜지만,
--   테이블 수준 GRANT는 user_cards(0002) 하나에만 명시돼 있었다.
--   나머지 테이블은 Supabase 기본 권한(default privileges)에 의존했는데,
--   이 프로젝트 DB에는 그 기본 권한이 적용돼 있지 않아 authenticated 롤이
--   profiles·diary_entries 등 모든 테이블에서 403(permission denied)을 맞았다.
--   (PostgREST hint: "GRANT SELECT ON public.profiles TO authenticated;")
--
-- 안전성:
--   각 테이블에 RLS가 켜져 있으므로, 아래 GRANT는 "테이블 접근 게이트"만 열 뿐
--   행 필터링(본인 데이터만)은 기존 RLS 정책(id = auth.uid() 등)이 그대로 강제한다.
--
-- 멱등성: GRANT / ALTER DEFAULT PRIVILEGES 는 반복 실행해도 안전(no-op).

-- 스키마 사용 권한
grant usage on schema public to anon, authenticated;

-- 기존 테이블: 로그인 사용자는 CRUD, 비로그인(anon)은 읽기만. (행 접근은 RLS가 제한)
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;

-- 시퀀스(자동증가 PK insert용) · 함수(RPC) 실행 권한
grant usage, select on all sequences in schema public to anon, authenticated;
grant execute on all functions in schema public to anon, authenticated;

-- 앞으로 추가될 테이블/시퀀스/함수도 같은 권한을 자동 상속 (403 재발 방지)
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public grant usage, select on sequences to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;


-- ==================== 0009_level_mileage.sql ====================

-- ── 레벨/별조각 ────────────────────────────────────────────
-- 시작 레벨을 0으로 통일하고(0003의 목업 기본값 7 제거),
-- 별조각 사용처·구독 플랜 컬럼을 profiles에 추가한다.

alter table public.profiles alter column level    set default 0;
alter table public.profiles alter column stardust set default 0;

alter table public.profiles add column if not exists level_exp      int  default 0;   -- 현재 레벨 구간에 투자된 별조각
alter table public.profiles add column if not exists mileage_earned int  default 0;   -- 누적 획득량(감소하지 않음)
alter table public.profiles add column if not exists discount_won   int  default 0;   -- 교환해 둔 구독 할인 적립금(원)
alter table public.profiles add column if not exists mileage_use    text default 'level'
  check (mileage_use in ('level', 'discount'));
alter table public.profiles add column if not exists plan           text default 'free'
  check (plan in ('free', 'plus'));

-- 기존 행에 남은 목업 기본값 정리.
-- level_exp가 없는(= 이 기능 이전에 만들어진) 행만 대상으로 하므로
-- 이미 성장 기록이 있는 계정은 건드리지 않는다.
update public.profiles
   set level = 0, level_exp = 0
 where level = 7
   and coalesce(level_exp, 0) = 0;

update public.profiles
   set stardust = 0
 where stardust = 132
   and coalesce(mileage_earned, 0) = 0;


-- ==================== 0010_account_delete.sql ====================

-- 0010_account_delete.sql
-- 회원 탈퇴: 본인 계정과 본인 데이터 전부를 한 번에 삭제하는 RPC.
--
-- 왜 RPC(security definer)인가
--   auth.users 는 anon/authenticated 롤이 직접 지울 수 없다. 프론트에서 지우려면
--   service_role 키가 필요한데, 그 키를 브라우저에 두면 안 된다.
--   → DB 안에서 "본인(auth.uid())만" 지우는 함수를 두고 실행 권한만 내준다.
--
-- 삭제 범위
--   1) user_id 로 소유가 표시되는 앱 테이블 (있는 것만 골라서)
--   2) 0001 레거시 public.users (하위 소셜 테이블은 FK on delete cascade 로 함께 삭제)
--   3) auth.users 본인 행 → profiles·diary_entries 등 남은 참조도 cascade 로 정리
--
-- 실행: Supabase SQL Editor 에 그대로 붙여넣기. 멱등(재실행 안전).

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  t   text;
  -- user_id 컬럼으로 소유자를 표시하는 테이블들. 마이그레이션이 일부만 적용된
  -- 프로젝트에서도 실패하지 않도록 to_regclass 로 존재하는 것만 지운다.
  owned text[] := array[
    'diary_entries', 'momo_messages', 'user_facts', 'relations', 'body_metrics',
    'emotion_analyses', 'diaries', 'weekly_reviews', 'crisis_events',
    'bookings', 'transactions', 'consents', 'planets'
  ];
begin
  if uid is null then
    raise exception '로그인이 필요합니다.' using errcode = '28000';
  end if;

  foreach t in array owned loop
    if to_regclass('public.' || t) is not null then
      execute format('delete from public.%I where user_id = $1', t) using uid;
    end if;
  end loop;

  -- 0001 레거시 루트(친구·방문·하트·교환일기 등이 여기서 cascade 로 정리된다)
  if to_regclass('public.users') is not null then
    execute 'delete from public.users where id = $1' using uid;
  end if;

  if to_regclass('public.profiles') is not null then
    delete from public.profiles where id = uid;
  end if;

  -- 계정 자체. auth.identities / auth.sessions / refresh_token 도 함께 정리된다.
  delete from auth.users where id = uid;
end;
$$;

-- 함수 소유자는 auth 스키마 권한이 있는 postgres 여야 한다(SQL Editor 실행 시 기본값).
alter function public.delete_own_account() owner to postgres;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

comment on function public.delete_own_account() is
  '본인(auth.uid()) 계정과 소유 데이터 전체를 삭제한다. authenticated 롤만 실행 가능.';


-- ==================== 0011_letters.sql ====================

-- 0011_letters.sql
-- 미래의 나에게 보내는 편지 (타임캡슐). /letter 화면의 '편지 작성하기' 대응.
--
-- 핵심 요구사항
--   · 편지는 "쓴 사람 본인"만 볼 수 있다. 다른 사용자는 접근 불가.
--     → RLS(user_id = auth.uid())로 DB 레벨에서 강제한다. 프론트 필터에만
--       의존하지 않는다(0001/0003 의 diaries·diary_entries 와 동일 원칙).
--   · 공개일(reveal_at)이 지나야 열람 가능. 지난 편지는 모두 볼 수 있다.
--     → 조회는 letterApi 에서 reveal_at 기준으로 나눈다. 봉인 중 편지의 본문은
--       클라이언트로 내려보내지 않는다(메타데이터만).
--
-- 실행: `supabase db push` 또는 Supabase SQL Editor 에 그대로 붙여넣기. 멱등.

create extension if not exists "pgcrypto";

create table if not exists public.letters (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  body       text not null,                    -- 편지 본문
  reveal_at  date not null,                    -- 공개일(이 날짜부터 열람 가능)
  created_at timestamptz not null default now()  -- 작성일(=봉인일)
);

-- "내 편지 중 공개일 순/작성일 순" 조회를 위한 인덱스.
create index if not exists letters_user_reveal_idx
  on public.letters(user_id, reveal_at);
create index if not exists letters_user_created_idx
  on public.letters(user_id, created_at desc);

-- ── RLS: 본인 데이터만 (읽기·쓰기 모두) ──
alter table public.letters enable row level security;

create policy letters_owner on public.letters
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 회원 탈퇴(0010 delete_own_account)의 마지막 `delete from auth.users` 시
-- 위 FK(on delete cascade)로 편지도 함께 삭제되므로 별도 처리는 필요 없다.


-- ==================== 0013_anon_safe_profile_trigger.sql ====================

-- 0013_anon_safe_profile_trigger.sql
-- 익명 로그인(signInAnonymously)이 "Database error creating anonymous user"(500) 로
-- 실패하는 문제 수정.
--
-- 원인
--   0003 의 handle_new_user() 는 가입 직후 profiles 행을 만들 때
--     nickname    = coalesce(meta.nickname, split_part(new.email, '@', 1))
--     planet_name = coalesce(meta.nickname, '나') || '의 행성'
--   를 쓰는데, 익명 유저는 email 이 NULL 이라 split_part(...) 도 NULL 이 된다.
--   profiles.nickname 에 NOT NULL / UNIQUE 등 제약이 있으면 insert 가 터지고,
--   트리거 예외는 auth.users insert 자체를 롤백시켜 익명 가입이 500 으로 끝난다.
--   (이메일 가입은 email 이 있어 정상 → 익명만 실패하는 증상과 일치)
--
-- 수정
--   · nickname 이 비면 'user' 으로, planet_name 도 그에 맞춰 채운다.
--   · 트리거 안의 어떤 예외도 가입을 막지 못하게 exception 블록으로 감싼다.
--     (프로필이 없어도 앱은 seed_demo_universe()/saveProgress 의 upsert 로 복구한다)
--
-- 실행: Supabase SQL Editor 에 그대로 붙여넣기. 멱등.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  nick text := coalesce(
    nullif(new.raw_user_meta_data->>'nickname', ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'user'
  );
begin
  begin
    insert into public.profiles (id, email, nickname, planet_name)
    values (new.id, new.email, nick, nick || '의 행성')
    on conflict (id) do nothing;
  exception when others then
    -- 프로필 생성 실패가 가입 자체를 막으면 안 된다. 로그만 남긴다.
    raise warning 'handle_new_user: profiles insert skipped for % (%)', new.id, sqlerrm;
  end;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ==================== 0013_user_items.sql ====================

-- ── 구매한 인벤토리 아이템 + 행성 위 설치 위치 ──────────────
-- appStore.inventory / placement.ts(ItemPlacement) 에 1:1 대응.
-- 로그인 상태에서 구매하면 여기에 남고, 다른 기기에서도 같은 자리에 복원된다.

create table if not exists public.user_items (
  user_id    uuid not null references auth.users(id) on delete cascade,
  item_id    text not null,                       -- InventoryItem.id ('i1' 등)
  lat        double precision not null default 0, -- 위도(rad)
  lon        double precision not null default 0, -- 경도(rad)
  seed       double precision not null default 0.5,
  created_at timestamptz default now(),
  primary key (user_id, item_id)
);

create index if not exists user_items_user_idx on public.user_items(user_id, created_at);

alter table public.user_items enable row level security;

drop policy if exists user_items_owner on public.user_items;
create policy user_items_owner on public.user_items
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.user_items to authenticated;
grant select on public.user_items to anon;


-- ==================== 0014_app_state.sql ====================

-- ── 앱 상태 전반의 계정 단위 영속화 ─────────────────────────
-- 지금까지 메모리/localStorage 에만 있던 상태를 auth.users.id 기준으로 옮긴다.
--   · user_app_state      : 단일 행 상태 (퀘스트·사용량·출석·컨디션·설정·소비 일기)
--   · galaxy_planets      : 감정 행성 (galaxyStore.planets)
--   · user_friends        : 친구 목록 (appStore.friends)
--   · user_notifications  : 알림 (appStore.notifications)
-- 보유 아이템(user_items)은 0013 에서 이미 만들었다.
--
-- 이름 주의: condition / time 은 SQL 키워드와 겹쳐 PostgREST 에서 말썽이 나기 쉬워
--            condition_state / time_label 로 피했다.

-- ── 단일 행 상태 ──
create table if not exists public.user_app_state (
  user_id         uuid primary key references auth.users(id) on delete cascade,

  -- 퀘스트: 어느 날짜의 완료 상태인지 + { questId: true } 맵
  quests_date     date,
  quests_done     jsonb       not null default '{}'::jsonb,

  -- 무료 플랜 사용량: 날짜/주가 바뀌면 클라이언트가 리셋한다
  usage_day       date,
  chat_turns      int         not null default 0,
  usage_week      date,
  diary_count     int         not null default 0,

  -- 출석한 일자 인덱스 배열
  attendance      jsonb       not null default '[]'::jsonb,
  -- { score, sleep, tags[] }
  condition_state jsonb       not null default '{}'::jsonb,
  -- 알림/주 시작요일/테마 등 UI 설정
  settings        jsonb       not null default '{}'::jsonb,
  -- 이미 감정 행성으로 소비된 일기 id
  galaxy_consumed jsonb       not null default '[]'::jsonb,

  updated_at      timestamptz not null default now()
);

-- ── 감정 행성 (galaxyStore.EmotionPlanet 과 1:1) ──
create table if not exists public.galaxy_planets (
  user_id    uuid not null references auth.users(id) on delete cascade,
  id         text not null,               -- 클라이언트 생성 id ('pl<timestamp>')
  created_at timestamptz not null default now(),
  start_date text,
  end_date   text,
  dominant   text,
  color      text,
  breakdown  jsonb not null default '[]'::jsonb,
  keywords   jsonb not null default '[]'::jsonb,
  summary    text,
  entries    jsonb not null default '[]'::jsonb,  -- 생성 시점 일기 스냅샷
  primary key (user_id, id)
);
create index if not exists galaxy_planets_user_idx on public.galaxy_planets(user_id, created_at);

-- ── 친구 (appStore.Friend — code 가 고유 식별자) ──
create table if not exists public.user_friends (
  user_id      uuid not null references auth.users(id) on delete cascade,
  code         text not null,
  name         text,
  planet_color text,
  similarity   int,
  last_emotion text,
  created_at   timestamptz not null default now(),
  primary key (user_id, code)
);

-- ── 알림 (appStore.NotificationItem) ──
create table if not exists public.user_notifications (
  user_id    uuid not null references auth.users(id) on delete cascade,
  id         text not null,
  type       text,
  title      text,
  body       text,
  time_label text,
  unread     boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists user_notifications_user_idx on public.user_notifications(user_id, created_at desc);

-- ── RLS: 본인 행만 ──
alter table public.user_app_state     enable row level security;
alter table public.galaxy_planets     enable row level security;
alter table public.user_friends       enable row level security;
alter table public.user_notifications enable row level security;

drop policy if exists user_app_state_owner on public.user_app_state;
create policy user_app_state_owner on public.user_app_state
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists galaxy_planets_owner on public.galaxy_planets;
create policy galaxy_planets_owner on public.galaxy_planets
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists user_friends_owner on public.user_friends;
create policy user_friends_owner on public.user_friends
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists user_notifications_owner on public.user_notifications;
create policy user_notifications_owner on public.user_notifications
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── 권한 (0008 과 같은 방침: 게이트만 열고 행 필터는 RLS 가 강제) ──
grant select, insert, update, delete
  on public.user_app_state, public.galaxy_planets, public.user_friends, public.user_notifications
  to authenticated;
grant select
  on public.user_app_state, public.galaxy_planets, public.user_friends, public.user_notifications
  to anon;


-- ==================== 0015_last_check_in.sql ====================

-- 0015_last_check_in.sql
-- 출석(연속 n일)의 "마지막 출석일"을 DB에 둔다.
--
-- 배경
--   profiles.streak(연속 일수)은 저장되지만 userStore.lastCheckIn(마지막 출석 날짜)은
--   localStorage 에만 있었다. 다른 기기/새 브라우저에서 streak 만 복원되면
--   "어제 출석했는지"를 알 수 없어 다음 출석 때 연속이 끊긴 것으로 판정돼 1로 리셋된다.
--   시드 프로필(streak=5)을 받은 데모 방문자가 출석 버튼을 누르면 5→1 로 떨어지는 문제.
--
-- 수정
--   · profiles.last_check_in (date) 추가. 프론트 saveProgress/hydrate 가 함께 다룬다.
--   · 시드 RPC 가 last_check_in = 어제 로 넣어 첫 출석이 5→6 으로 자연스럽게 이어지게 한다
--     (seed_demo_universe 본문은 0012 에 있으므로 여기서는 컬럼만 추가하고,
--      0012 를 다시 실행해 RPC 를 갱신한다).
--
-- 실행: Supabase SQL Editor. 멱등.

alter table public.profiles add column if not exists last_check_in date;

comment on column public.profiles.last_check_in is
  '마지막 출석(일일 보상 수령) 날짜. streak 와 함께 연속 여부 판정에 쓴다.';


-- ==================== 0016_diary_insight.sql ====================

-- 0016_diary_insight.sql
-- 감정 분석의 해석(reason/reframe/next_step)을 일기에 저장한다.
--   · 분석 결과 화면·일기 상세의 '모모의 해석' 카드 데이터.
--   · 규칙 기반 폴백으로 분석된 일기는 NULL (카드 미표시).
-- 실행: Supabase SQL Editor. 멱등.

alter table public.diary_entries add column if not exists insight jsonb;

comment on column public.diary_entries.insight is
  '모델 해석 {reason, reframe, next_step}. 휴리스틱 폴백이면 NULL.';


-- ==================== 0017_relations_mentions.sql ====================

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


-- ==================== 0012_anon_demo_seed.sql ====================

-- 0012_anon_demo_seed.sql
-- 익명(데모) 방문자용 "숨은 로그인 + 시드 우주".
--
-- 배경
--   심사/데모에서는 로그인 화면 없이 바로 앱을 보여줘야 한다. 그래서 프론트는
--   Supabase 익명 로그인(signInAnonymously)으로 방문자마다 uid 를 발급하고,
--   첫 진입 때 이 RPC 를 불러 템플릿 일기·기억을 그 uid 로 복사한다.
--   → 방문자마다 독립된 우주(RLS 그대로), 첫 화면부터 행성·리뷰·모모 기억이 차 있음.
--
-- 안전
--   · 익명 세션(auth.jwt() is_anonymous=true)에만 시드한다. 실제 계정은 절대 건드리지 않는다.
--   · 프로필 행을 for update 로 잠가 동시 호출(프론트 이중 부트스트랩)에도 1회만 시드된다.
--   · 임베딩(vector)은 SQL 에서 만들 수 없으므로, 삽입된 행(id/body/keywords)을 돌려주고
--     프론트가 /api/embed 로 채운다. 임베딩 없이도 rag.ts 는 최근 일기로 폴백한다.
--
-- 선행 조건
--   · Supabase 대시보드 → Authentication → Sign In / Providers → "Anonymous sign-ins" ON
--   · 0003(profiles/diary_entries), 0005(user_facts/relations), 0009(level 컬럼) 적용
--
-- 실행: Supabase SQL Editor 에 그대로 붙여넣기. 멱등(재실행 안전).

alter table public.profiles add column if not exists demo_seeded_at timestamptz;

-- 반환 컬럼은 entry_* 로 접두. (id/body 처럼 테이블 컬럼과 같은 이름을 쓰면 PL/pgSQL 이
--  "column reference is ambiguous" 로 실패한다.) 반환 타입이 바뀌므로 먼저 drop.
drop function if exists public.seed_demo_universe();

create function public.seed_demo_universe()
returns table (entry_id uuid, entry_body text, entry_keywords jsonb)
language plpgsql
security definer
set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  is_anon boolean := coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
  already timestamptz;
begin
  if uid is null then
    raise exception '로그인이 필요합니다.' using errcode = '28000';
  end if;
  -- 실제 계정에는 절대 시드하지 않는다.
  if not is_anon then
    return;
  end if;

  -- 프로필 행 확보 + 잠금 (트리거가 이미 만들었을 수도, 아닐 수도 있다)
  insert into public.profiles (id, nickname, planet_name) values (uid, 'user', 'user의 행성') on conflict (id) do nothing;
  select p.demo_seeded_at into already from public.profiles p where p.id = uid for update;
  if already is not null then
    return;
  end if;
  if exists (select 1 from public.diary_entries d where d.user_id = uid) then
    update public.profiles set demo_seeded_at = now() where profiles.id = uid;
    return;
  end if;

  -- ── 프로필: 이름·행성·성장 상태·장기기억 요약(③④) ──
  update public.profiles set
    nickname        = 'user',
    planet_name     = 'user의 행성',
    planet_color    = 'green',
    streak          = 5,
    last_check_in   = current_date - 1,  -- 어제 출석 → 오늘 출석하면 6일차로 이어짐 (0015)
    level           = 1,
    level_exp       = 12,
    stardust        = 18,
    mileage_earned  = 38,
    fact_summary    = '서울 마포에 사는 3년차 UX 디자이너. 고양이 보리와 함께 살고, 최근 한강 러닝을 시작했다. 이번 분기 신규 온보딩 프로젝트를 맡고 있다.',
    persona_summary = '사람들 앞에서 발표할 때 긴장이 크지만 끝나면 안도와 뿌듯함을 느끼는 편. 비 오는 날 천천히 걷는 걸 좋아하고, 아무 일도 없는 날을 오히려 불안해한다. 친구 수진과의 연락에서 큰 힘을 얻는다.',
    demo_seeded_at  = now()
  where profiles.id = uid;

  -- ── ③ 구조화된 사실 ──
  insert into public.user_facts (user_id, kind, key, value, confidence) values
    (uid, 'permanent', '직업',   'UX 디자이너 (3년차)', 0.9),
    (uid, 'slow',      '거주지', '서울 마포',           0.8),
    (uid, 'slow',      '취미',   '한강 러닝, 카페 산책', 0.8),
    (uid, 'permanent', '반려동물', '고양이 보리',        0.9),
    (uid, 'tracked',   '현재 프로젝트', '신규 온보딩 리디자인', 0.7)
  on conflict (user_id, key) do nothing;

  -- ── 관계 그래프 ──
  insert into public.relations (user_id, name, relation, sentiment, note, last_mentioned) values
    (uid, '수진',   '친구', '긍정', '오랜 친구. 통화하면 마음이 풀린다.',        now() - interval '1 day'),
    (uid, '팀장님', '상사', '중립', '발표를 칭찬해 줌. 기대가 부담되기도.',      now() - interval '2 days'),
    (uid, '엄마',   '가족', '긍정', '야근 때 전화를 못 받아 미안했다.',          now() - interval '4 days'),
    (uid, '민재',   '동료', '갈등', '마감 일정으로 부딪힘. 아직 어색하다.',      now() - interval '9 days')
  on conflict (user_id, name) do nothing;

  -- ── ② 일기 7편 (오늘은 비워 둔다 — 방문자가 직접 쓰는 첫 일기가 "오늘") ──
  return query
  insert into public.diary_entries
    (user_id, date, preview, body, audio_sec, emotions, keywords, primary_label, source, created_at, insight)
  values
    (uid, current_date - 1,
     '수진이한테 오랜만에 전화가 왔다. 별 얘기 아니었는데 마음이 풀렸다.',
     '수진이한테 오랜만에 전화가 왔다. 별 얘기 아니었는데, 요즘 어떻게 지내냐는 말에 마음이 풀렸다. 보리가 옆에서 골골거리는 소리를 들으면서 한 시간 넘게 통화했다. 사람이 사람을 구한다는 말이 무슨 뜻인지 조금 알 것 같았다.',
     0,
     '[{"label":"사랑","pct":44},{"label":"차분","pct":34},{"label":"기쁨","pct":16},{"label":"슬픔","pct":6}]'::jsonb,
     '["수진","통화","보리","안부"]'::jsonb,
     '사랑', 'manual', now() - interval '1 day', '{"reason":"별 얘기 아니었다면서도 통화가 한 시간을 넘긴 걸 보면, 그 안부 한마디가 생각보다 큰 위로였던 것 같아.","reframe":"사람이 사람을 구한다는 말 — 오늘은 네가 구해진 날이지만, 언젠가는 네 전화가 수진이를 구하는 날도 올 거야.","next_step":"고마웠다고 짧게 한 줄 보내볼까? 답장은 기다리지 말고."}'::jsonb),
    (uid, current_date - 2,
     '온보딩 발표. 손이 떨렸는데 팀장님이 잘했다고 했다.',
     '오늘 온보딩 리디자인 중간 발표를 했다. 시작 전에 손이 떨려서 물을 세 번이나 마셨다. 막상 시작하니까 준비한 대로 흘러갔고, 끝나고 팀장님이 잘 정리했다고 말해주셨다. 안도감이 몰려오는데 동시에 다음 기대가 부담스럽기도 하다.',
     41,
     '[{"label":"긴장","pct":42},{"label":"기쁨","pct":30},{"label":"차분","pct":18},{"label":"슬픔","pct":10}]'::jsonb,
     '["발표","회의","팀장님","긴장","안도"]'::jsonb,
     '긴장', 'voice', now() - interval '2 days', '{"reason":"손이 떨려 물을 세 번 마셨다는 대목에서 긴장이 제일 크게 읽혔어. 그런데 끝나고 안도와 뿌듯함이 같이 온 것도 분명해.","reframe":"떨림은 준비가 부족하다는 신호가 아니라, 이 일을 그만큼 소중히 여긴다는 신호일 수 있어.","next_step":"팀장님이 뭐라고 했는지 정확히 한 문장으로 적어둬. 다음 발표 전에 꺼내 보게."}'::jsonb),
    (uid, current_date - 3,
     '비가 왔다. 우산을 안 가져갔는데 그게 그렇게 슬프지 않았다.',
     '비가 왔다. 우산을 안 가져갔는데 그게 그렇게 슬프지 않았다. 마포대교 쪽으로 천천히 걸었다. 젖은 머리로 집에 와서 보리를 안고 한참 앉아 있었다. 천천히 걷는 게 요즘 나한테 제일 잘 맞는 속도 같다.',
     0,
     '[{"label":"차분","pct":52},{"label":"슬픔","pct":26},{"label":"공허","pct":12},{"label":"기쁨","pct":10}]'::jsonb,
     '["비","산책","느림","마포"]'::jsonb,
     '차분', 'manual', now() - interval '3 days', '{"reason":"우산 없이 비를 맞으면서도 슬프지 않았다는 말에서, 요즘의 네 속도가 천천히로 맞춰진 게 느껴졌어.","reframe":"느린 게 뒤처지는 게 아니라, 네가 제일 잘 맞는 속도를 찾은 걸 수도 있어.","next_step":"오늘도 10분만 목적 없이 걸어볼까? 이어폰 없이."}'::jsonb),
    (uid, current_date - 4,
     '야근. 엄마 전화를 두 번 놓쳤다. 몸이 무겁다.',
     '발표 자료 때문에 밤 11시까지 야근했다. 엄마 전화를 두 번 놓쳤는데 다시 걸 기운이 없었다. 집에 오니 보리가 문 앞에서 기다리고 있었다. 미안한 마음이 계속 남는다. 내일은 꼭 먼저 전화해야지.',
     0,
     '[{"label":"슬픔","pct":36},{"label":"긴장","pct":30},{"label":"공허","pct":22},{"label":"차분","pct":12}]'::jsonb,
     '["야근","엄마","피로","미안함"]'::jsonb,
     '슬픔', 'manual', now() - interval '4 days', '{"reason":"엄마 전화를 두 번 놓치고 다시 걸 기운이 없었다는 데서 피로와 미안함이 겹쳐 보였어.","reframe":"전화를 못 받은 건 마음이 없어서가 아니라 마음이 다 써버려서야. 엄마도 아마 그걸 알 거야.","next_step":"지금 30초만 — 미안했다는 말보다 그냥 목소리 듣고 싶었다고 문자 하나."}'::jsonb),
    (uid, current_date - 5,
     '처음으로 한강을 뛰었다. 3km. 다리는 아픈데 기분은 가볍다.',
     '드디어 미루던 러닝을 시작했다. 한강까지 걸어가서 3km를 뛰었다. 중간에 두 번 멈췄지만 끝까지 갔다. 다리는 아픈데 머리가 맑아졌다. 이 느낌을 잊지 말자고 적어둔다.',
     28,
     '[{"label":"기쁨","pct":46},{"label":"차분","pct":32},{"label":"긴장","pct":12},{"label":"사랑","pct":10}]'::jsonb,
     '["러닝","한강","시작","상쾌"]'::jsonb,
     '기쁨', 'voice', now() - interval '5 days', '{"reason":"두 번 멈췄지만 끝까지 갔다는 문장이 이 일기의 중심이야. 다리는 아픈데 기분은 가볍다는 말이 그 증거고.","reframe":"미루던 걸 시작한 날은 결과보다 시작 자체가 성과야. 3km 는 덤이야.","next_step":"다음 러닝 날짜를 지금 달력에 찍어둬. 거리는 정하지 말고."}'::jsonb),
    (uid, current_date - 7,
     '아무 일도 일어나지 않은 일요일. 그게 이상하게 무서웠다.',
     '아무 일도 일어나지 않은 일요일. 침대에서 오후 3시까지 있었다. 해야 할 것도 없고 만날 사람도 없는 날이 오히려 불안하다. 보리 밥 주는 것만 했다. 이런 날도 기록해 두면 나중에 뭔가 보일까.',
     12,
     '[{"label":"공허","pct":54},{"label":"슬픔","pct":22},{"label":"차분","pct":18},{"label":"긴장","pct":6}]'::jsonb,
     '["공허","일요일","정적"]'::jsonb,
     '공허', 'manual', now() - interval '7 days', '{"reason":"아무 일도 없는 날이 무섭다는 건, 바쁨이 사라지면 마음의 소리가 크게 들려서일 수 있어.","reframe":"텅 빈 하루도 기록해 두면 나중엔 쉼의 무늬로 보일지 몰라. 오늘 너는 그걸 이미 시작했어.","next_step":"보리 밥 준 것 말고 하나만 더 — 창문 열고 5분 바람 쐬기."}'::jsonb),
    (uid, current_date - 9,
     '민재랑 마감 일정 때문에 부딪혔다. 아직 열이 안 식는다.',
     '민재랑 마감 일정 때문에 부딪혔다. 내 쪽 디자인이 늦어서 개발이 밀린다고 회의에서 말해버려서 순간 욱했다. 틀린 말은 아닌데 방식이 싫었다. 퇴근길 내내 뭐라고 받아쳤어야 했는지 생각했다. 아직 열이 안 식는다.',
     0,
     '[{"label":"분노","pct":44},{"label":"긴장","pct":28},{"label":"슬픔","pct":16},{"label":"차분","pct":12}]'::jsonb,
     '["민재","마감","갈등","회의"]'::jsonb,
     '분노', 'manual', now() - interval '9 days', '{"reason":"틀린 말은 아닌데 방식이 싫었다는 데서, 화의 핵심이 내용이 아니라 회의에서 말해버린 방식이란 게 보여.","reframe":"열이 안 식는 건 네가 억울해서가 아니라, 그 프로젝트를 진짜 신경 쓰고 있어서일 수도 있어.","next_step":"민재한테 말 걸 필요 없어. 대신 그때 하고 싶었던 말을 여기 한 줄로 적어봐."}'::jsonb)
  returning diary_entries.id, diary_entries.body, diary_entries.keywords;
end;
$$;

revoke all on function public.seed_demo_universe() from public, anon;
grant execute on function public.seed_demo_universe() to authenticated;

comment on function public.seed_demo_universe() is
  '익명(데모) 세션의 첫 진입 시 템플릿 일기 7편 + 사실/관계 기억을 본인 uid 로 복사한다. 1회만 실행됨.';
