# 내 계정으로 Supabase 새 프로젝트 만들기 (2026-11-10)

옛 프로젝트(`xyypblaymphozvbrohco`, 친구 계정)가 일시정지되어, 고연오 계정으로 새로 만든다.
옛 데이터(실제 가입자 일기)는 옮겨지지 않는다. 익명 방문자용 시드 우주는 새 프로젝트에서 자동으로 다시 생긴다.

## 1. 사용자가 직접 할 것 (약 5분)

1. **supabase.com 로그인 → New project**
   - Name: `innerverse`
   - Region: **Northeast Asia (Seoul)**
   - Database password: **Generate a password** → 안전한 곳에 저장 (채팅에 붙여넣지 말 것)
   - Plan: Free
2. **Authentication → Sign In / Providers**
   - **Allow anonymous sign-ins** 켜기 (로그인 없는 체험에 필수)
   - Email 은 켜진 그대로
3. **Authentication → URL Configuration**
   - Site URL: `https://innerverse-explorer.vercel.app`
   - Redirect URLs 에 추가: `http://localhost:8080/**`, `https://innerverse-explorer.vercel.app/**`
4. **SQL Editor → New query**
   - `supabase/RUN_ALL_new_project.sql` 전체를 붙여넣고 **Run**
   - "Potential issue detected" 경고가 뜨면 **Run query**
5. **Project Settings → API Keys** 에서 두 값을 채팅으로 보내기
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon / publishable 키** (공개용 키라 보내도 됨)
   - ⚠️ `service_role`·`secret` 키와 DB 비밀번호는 보내지 말 것

## 2. 값을 받으면 Claude 가 할 것

| 위치 | 바꿀 값 |
|---|---|
| 로컬 `.env` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (옛 값은 `.env.bak-xyyp` 로 백업) |
| Vercel (Production) | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` → 재배포 |
| Render | `SUPABASE_URL` → Manual Deploy (JWT 검증 주소는 이 값에서 자동 생성) |

그다음 확인: 로컬에서 익명 로그인 → 시드 우주(일기 7편·인물 4명) 생성 → 일기 저장 → Render `/health` → 배포 사이트.

## 3. 다시 멈추지 않게

무료 플랜은 1주일간 DB 사용이 없으면 일시정지된다. GitHub Actions 예약 작업으로 주 2회 REST 조회를 걸어 두면 무료로 유지된다(설정 예정).
