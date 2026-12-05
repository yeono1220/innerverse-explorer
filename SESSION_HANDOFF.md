# INNERVERSE 세션 핸드오프 (2026-11-20 · 6차 · 커밋됨)

## 📋 새 대화에 붙여넣기 — 이 블록 하나면 이어서 작업한다

```text
[INNERVERSE 이어서 작업 — 이 블록만 붙여넣으면 됨 · 2026-11-20]
폴더 C:\Users\user\innerverse-explorer · 브랜치 3d-specimen-island · 관계 마을 작업은 커밋됨(푸시 안 함).
main 에 푸시하면 Vercel 프로덕션 자동 배포 — 이 브랜치의 일기 3D 표본·/lab·모모의 섬도 같이 공개된다.

먼저 SESSION_HANDOFF.md 의 ★6차 절만 읽어라(3차 이하는 필요할 때만). 설계 VILLAGE_PLAN.md, 정책 VILLAGE_PRIVACY.md.

지금 상태: /village = 카톡 대화를 올리면 관계를 읽어 생명체 12종이 사는 3D 마을.
- 전용 페이지 village.html: 일기 앱 번들 없음(압축 355KB), 마을 링크 미리보기(public/og-village.jpg), 시스템 글꼴
- 분석은 Web Worker(21만 개 방도 화면 안 멈춤). 실제 대사는 화면에서만, 만들 때 공지(켬/끔 버튼 없음)
- CSP: 외부 주소 0, 분석 워커 파일은 default-src 'none'. 공유: 이미지 카드·공개 링크·비밀 링크(AES-GCM)
- ✨ AI 마을 이야기·🤖 말투 복제: 같은 주소 /__village/* 를 개발 서버(.env.local)와 배포판(Vercel 서버 함수 api/village-*.ts, 환경 변수 ANTHROPIC_API_KEY)이 받는다(2026-11-30). 키가 없으면 버튼·체크 칸이 숨는다. 처리 코드 server/villageApi.ts

꼭 지킬 것:
1) 실제 카톡 파일 원문을 읽지 않는다 — 검사는 숫자·마스킹된 모양만 출력, 임시 사본 남기지 않기
2) 실제 대사는 공유 링크·카드·AI 요청에 넣지 않는다. 예외는 말투 복제뿐, 동의 버튼은 사용자가 직접 누른다
3) 커밋·푸시는 사용자가 말할 때만. .omc/ 와 '새 서식 있는 텍스트.rtf' 는 커밋하지 않는다
4) 정규식 lookbehind 금지(옛 사파리 흰 화면). 마을 쪽 코드는 store·services·lib/supabase 를 import 하지 않는다(테스트가 검사)
5) 글자 묶음(dynamic subset) 웹 글꼴 금지 — 시스템 글꼴 유지(사용자 결정). 마을 CSP 의 외부 주소는 0 으로 둔다

실행·확인: 개발 서버는 .claude/launch.json 의 innerverse(포트 8080) → /village
- npx vitest run(151개) · eslint 는 바꾼 파일만 · npx tsc -p tsconfig.app.json --noEmit(기존 오류 5개: AddFriend·FriendPlanet) · npx tsc -p tsconfig.node.json --noEmit

다음 할 일:
- 사용자가 정할 것: 배포 경로(main 에 합치기 vs 마을만 별도 Vercel 프로젝트+짧은 도메인), 🤖 말투 복제 실제 호출(사용자가 누름), 정책 빈칸(보호책임자·연락처·시행일)·법률 검토(말투 복제 체크 칸 기본 켜짐 포함)
- ~~배포판 AI 켜기~~ → 2026-12-02 끝남(ANTHROPIC_API_KEY 는 Production 만, 프로덕션 configured:true·체크 칸 확인). 변수를 바꾸면 Redeploy 필요(2단계 인증은 사용자가 입력). 키는 채팅에 붙이지 않는다
- 방문 집계(사용자): Vercel 대시보드 → 프로젝트 → Analytics → Enable. 코드는 2026-12-05 에 넣음(analytics.ts). 켜기 전엔 /_vercel/insights/script.js 가 404 라 콘솔 오류 한 줄만 나고 아무 일도 없다
- 배포 뒤: curl -sI 로 /village·/village/·워커 파일의 CSP 확인, 카카오 og 캐시 지우기(developers.kakao.com/tool/clear/og 에서 /village·/village/ 둘 다), 폰 카톡·인스타 인앱 브라우저에서 파일 올리기 확인
- Claude 가 바로 시작할 수 있는 것: 주민 1명 카드(9:16 "나는 깔깔버섯 — 이 방 웃음 담당"), 연말 결산("2026 우리 단톡방 결산"), 릴스용 15초 영상

첫 답장: 상태를 3줄로 확인하고, 사용자가 다른 지시를 안 했으면 다음 할 일 중 무엇부터 할지 한 번만 묻는다(추천: 주민 1명 카드). 묻기 전엔 코드를 바꾸지 않는다.
```

> 새 대화에서 이 파일을 먼저 읽히면 이어서 작업할 수 있다. 실행 명령은 전부 비파괴적(읽기·빌드·배포 확인)이다.
> 공통 주의(옛 승격 명령 실행 금지, Supabase id 추측 금지, 익명 사용자 삭제 전 확인 등)는 아래 3차 이하 절과 Claude 메모리에 있다.

## ★ 지금 상태 (2026-11-17 · 6차) — 관계 마을 `/village`

**한 줄**: 카톡 대화를 올리면 관계를 읽어 **새 생명체 12종이 사는 3D 마을**을 짓는 독립 페이지.
- 주민은 성격대로 돌아다닌다.
- 단톡방에서 **실제로 한 말 중 웃긴 것·매운 것·그 사람다운 것·케미 보이는 것만** 골라 말한다.
- 아무도 답 안 한 혼잣말이 많은 주민은 섬 가장자리에 혼자 앉아 중얼거린다.
- 선택 기능: **🤖 말투 복제**(동의 후 Claude가 그 사람 말투로 새 대사를 지음). 만들었지만 **실제 호출은 아직 안 했다** — 사용자가 동의 창에서 직접 누를 차례.
- **6차(11-17)**: 파일 읽기·분석·인용 고르기를 **Web Worker** 로 옮겼다. 실제 21만 개 방에서 화면 멈춤 **5.4초 → 최대 46ms**(헤드리스 크롬 측정). 결과는 예전과 똑같다(테스트로 비교).
- **6차(11-17)**: `/village` 에 **CSP** 를 달았다(`vercel.json`, 다음 배포부터).
  - 페이지(`/village`·`/village/`)는 같은 출처 통신만, 분석 워커 파일은 `default-src 'none'`.
  - 마을 라우트는 대소문자 구분. 앱 안에서 마을 경계를 넘으면 `location.reload()`.
  - 실수로 제3자에게 보내는 요청을 막는 장치다. 링크 이동·같은 출처 요청·고의 변경은 못 막는다.
  - 프로덕션 빌드 + 같은 헤더로 위반 0·차단 확인. **실제 Vercel 에서 헤더가 붙는지는 배포 뒤 확인할 것**(E-4).
- **6차(11-17)**: 마을을 **전용 사이트 진입점 `village.html`** 로 뗐다(사용자 요청 "사이트 형식으로").
  - `/village` 는 일기 앱이 아니라 이 페이지를 연다(vercel.json rewrites + 개발 서버 플러그인).
  - 링크 미리보기: 마을 제목·설명·`public/og-village.jpg`(1200×630).
  - 일기 앱 번들 없이 받는다: 압축 기준 744KB → 355KB.
  - 글꼴은 **시스템 글꼴**이다(웹 글꼴 0, 외부 요청 0). **사용자 결정(11-17): 시스템 글꼴 유지** — Pretendard 직접 호스팅은 하지 않는다.
    - 처음엔 가변 Pretendard 글자 묶음(dynamic subset)을 썼다. 그런데 검토에서 지적이 나왔다: 화면의 친구 이름·실제 대사에 든 글자에 따라 받는 묶음이 달라져, 글꼴 서버가 '어떤 글자 범위가 나왔는지'를 본다.
  - CSP 외부 주소 0(Google Fonts·jsDelivr 둘 다 없음). `/village.html` 로 바로 열어도 CSP.

설명서:
- `VILLAGE_PLAN.md`: 사이클·관계 지표·생명체·행동 §4-1·실제 대사 §4-2·API 단가 §5·AI 이야기 §5-5·말투 복제 §5-6·파일 지도 §7
- `VILLAGE_PRIVACY.md`: 개인정보·암호화 정책 초안
- `marketing/village-ads/README.md`: 인스타 소재

### A. 커밋 상태
- 브랜치 `3d-specimen-island`. **관계 마을 작업 전체를 이 파일과 같은 커밋에 넣었다(2026-11-20, 푸시 안 함).** 그 앞 커밋은 `53889aa`(표본·섬). 아래는 그 커밋에 든 것:
  - 새 파일: `src/village/`, `server/`, `VILLAGE_PLAN.md`, `VILLAGE_PRIVACY.md`, `marketing/`
  - 고친 파일: `src/App.tsx`(라우트), `src/app/AuthBootstrap.tsx`(/village 첫 진입은 익명 로그인 안 함), `src/main.tsx`(Sentry에서 URL `#` 뒤 삭제), `src/island/terrain.ts`(`islandBase` 분리), `src/test/setup.ts`, `vite.config.ts`(개발 전용 Claude 통로), `package.json`·`package-lock.json`(사용자가 `@anthropic-ai/sdk` 설치)
  - 6차: 새 파일 `src/specimen/rng.ts`(난수·해시, three 없음), 고친 파일 `src/specimen/assembler.ts`(그 둘을 rng.ts 에서 다시 내보냄 — 기존 import 그대로 동작)
  - 6차 CSP: 고친 파일 `vercel.json`(headers 3개), `src/App.tsx`(`<VillageBoundary />`, 마을 라우트 `caseSensitive`). 새 파일 `src/village/csp.ts`·`VillageBoundary.tsx`·`VillageBoundary.test.tsx` 는 `src/village/` 안.
  - 6차 사이트 진입점:
    - 새 파일: `village.html`, `public/og-village.jpg`, `src/lib/emotionColors.ts`. `src/village/main.tsx`·`village.css` 는 `src/village/` 안.
    - 고친 파일: `vite.config.ts`(`villageSite` 플러그인, 빌드 입력 2개), `vercel.json`(rewrites), `src/store/diaryStore.ts`(감정 색을 emotionColors 에서 다시 내보냄, CRLF 유지), `src/specimen/parts.ts`.
- 커밋·푸시는 사용자가 말할 때만. `main` 푸시 = Vercel 프로덕션 자동 배포.
- 작업 트리에 사용자 파일 `새 서식 있는 텍스트.rtf` 가 있다(손대지 않음, 커밋에서 뺐다). `.omc/`(OMC 세션 기록)도 커밋하지 않는다.
- `.env.local` 에는 `ANTHROPIC_API_KEY` 만 두기를 권했다. 다른 값(`VITE_API_URL` 등)이 있으면 개발 때 `.env` 를 덮는다. env 파일들은 git 무시 대상이다.

### B. 기능 지도
| 기능 | 파일 | 상태 |
|---|---|---|
| 카톡 파싱 (윈도우·안드로이드·아이폰·맥 CSV, UTF-8/16·EUC-KR, zip) | `parse.ts` | ✓ |
| **마을 사이트 진입점**: `village.html` → `main.tsx` → `VillagePage`. 일기 앱(라우터·Supabase·Sentry·테마 CSS) 없이 마을만. 마을 전용 링크 미리보기(제목·og 이미지 절대 주소 `__SITE_URL__`), 시스템 글꼴(웹 글꼴·외부 요청 0) | `village.html` `main.tsx` `village.css` `server/villageSite.ts`(개발 서버 주소 연결·사이트 주소) `vercel.json`(rewrites) | ✓ 6차 · 배포 뒤 카톡 미리보기 확인 |
| **CSP**: `/village`·`/village/` 문서는 같은 출처 통신만(외부는 글꼴 CSS·파일만), 분석 워커 파일은 `default-src 'none'`. 마을 라우트 대소문자 구분. 앱 안에서 마을 경계를 넘으면 `location.reload()`(CSP 가 문서에 남으므로) | `vercel.json` `csp.ts` `VillageBoundary.tsx` | ✓ 6차 · 배포 뒤 헤더 확인 |
| **분석을 Web Worker 에서**: 파일 읽기·파싱·분석·인용 고르기. 요청마다 워커 1개 → 답 받으면 닫음(원문이 메모리에 안 남게). 모듈 워커를 못 쓰는 옛 브라우저·워커 오류 땐 예전처럼 화면에서 계산 | `pipeline.ts` `village.worker.ts` `offThread.ts` | ✓ 6차 |
| 관계 분석: 턴·답장·관계 12종(💢 티격태격 찐친·🙌 맞장구 콤비 포함)·종 배정·게임 봇 → 🕹️ 광장 오락기 | `analyze.ts` | ✓ 실제 파일 검증 |
| 마을 배치·땅·생명체 12종·집 | `layout.ts` `ground.ts` `species.ts` | ✓ |
| 3D 장면·성격대로 행동(걸음·버릇·특기·관계 콩트·박치기/추격/하이파이브)·🦗 혼자 있기 | `VillageWorld.tsx` `behavior.ts` | ✓ |
| **실제 대사 고르기**: 😂 남들이 빵 터진 말 · 🌶️ 매운 말 · 🎤 입버릇/말버릇 · 💞 케미 점수 주고받기. ㅇㅇ·약속 잡기·흔한 말 제외. 가드레일. 혼잣말 장인. 💬 명대사 TOP3. 말투 카드 | `quotes.ts` | ✓ |
| 화면: 이야기 카드(🦗 혼잣말 장인 카드 포함)·관계·주민(명대사)·공유, 이름 가리기(켜면 실제 대사도 숨김). 실제 대사는 켜고 끄는 버튼 없이 **만들 때 알림**(첫 화면 💬 공지 + 분석 화면 "명대사 N개를 골랐어요 · 이 화면에서만") — 사용자 결정 11-17 | `VillagePage.tsx` `VillagePanels.tsx` `ui.ts` | ✓ |
| 공유: 이미지 카드(이름 가림 기본)·공개 링크(이름 표시 기본, 가리기 선택)·비밀 링크(AES-256-GCM, PBKDF2 60만 회, URL `#` 뒤) | `share.ts` `card.ts` `SharePanel.tsx` `snapshot.ts` | ✓ |
| ✨ AI 마을 이야기 (숫자 통계만, 개발 서버, 동의 후) | `storyShared.ts` `llmPayload.ts` `AiStory.tsx` `server/villageStory.ts` | ✓ 실제 호출 확인(약 ₩40) |
| 🤖 말투 복제 (동의 후 주민마다 짧은 실제 말 ≤20개 + 말투 카드 전송, 개발 서버) | `personaShared.ts` `personaPayload.ts` `AiPersona.tsx` `server/villagePersona.ts` `aiStatus.ts` | **만듦 · 실제 호출 전** |
| 예시 단톡방 (가상의 9명, 사람마다 입버릇, 도윤 새벽 혼잣말) | `sample.ts` | ✓ |
| 광고 시안·행동 데모 (개발 전용) | `VillageAd.tsx` — `/village/ad?f=feed&v=2`, `?demo=banter` | ✓ |

### C. 지켜야 할 약속 (다음 세션도 그대로)
1. 분석은 전부 브라우저 안. 대화 원문은 저장하지 않고 서버로 보내지 않는다. 분석 워커(`village.worker.ts` → `pipeline.ts`)는 네트워크를 쓰지 않고, 워커 쪽 모듈은 three·supabase 같은 무거운/네트워크 모듈을 가져오지 않는다(난수는 `@/specimen/rng`).
2. **실제 대사(인용)는 이 기기 화면에만.** 공유 링크·이미지 카드·AI 마을 이야기에 절대 넣지 않는다(테스트 있음). 이미지 카드는 3D 캔버스만 찍고, 말풍선은 HTML이라 안 찍힌다. 이름 가리기를 켜면 숨긴다.
3. **유일한 예외는 🤖 말투 복제.** 사용자가 동의 창에서 직접 눌러야 보낸다. Claude가 대신 보내거나 누르지 않는다. 받은 말은 `🤖 ○○ 말투`로 표시하고 공유하지 않는다.
4. **인용은 무작위 금지.** 점수 기준에 못 미치면 차라리 지어낸 대사를 쓴다.
5. **실제 카톡 파일은 원문을 읽지 않는다.**
   - 저장소 밖 임시 검사(scratchpad 의 vitest probe 설정, `root`·`@` 별칭을 저장소로)로 확인한다.
   - 출력은 개수·비율·마스킹된 '모양'(한글→ㅁ, 영문→a, 숫자→9)만.
   - 임시 사본은 남기지 않는다.
6. API 키는 `.env.local` 의 `ANTHROPIC_API_KEY`. 서버만 읽고, `VITE_` 접두사는 쓰지 않는다. 채팅으로 받지 않는다.
7. 정규식 lookbehind 금지(옛 사파리 흰 화면, 테스트 있음). 커밋·푸시는 요청할 때만.
8. **CSP 유지.**
   - `/village` 에서 새 외부 주소(글꼴·스크립트·API)를 쓰면 `vercel.json` CSP 를 같이 고친다.
   - 마을 CSP 규칙 두 개(`/village/:path*`·`/village/`)는 같은 값으로 둔다. 마을 라우트는 `caseSensitive` 로 둔다.
   - 테스트가 위 두 가지와 CSS 의 외부 `@import`·`index.html` 인라인 스크립트·워커 파일 이름을 검사한다.
   - 마을에서 나가는 링크는 `<a href>`(새 문서)로 둔다(`VillageBoundary` 가 안전망).
10. **마을 사이트에 글자 묶음별 웹 글꼴(dynamic subset)을 쓰지 않는다.** 화면에 나온 이름·실제 대사의 글자에 따라 받는 파일이 달라져 글꼴 서버(또는 우리 접속 기록)에 글자 범위가 드러난다. 지금은 시스템 글꼴이다. 바꾸면 전체 파일로.
9. **마을 사이트는 일기 앱 코드를 끌고 오지 않는다.**
   - 마을 쪽 모듈(`village`·`specimen`·`island`·`lib`)에서 `store`·`services`·`lib/supabase` 를 값으로 import 하지 않는다.
   - 테스트가 진입점부터 import 를 끝까지 따라가 검사한다. 패키지는 react·react-dom·three·R3F·drei 만 허용.
   - 예전에 `specimen/parts.ts` 가 감정 색 하나 때문에 일기 저장소를 가져와 supabase-js 가 통째로 딸려 왔다.

### D. 확인한 것
**2026-11-17 (6차, 마을 사이트 진입점)**
- 테스트 151개 통과(마을 59개 + VillageBoundary 4), eslint 깨끗, tsc 앱(기존 5개 외)·Node(`tsconfig.node.json`) 둘 다 깨끗.
- 빌드:
  - `village.html` 에 og:image 절대 주소가 들어간다.
  - 마을 페이지가 받는 JS·CSS 는 1.19MB(압축 355KB)다. 예전 2.48MB·744KB 에서 줄었다.
  - 그 안에 supabase·zustand·sentry·react-router 문자열 0.
- 헤드리스 크롬(프로덕션 빌드 + vercel.json headers·rewrites 를 Vercel 처럼 흉내 내는 서버):
  - `/village` = 마을 페이지(일기 앱 번들 안 받음).
  - 웹 글꼴 0개(@font-face 없음), 마을 페이지의 외부 요청 0. (처음 판은 글꼴 92묶음 중 10개를 jsDelivr 에서 받았다 → 검토 3차 지적으로 시스템 글꼴로 바꿈)
  - 예시 마을·공유 카드·링크·가상 21만 개 올리기 모두 CSP 위반 0, 페이지 오류 0.
  - 차단·경계 이동·`/village/`·`/Village`·`/village//`·`/vill%61ge` 모두 전과 같음.
  - 마을 페이지 안에선 라우터 이동이 없음(나가는 길은 `<a href>` 뿐).
- 공유 카드(스토리)가 시스템 글꼴로 고르게 찍힌다. `loadCardFonts` 는 웹 글꼴이 있는 일기 앱 안에서만 할 일이 있다.
- 검토 3차(사이트 진입점) 지적 → 모두 반영:
  - 글자 묶음 웹 글꼴의 내용 노출 → 시스템 글꼴.
  - `/village.html` CSP 빈칸 → 규칙 추가.
  - 테스트 과장: 사이트 주소 치환·개발 서버 주소 연결을 플러그인을 직접 돌려 시험한다(`server/villageSite.ts` 로 분리). import 추적은 `export…from`·`import()`·워커 URL 까지 따라간다.
  - 미리보기 캐시는 E-2 에 배포 절차로 적었다.
- 미리보기 이미지는 `public/og-village.jpg`(1200×630, 68KB)다. 정사각형으로 잘려도 글씨가 남게 가운데 정렬했다.
- 확인 못 한 것: 실제 카톡·인스타 미리보기(공개 주소가 필요, 배포 뒤 E-2). 아이폰·인앱 브라우저 실기기.

**2026-11-17 (6차, CSP)**
- 테스트 148개 통과(마을 56개 + `VillageBoundary.test.tsx` 4개), eslint 깨끗, `tsc` 기존 오류 5개 외 깨끗. 빌드 번들에 `eval`·`new Function` 0.
- 별도 에이전트 검토 1차에서 5건 지적 → 모두 고침:
  - `/village/` 에 CSP 가 안 붙음(Vercel 은 엄격하게 맞춤) → `/village/` 규칙 추가.
  - `/Village` 로 열면 CSP 없이 마을이 뜸 → 라우트 `caseSensitive`.
  - 주소에 `#` 이 있으면 `replace(href)` 로는 다시 안 받음 → `reload()`.
  - 문서가 CSP 범위를 과장함 → 표현을 고침.
  - 테스트의 경로 흉내가 느슨함 → 엄격 흉내, 같은 지시어 두 번 금지, 컴포넌트 테스트 추가.
- 검토 2차: 위 수정 확인. 남은 빈틈 1건 → 고침.
  - 라우터는 `/village//`·`/vill%61ge`(%인코딩)로도 마을을 띄우는데 Vercel 규칙은 거기에 안 붙었다.
  - `VillagePage` 가 정식 주소가 아니면 `/village` 로 다시 연다(`canonicalVillageUrl`, `?`·`#` 유지).
  - `AuthBootstrap` 은 %인코딩을 풀고 마을인지 본다(익명 로그인 안 함).
  - 헤드리스 확인: 두 주소 모두 `/village` 로 다시 열리고 CSP 켜짐, Supabase 요청 0. 테스트 148개 통과.
- 프로덕션 빌드를 `vercel.json` 헤더를 그대로 붙이는 작은 서버로 띄우고 헤드리스 크롬으로 확인(가상 데이터만, 바깥 요청은 DevTools 에서 끊음):
  - CSP 위반 0건: 첫 화면 · 예시 마을(워커·3D) · 공유(카드 이미지 blob:·공개 링크·비밀 링크) · 가상 21만 개 올리기. 페이지 오류 0.
  - 마을 페이지에서 일부러 다른 출처로 요청 → `connect-src` 위반으로 막힘.
  - 워커 규칙 이름(`/assets/village.worker-…`)으로 띄운 시험 워커: eval·외부 요청 둘 다 막힘. 헤더 없는 대조군 워커는 둘 다 됨.
  - `🏝️ 모모의 섬`(`<a href>`) → 새 문서, CSP 없음. 라우터로 마을 진입(`#` 붙은 주소 포함) → 새로 불러와 CSP 켜짐. 라우터로 나감 → 새로 불러와 CSP 꺼짐.
  - `/village/` 로 바로 열기 → CSP 켜짐. `/Village` → 마을이 안 뜸(NotFound), CSP 없음.
  - `/village` 문서에서 Supabase 요청 0(섬 화면에서만 있음). 바깥으로 가려던 요청은 글꼴(`fonts.googleapis.com`·`cdn.jsdelivr.net`)뿐.
- 확인 못 한 것: 실제 Vercel 이 `/village/:path*`·`/assets/village.worker-(.*)` 규칙대로 헤더를 붙이는지(로컬 서버는 path-to-regexp 를 흉내 냄).

**2026-11-17 (6차, Web Worker)**
- 테스트 139개 통과(마을 51개 — 워커 4개 추가), eslint 깨끗, `tsc` 기존 오류 5개 외 깨끗, `vite build` 통과.
- 빌드된 워커 `village.worker-*.js` 35KB(처음엔 three 일부가 딸려 와 86KB → rng 분리로 해결). 워커 번들에 three·fetch·XHR·WebSocket 0, 빌드 전체에 lookbehind·`roundRect` 0.
- 빌드 결과는 IIFE 워커를 `{type:"module"}` 로 띄운다 → 옛 사파리(모듈 워커 없음)는 생성 실패·오류 시 화면 계산으로 넘어간다.
- 화면 멈춤(헤드리스 크롬, 개발 서버, 20ms 심장박동의 최대 끊김):
  - 실제 단톡방(파일 11.6MB, 주민 12, 화면 표시 대화 203,387개, 817일 — 숫자만 봄): 워커 분석 5.4초 동안 **최대 46ms**, 50ms 넘는 끊김 0번. 같은 파일을 예전 방식(화면에서 계산)으로 돌리면 **5.4초 통째로 멈춤**.
  - 가상 21만 개(예시 단톡방 22벌): 최대 51ms.
  - **프로덕션 빌드**(작은 정적 서버 + 헤드리스 크롬, 가상 21만 개): 워커 파일 `/assets/village.worker-*.js` 를 실제로 불러 워커가 붙었고, 분석 6.7초 동안 최대 43ms, 페이지 오류 0. (워커가 실패하면 화면 계산으로 조용히 넘어가므로 '워커가 불렸는지'를 꼭 같이 본다.)
  - 답을 받은 뒤 3D 마을을 처음 그릴 때 340~390ms 한 번 끊긴다(분석과 무관, 예전부터 있던 것).
- Node 단계별(실제 파일): 읽기 0.1 + 파싱 0.6 + 분석 0.8 + 인용 1.5 = 3.0초. 화면으로 넘기는 결과 37KB, 복제 2ms. 브라우저(개발 모드·헤드리스)는 5.4초로 더 길다.
- 화면: 분석 중엔 4단계가 미리 흐리게 보이고 진행 막대가 25%에서 시작한다(예전엔 1줄 + 막대 100%로 멈춰 있었다). 결과 화면·말풍선 정상.

**2026-11-16 (5차)**
- 테스트·도구:
  - 테스트 135개 통과(마을 47개), eslint 깨끗, `vite build` 통과.
  - `tsc` 는 기존 오류 5개 외 깨끗하다(AddFriend·FriendPlanet 의 `Friend.id`, 마을과 무관).
- 실제 단톡방 (메시지 21만 개·17명 → 주민 12·봇 2, 숫자만 봄):
  - 가드레일 통과 94%.
  - 혼잣말 261개(빵 터진 말 99, 그중 77개는 2명 이상이 웃음). 명대사 TOP3는 12명 모두 2~3명이 빵 터진 말.
  - 관계 콩트 6종 × 8개. '이름 부르는 사이'는 케미 기준 미달이라 지어낸 콩트.
  - 뽑힌 말 속 개인정보·민감 단어는 0.
  - 처리 시간: 분석 약 0.5초 + 인용 1.3~1.5초.
  - 말투 복제 보낼 내용: 7,169자, 진짜 이름 0, 서버 검사 통과, 예상 비용 약 ₩300.
- 브라우저(예시 마을):
  - 말풍선 고른 이유 표시(😂/🎤/💬), 🦗 혼잣말 장인 카드 → 섬 가장자리로 가서 실제 혼잣말 → 귀뚤귀뚤.
  - 주민 칸 💬 명대사, 이름 가리기를 켜면 실제 대사도 숨김. (11-17: `💬 실제 대사` 켬/끔 버튼은 없앰 — 만들 때 공지로 대신)
  - 🤖 말투 복제 동의 창이 화면 전체로 뜬다(취소까지만 눌러 봄).

### E. 다음 할 일 (우선순위)
1. **🤖 말투 복제를 실제로 돌려 보기 (사용자가 누름).** 순서: `/village` → 📂 파일 올리기 → 이야기 탭 → `🤖 말투 복제하기` → 경고·보낼 내용 확인 → `동의하고 보내기`(1분쯤).
   - 결과를 보고 지시문(`PERSONA_SYSTEM`)을 다듬는다.
   - '답을 읽지 못했어요'(bad-output)면 `parsePersona` 와 실제 응답 모양을 맞춘다. 사용량은 결과 창에 나온다.
2. 반응이 좋으면 **주민에게 말 걸기**: 그 사람 말투로 대답하는 채팅이다. 'AGI 느낌'이 가장 강하다.
   - 비용은 답장당 약 ₩20(Opus).
   - 🤖 표시·공유 금지 원칙은 그대로 둔다.
3. ~~분석·인용 고르기를 Web Worker 로 옮긴다.~~ → 6차에 함(D 참고). 남은 것: 폰에서는 워커 분석 자체가 몇 초 걸릴 수 있다(화면은 안 멈춤). 더 줄이려면 `quotes.ts`(1.5초)부터.
4. ~~`/village` CSP~~ → 6차에 달았다(D 참고). 남은 것:
   - **배포 뒤 헤더 확인**(읽기만):
     - `curl -sI https://innerverse-explorer.vercel.app/village | grep -i content-security`
     - `/village/` 도 같은 방법으로 본다. `/island` 엔 없어야 한다.
     - 페이지 소스에서 찾은 `/assets/village.worker-….js` 주소는 `default-src 'none'` 이어야 한다.
   - ~~글꼴 직접 호스팅~~: 마을 페이지는 시스템 글꼴로 바꿔 외부 요청 0 이 됐다.
     - 사용자가 시스템 글꼴 유지로 정했다(11-17). 나중에 Pretendard 모양이 꼭 필요해지면 전체 파일(가변 하나 2.06MB)을 `public/` 에 올린다. 화면 글자와 무관하게 같은 파일을 받는다.
     - 글자 묶음(dynamic subset)은 쓰지 않는다. 우리 서버에 올려도 접속 기록에 글자 범위가 남는다.
   - 개인정보 보호책임자를 적고 법률 검토를 받는다. 특히 말투 복제는 흉내 내는 친구들의 동의를 어떻게 받을지가 문제다.
5. ~~커밋 여부~~ → 2026-11-20 커밋함(푸시 안 함). 다음 결정은 **배포 경로**(사용자): `main` 에 합쳐 푸시(일기 3D 표본·`/lab`·모모의 섬도 같이 공개) vs 같은 저장소로 Vercel 프로젝트를 하나 더 만들어 마을만(짧은 도메인).

### E-2. 사이트로 배포·바이럴 준비 (11-17 제안, 사용자 결정 전)
사용자: "사이트 형식으로 만들고 배포하려는데 더 필요한 부분? 바이럴 타려면?" — 확인한 사실과 제안:
- **진행(11-17)**: 1·2번은 `village.html` 진입점으로 했다(D 참고).
  - **배포 뒤 미리보기 캐시 지우기**:
    - 예전에 `/village` 가 일기 앱 미리보기로 긁혔을 수 있다. 카카오는 주소마다 따로, 최소 1시간 캐시하고 기기에도 이미지를 캐시한다.
    - developers.kakao.com/tool/clear/og 에서 `…/village` 와 `…/village/` 둘 다 지운다.
    - Facebook 은 Sharing Debugger 에서 다시 긁는다(Scrape Again).
    - 미리보기 이미지를 바꿀 때는 파일 이름도 바꾼다(예: `og-village-2.jpg`, `village.html` 같이 수정). 이미지는 주소별로 캐시되기 때문이다.
    - 공유 링크의 `#` 뒤는 긁는 봇에 안 가므로 모든 공유 링크가 같은 미리보기로 나온다(의도).
  - 짧은 도메인을 Vercel 에 연결하면 `VERCEL_PROJECT_PRODUCTION_URL` 로 og:image 주소가 저절로 바뀐다(아니면 빌드 환경변수 `SITE_URL`).
- **배포 전 꼭 (막힘)**
  1. ~~**링크 미리보기**~~ (했음):
     - 지금은 `index.html` 하나뿐이다. 카톡·인스타에 `/village` 링크를 보내면 "Innerverse - 당신의 내면을 탐험하세요 / 감정 일기장" 이 뜬다.
     - → 마을 전용 진입점 `village.html`(Vite 다중 페이지)을 만든다. 마을 제목·설명·`og:image`(1200×630, 예시 마을로 찍음)를 넣고, `/village` 를 거기로 연결한다.
  2. ~~**첫 로딩 무게**~~ (했음):
     - `/village` 가 일기 앱 전체 번들(index JS 2.2MB, gzip 660KB)을 받는다. Pretendard 는 전체 글꼴(static)을 쓴다.
     - → 전용 진입점이면 마을 코드만 받는다(실제로 압축 744→355KB). 글꼴은 결국 시스템 글꼴(위 4번 참고).
     - 진입점을 따로 두면 SPA 경계 문제(VillageBoundary)도 사라진다.
  3. **무엇이 배포되나**:
     - `main` 푸시 = 이 브랜치의 표본·섬 등 미커밋 작업까지 프로덕션에 나간다.
     - 마을만 따로 내려면 같은 저장소로 Vercel 프로젝트·도메인을 하나 더 둔다(호스트별 rewrite 로 `/` → `village.html`).
  4. **짧은 도메인**: 공유 카드 이미지 맨 아래에 `{host}/village` 가 찍힌다. `innerverse-explorer.vercel.app/village` 는 스토리에서 보고 치기 어렵다.
  5. **정책 빈칸**(개인정보 보호책임자·연락처·시행일)과 만 14세 안내. 서버로 모으는 정보가 없어 가볍다.
  6. **실기기 확인**: 아이폰 사파리·카톡/인스타 인앱 브라우저에서 파일 고르기·3D·워커가 되는지. 내보내기 안내(지금은 글 3줄)를 그림이 든 단계 안내로 바꾼다.
- **있으면 좋음**
  - ~~집계~~ → 2026-12-05 넣음: `src/village/analytics.ts`(배포판에서만 `inject`, `beforeSend` 로 `#` 뒤 제거·`?s` 만 남김), 공유 링크 `?s=share`. **대시보드에서 Analytics 를 켜야 집계된다**(프로젝트 → Analytics → Enable). 정책 문서 §5·앱 FAQ "방문 수를 세나요" 갱신.
  - AI 기능은 프로덕션에서 자동으로 숨는다(`useStoryStatus` 가 JSON 을 못 받으면 null). 출시는 AI 없이(A안).
- **바이럴 장치 제안**
  - (1) 주민 1명 카드(9:16, "나는 깔깔버섯 — 이 방 웃음 담당"): 방 사람마다 자기 걸 올린다 → 다른 방으로 퍼진다.
  - (2) 단톡방에 다시 올리기 흐름: 카드 + 미리보기 문구 "우리 단톡방이 마을이 됐어 · 너는 무슨 생명체?" + 받은 사람 CTA.
  - (3) 연말 결산 각도(12월): "2026 우리 단톡방 결산" — 올해 대화 수·가장 시끄러운 달·새벽 대화왕·올해의 명대사(화면에서만).
  - (4) 릴스용 15초 영상: 예시 마을이 걸어 다니며 말하는 장면. `/village/ad` 시안 재활용.
  - 카카오 SDK 공유는 앱 키·도메인 등록이 필요하고 CSP 와 부딪힌다. 휴대폰 공유 시트(카톡 선택) + 좋은 미리보기면 충분하다.

### F. 함정·팁 (이번 세션)
- **내장 브라우저 창이 가려지면 3D 가 초당 1프레임으로 멈춘다.**
  - `requestAnimationFrame` 횟수로 확인한다.
  - 말풍선은 헤드리스 크롬 + DevTools 프로토콜로 확인했다(Node 24 내장 WebSocket으로 예시 마을을 열고 버튼을 누른 뒤 `Page.captureScreenshot`).
  - scratchpad 는 지워질 수 있으니 방식만 기억한다.
- 내장 브라우저의 파일 선택 칸은 Claude가 못 채운다. 실제 파일 화면 확인은 사용자가 올려야 한다.
- **(6차) 화면 멈춤 재기**:
  - 내장 브라우저는 '보이는 중'이라고 나와도 타이머가 1초 단위로 묶일 수 있고, `PerformanceObserver('longtask')` 는 220ms 바쁜 루프도 못 잡았다 → 내장 브라우저로는 못 잰다.
  - 헤드리스 크롬(`--headless=new`) + CDP 로 연다. 페이지에 20ms 심장박동을 깔고 최대 끊김을 본다. 먼저 220ms 바쁜 루프가 ~240ms 로 잡히는지 확인한다.
  - 가상 파일은 페이지 안에서 `new File(...)` + `DataTransfer` 로 파일 칸에 넣는다.
  - 실제 파일은 CDP `DOM.setFileInputFiles` 로 넣는다(change 이벤트까지 간다). 출력은 숫자만, 화면 캡처 금지. 크롬 프로필 폴더는 끝나면 지운다.
- **(6차) CSP 확인 요령**:
  - DevTools(`Runtime.evaluate`)로 실행한 코드는 페이지 CSP 를 건너뛴다 → 페이지에서 eval 이 된다고 CSP 가 없는 게 아니다. 'CSP 켜짐' 은 일부러 다른 출처로 fetch 해서 `securitypolicyviolation`(connect-src)이 뜨는지로 본다. 워커 안의 eval 은 정상 지표.
  - 시험 서버가 `vercel.json` 의 headers 를 읽어 그대로 붙이게 하고, 시험용 워커를 규칙에 걸리는 이름·안 걸리는 이름 두 개로 띄워 비교한다.
  - CDP `Fetch.enable` 로 localhost 밖 요청을 전부 끊으면 인터넷에 안 나가고 '어디로 가려 했는지' 만 셀 수 있다(CSP 검사는 그 전에 일어나므로 위반 판정은 그대로).
  - vitest 는 `.css` 를 빈 내용으로 바꾼다 → CSS 내용을 검사할 땐 `readFileSync`.
- **(6차) 마을 사이트 진입점 요령**:
  - 미리보기 이미지를 다시 찍을 때: 개발 서버 `/village/ad?og=1` 을 헤드리스 크롬 1200×630 으로 열고 9초쯤 기다린 뒤 JPEG(품질 86)로 찍어 `public/og-village.jpg` 에 둔다.
    - 3D 이름표(drei Html)는 z-index 가 아주 높다. 글씨 층은 `zIndex: 2147483647` 로 올린다.
  - 빌드하면 Rollup 이 두 진입점이 같이 쓰는 큰 청크 이름을 그 안의 모듈 하나로 붙인다(지금은 `csp-*.js`). 이름만 그렇고 내용은 react·three 등 공용 코드다.
  - 마을 쪽 코드를 고친 뒤에는 빌드 결과의 마을 청크에서 `supabase` 를 grep 해 0 인지 본다. 테스트도 있다.
  - 개발 서버의 `/village` 는 `server/villageSite.ts` 플러그인이 `village.html` 로 돌린다. `/village/ad`(광고 시안)는 그대로 일기 앱이 연다.
  - `vite.config.ts` 가 가져오는 파일은 Node 용 타입 검사(`tsconfig.node.json`, DOM 없음)도 받는다. 거기서 `window` 를 쓰는 `src/village/csp.ts` 를 가져오면 오류가 난다. 앱 타입 설정은 ES2020 이라 `replaceAll` 이 없다.
  - **교훈**: 웹 글꼴을 글자 묶음으로 나눠 받으면 화면 글자가 요청 패턴으로 새어 나간다. 개인 대화가 화면에 나오는 페이지에선 시스템 글꼴이나 전체 글꼴 파일만.
  - **Vercel 은 vercel.json `source` 를 path-to-regexp strict·대소문자 구분으로 맞춘다.** 그래서 `/village/:path*` 는 `/village/` 와 `/Village` 에 안 맞는다.
    - 공식 문서엔 끝의 `/` 처리가 안 나온다. vercel/vercel 의 routing-utils 코드(`sourceToRegex`)에 있다(검토 에이전트 확인).
    - headers 는 원래 요청 경로로 맞추고, SPA rewrite 보다 먼저 적용되며, `/assets` 정적 파일에도 붙는다.
  - `location.replace(location.href)` 는 주소에 `#` 이 있으면 '같은 문서 안 이동'이라 다시 받지 않는다 → 새로 불러오려면 `location.reload()`.
- (6차) 저장소 밖 vitest probe 설정은 `vitest/config` 를 못 찾는다 → `defineConfig` 없이 평범한 객체로 export 하고 `root` 는 저장소, `test.dir` 은 scratchpad 로.
- (6차) 워커 쪽 마을 모듈(`analyze`·`quotes`·`layout`·`sample`·`parse`·`build`)에서 `@/specimen/assembler` 를 가져오면 three 일부가 워커 번들에 딸려 온다. 난수·해시는 `@/specimen/rng` 에서 가져온다.
- **21만 개 방은 처리 시간이 쉽게 늘어난다.** `quotes.ts` 를 바꾸면 실제 파일로 시간을 다시 잰다. 한때 22초였는데, 낱말 번호 매기기·말마다 결과 저장·싼 검사 먼저로 1.4초가 됐다.
- 컴퓨터가 바쁘면(3D 화면·개발 서버) 무거운 검사가 시간을 넘긴다. 그래서 `village.test.ts` 는 `vi.setConfig({ testTimeout: 30_000 })`.
- Bash heredoc 은 `\\` 를 `\` 로 바꿔 보내기도 한다. 여러 줄 패치는 scratchpad 에 `.py` 를 Write 로 만들어 `python 파일 대상` 으로 돌린다.
- `Modal` 은 `document.body` 로 띄운다. 아래 패널의 `backdrop-filter` 가 안쪽 창을 패널 크기에 가두기 때문이다.
- 화면 위쪽 주민의 말풍선이 위 버튼 줄에 가려질 때가 있다(작은 문제, 미해결).
- 개발 서버는 `npm run dev`(포트 8080, `.claude/launch.json` 의 `innerverse`). 앱이 서버를 껐다 켜기도 하니 안 뜨면 `preview_list` 로 확인한다.

### G. 이번 흐름 (11-15 → 11-16)
- 11-15:
  - `/village` 를 처음 만들었다. 서버·API·계정 없이 동작한다.
  - 공유 3종과 정책 초안을 썼다.
- 11-16 오전:
  - 실제 파일로 검증했다(게임 봇 → 오락기, 봇 명령어 제외, 역할 보정).
  - 공개 링크는 이름 표시가 기본이다(사용자 결정).
  - AI 마을 이야기를 붙였다. 사용자가 키를 연결해 실제 호출을 확인했다.
- 11-16 오후: 성격대로 움직이고 말하게 했다. 티격태격·맞장구 관계를 넣었다.
- 11-16 저녁:
  - "우리 말투가 아니라 어색" → 실제 대사 인용과 🦗 혼자 있기를 넣었다.
  - "아무 말이나 말고 개웃긴 거·매운 거·성격·케미만" → 점수로 고르고, 명대사를 넣었다. 21만 개 방 속도를 최적화했다.
- 11-16 밤: "Gemini처럼 그 사람이 된 느낌" → 선택지를 물었고, 사용자가 🤖 말투 복제를 골랐다.
- 11-17 새벽(6차): 핸드오프 E-1(말투 복제)은 사용자 차례라 개발 서버만 띄워 두고, E-3 Web Worker 이전을 했다. 별도 에이전트 검토 결과 코드 버그 0. CSP 계획의 빈틈 1건(파일로 띄운 워커는 페이지 CSP를 안 물려받음)을 지적받아 E-4·VILLAGE_PLAN §9·VILLAGE_PRIVACY §5 를 고쳤다.
- 11-17 (6차 이어서): 사용자가 "CSP 달기" → `vercel.json` headers + `VillageBoundary` + `🏝️ 모모의 섬` 을 `<a href>` 로. 문서의 '/village 외부 요청 0' 은 글꼴 요청이 있어 바로잡았다. 검토 1차에서 5건 → 고침(`/village/` 규칙, 라우트 대소문자 구분, `reload()`, 문서 표현, 테스트).

## 지금 상태 (2026-11-10 · 3차)

**한 줄**: 3D 핵심 사이클에 집중하는 중. 일기 내용으로 3D 모형을 절차적으로 조립하는 **표본 생성기**와, 행성 대안인 **모모의 섬(/island)** 시안을 만들었다. **전부 커밋 안 됨** (작업 트리에만 있음). DB(Supabase)는 꺼져 있다.

### A. 이번 세션에 만든 것 (커밋 안 됨)
| 것 | 어디 | 상태 |
|---|---|---|
| 일기 → 3D 표본 생성기 (서버·AI 호출 0) | `src/specimen/` | 홈·/glass 행성 구조물로 적용. 형태 7계열 × 치수 8개 × 소품 34종. 설명은 `HANDOFF_3D_CORE.md` 8절 |
| 표본 실험실 | `/lab` (`src/specimen/SpecimenLab.tsx`) | 일기 입력 → 즉시 모형, 진열장, 다른 버전, PNG·GLB 저장. 메뉴 미노출 |
| 모모의 섬 (행성 대안 시안) | `/island` (`src/island/`) | 기록할수록 넓어지는 떠 있는 섬 + 돌아다니는 모모. 9절 |
| 규칙 기반 감정 분석 개선 | `src/lib/diaryAnalyze.ts` | 과거형 인식, '전화가·영화가→분노' 같은 오분류 제거. **DB·백엔드가 꺼진 지금 실제 앱이 이 분석기를 씀** |
| 위기 대응 공용화 + 109 통일 | `src/lib/crisis.ts`, `CareSheet.tsx`, `MomoChat.tsx` | 1393 → 109, 감지 표현 확대 |
| 친구 행성에 내 일기·아이템·주민이 뜨던 문제 | `HomeAvatarStage.tsx` `showMine`, `FriendPlanet.tsx` | 수정 |
| 구형 Safari 대응 | `src/lib/canvas.ts` | lookbehind 정규식 제거, `ctx.roundRect` 대체 |
| Supabase 새 프로젝트 준비물 | `SUPABASE_NEW_PROJECT.md`, `supabase/RUN_ALL_new_project.sql`, `.github/workflows/supabase-keepalive.yml` | 사용자가 프로젝트 생성 후 URL·anon 키를 주면 연결 |

검증: 테스트 88개 통과, 타입 검사(기존 Friend.id 5개 제외)·린트·`vite build` 통과, 빌드 결과물에 lookbehind·roundRect 없음. 브라우저로 /lab·/island·/glass·홈 확인(DB가 꺼져 예시 일기를 주입해서 봄). 별도 에이전트 코드 검토 → 확실한 버그 7건 전부 반영(3D 문서 10절).

### B. 커밋·푸시하면 생기는 일
- `main` 푸시 = **Vercel 프로덕션 자동 배포**. 홈·/glass 행성 구조물이 새 표본으로 바뀌고, /lab·/island 주소가 공개된다(메뉴엔 없음). 백엔드 변경은 없어서 Render 재배포 불필요.
- 원격보다 앞선 커밋 1개(`8b0c42b`, 행성 주민 피규어)도 아직 안 올라갔다.
- 행성 구조물을 예전 고정 7종으로 되돌리려면 `src/diorama/constants.ts` 의 `STRUCTURE_STYLE = "classic"`.

### C. 막힌 것 · 사람이 할 것
1. **Supabase 꺼짐** — 친구 계정 프로젝트 `xyypblaymphozvbrohco` 가 2026-11-05부터 DNS 소실(무료 플랜 일시정지 추정). 사용자가 **자기 계정으로 새로 만들기로 함** → `SUPABASE_NEW_PROJECT.md` 1절대로 생성 후 **Project URL + anon(publishable) 키**를 받으면: 로컬 `.env`, Vercel 환경변수 2개, Render `SUPABASE_URL` 교체 + GitHub Secrets 2개(keepalive). 옛 실사용자 데이터는 못 옮김.
2. **행성 vs 섬 결정** — 사용자가 "섬이 나은 것 같다"고 해서 /island 시안을 만듦. 교체하기로 하면 3D 문서 9절 "섬으로 갈 때 할 일".
3. 커밋·푸시 여부 (B 참고).

### D. 다음 작업 (우선순위)
1. Supabase 연결 (C-1) — 이게 돼야 실제 일기로 표본·섬이 채워진다.
2. 섬 교체 여부 결정 → 교체 시 홈·/glass 를 `IslandWorld` 로, 아이템·인물 배치를 섬 좌표로.
3. 핵심 루프 배선: 일반 일기 저장 시 행성 색·모모 성장이 안 바뀌는 문제(3D 문서 1~5절). 섬 화면은 이미 누적 기록일 성장 규칙을 씀.
4. 결과 화면에 "오늘의 표본이 자라나는 장면" 붙이기.

### E. 이번 세션 함정
- **정규식 lookbehind `(?<!…)` 금지** — Vite 기본 대상(safari14)에서 `new RegExp()`로 바뀌어 Safari 16.4 미만에서 **앱 전체가 흰 화면**. 앞 글자 소비형 `(?:^|[^가-힣])` 사용. `ctx.roundRect` 도 Safari 16 미만에 없음 → `roundRectPath`.
- R3F `useEffect(() => onGl(gl))` 처럼 **값을 반환하는 화살표**를 effect 에 넣으면 React 가 정리 함수로 착각해 캔버스가 죽는다(`destroy is not a function`). 블록 `{ onGl(gl); }` 로.
- 내장 브라우저의 **배경 탭은 애니메이션이 멈춘다** — 움직임 확인은 탭을 앞으로.
- 개발 서버·브라우저가 떠 있으면 `tsc + eslint + vitest` 를 한 번에 돌릴 때 400초를 넘길 수 있음 → 나눠서 또는 백그라운드로.
- DB가 꺼진 동안 화면 확인: 콘솔에서 `(await import('/src/store/diaryStore.ts')).useDiaryStore.getState().setEntries(...)` 로 예시 일기 주입(예시는 `src/specimen/samples.ts`).

### F. 그 밖의 진행 상황
- 2026 전국 대학생 SW 창업아이디어톤 원페이퍼: `Documents/Documents/대학교 활동/SW창업아이디어톤_2026/` (개인 참가, 11/5 마감 — 제출은 사용자가 직접).
- 인스타 바이럴·앱 간소화 방향, Supabase 상태 등은 Claude 메모리에도 있음.

---

## 0. 한 줄 상태
웹앱은 **innerverse-explorer.vercel.app** 에서 로그인 없이 체험 가능(익명 세션 + 시드 우주). 프론트 Vercel(자동 배포) · AI 백엔드 Render(**수동 배포**) · DB Supabase `xyypblaymphozvbrohco`. 원티드 AI 챔피언십 투표 진행 중, 모두의 창업 2차 결과 대기, KU 창업동아리 2학기 지원서 초안 완료.

## 1. 인프라 · 계정 (값은 넣지 않음)
| 것 | 어디 | 비고 |
|---|---|---|
| 프론트 | Vercel `yeono1220s-projects/innerverse-explorer` | `main` push → 자동 배포. 환경변수 3개(Production): `VITE_API_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`(208자 — 예전에 잘려 들어간 사고 있었음) |
| 백엔드 | Render `innerverse-explorer` (srv-dan546qjnfac73fdd65g), 무료 플랜 | **GitHub 웹훅이 안 붙어 자동 배포 안 됨** → Deploys → Manual Deploy → Deploy latest commit. 환경: `ANALYZER_BACKEND=claude`, `CLAUDE_MODEL=claude-sonnet-5`, `ANTHROPIC_API_KEY`, `ANTHROPIC_WORKSPACE_ID`(조직 키라 필요), `SUPABASE_URL`, `ALLOWED_ORIGINS`, `APP_ENV=production`, `AUTH_MODE=supabase` |
| DB | Supabase 프로젝트 `xyypblaymphozvbrohco` (대시보드 이름 DBTest, ES256 서명) | Anonymous sign-ins ON. 마이그레이션은 `supabase/migrations/` 파일을 SQL Editor에 붙여넣어 실행(0001~0016 적용됨, **0017은 미적용** — 3절) |
| 로컬 `.env` | 위 프로젝트를 가리킴. 옛 값은 `.env.bak-wtfj` | `VITE_API_URL`은 Render 주소 |
| 확인 | `curl https://innerverse-explorer.onrender.com/health` → `active_analyzer: claude`, `llm_calls_today / llm_daily_cap` | Render 무료라 첫 요청 50초(콜드스타트) |

## 2. 이번 세션에서 만든 것 (전부 main에 있음)
- **익명 로그인 + 시드 우주**: 세션 없으면 `signInAnonymously` → `seed_demo_universe()` RPC(0012)가 방문자 uid로 일기 7편·사실 5·관계 4·프로필(`user`/`user의 행성`, 연속 5일, Lv1)을 1회 복사. 실제 계정엔 절대 시드 안 됨.
- **Claude 전환**: 감정 분석·모모 대화·사진 해석(vision)·기억 요약 전부 `ClaudeAnalyzer`, `effort=low`(응답 22s→3s).
- **모모의 해석**: 분석 결과에 `insight{reason,reframe,next_step}` → `diary_entries.insight`(0016) → 결과 화면·상세의 `InsightCard`.
- **RAG 본문 노출**: 모모 프롬프트에 과거 일기 본문 발췌(140자) 포함, 날짜 대신 사건·사람으로 인용.
- **멀티모달**: 텍스트 / 음성(브라우저 STT, 오디오 미저장) / 사진(Claude vision) / 위치(역지오코딩 → 동네 이름, 좌표 미저장, 권한 거부 안내).
- **안전·비용**: 위기 단어 프론트 즉시 감지 → 1393 카드; 하루 10턴(플러스도 동일); 서버 전역 일일 LLM 상한 3000 + uid 80/일 + IP 300/일(`llm_guard`); 초과 시 규칙 기반 폴백.
- **공유 카드**: `src/lib/shareCard.ts` — 일기 1편 → 9:16 PNG(canvas, 비용 0). 모바일 OS 공유 시트 / PC 다운로드+링크 복사. `utm_source=share`.
- **온보딩**: 첫 방문 3장(행성 소개 → 감정 탭하면 행성 즉시 반응 → 첫 일기/모모 CTA). `localStorage innerverse.onboarded`.
- **행성 주민 = 저폴리 피규어**(2차 세션, 아직 **미커밋** — 아래 "커밋 대기" 참고): `src/planet-items/PlanetPeople.tsx` — `relations`(장기기억)의 사람들을 모모와 같은 결(구 머리 + 캡슐 몸 + 점 눈)로 코드 생성해 표면에 세움. 홈 · `/glass`(디오라마 `src/diorama/Planet.tsx`) · pitch 글래스 행성 공통, 같은 자리. 시각 속성은 `src/services/relationStats.ts`가 **일기 본문에서 직접 계산**(DB 컬럼은 캐시): sentiment→몸 색(긍정 초록/중립 하늘/갈등 주황, 갈등이면 모모에게 등 돌림), 언급된 일기 수→크기 0.8~1.3배, 30일 무언급→반투명 💤, 마지막 언급 시 감정→머리 위 떠다니는 구슬, 관계 유형→장식(가족 리본/친구 캡/동료 안경/연인 하트). 상한 12명(언급 순), 이름 5자. `PEOPLE_VARIANT = "statue"` 한 줄로 석상 버전. 탭 → `/search?q=이름` → 검색 화면 "모모에게 얘기하기 →" 카드 → `/momo/chat?about=이름`(첫 인사·첫 턴 RAG·프로필에 그 사람 컨텍스트). `/memory` 관계 목록에 "일기 N편 · 💤" 표시. 단위 테스트 `relationStats.test.ts`(9개).
- **출석 DB 연동**: `profiles.last_check_in`(0015), `saveProgress` upsert→update 버그 수정, 재하이드레이트 레이스 수정.
- **에셋 슬롯**: `public/momo/momo.png`(3D 모모 렌더본, `/dev/momo-render`에서 재생성), `public/items/i1~i7.png` 넣으면 자동 교체.
- **Sentry**: `VITE_SENTRY_DSN` / `SENTRY_DSN` 넣으면 켜짐(아직 DSN 없음).
- **기타**: 파비콘(행성), Lovable 잔재 제거, 모바일 스크롤 고정, 위치·음성 UI 정직화(가짜 재생 버튼 제거).

## 3. 아직 사람이 해야 할 것
0. **커밋 대기**: 2차 세션 변경분(행성 주민 피규어 · `0017` · `relationStats`)은 작업 트리에만 있음. `git status`로 확인 후 `git add -A && git commit` → push 하면 Vercel 자동 배포(백엔드 변경 없음 → Render 재배포 불필요). 타입체크·테스트 55개·`vite build` 통과 확인됨.
0. **0017 실행**: `supabase/migrations/0017_relations_mentions.sql`을 SQL Editor에 붙여넣기 — `relations.mention_count/last_emotion` 캐시 컬럼 + 기존 행 백필. 안 돌려도 앱은 동작(프론트가 일기에서 계산, select 400 한 번 뒤 기본 컬럼으로 폴백)하지만, 모모 프롬프트의 `수진(친구·N회)` 표기와 백엔드 쪽 활용이 안 된다.
1. Anthropic 콘솔 **지출 한도**(console.anthropic.com/settings/limits, 월 $90 권장)
2. Render **유료 전환**($7) 또는 UptimeRobot로 `/health` 10분 핑 — 콜드스타트 제거
3. Sentry 가입 → DSN 2개를 Vercel/Render 환경변수에
4. Render GitHub 웹훅 복구(Settings → Repository → Reconnect) — 안 하면 백엔드 바뀔 때마다 수동 배포
5. yejin님 전달: 에셋 파일명 규칙, **스키마 변경은 마이그레이션 파일로**(대시보드 직접 수정으로 `nickname NOT NULL` 사고 있었음)
6. KU 창업동아리 서류: `Documents/대학교 활동/26-1/KU 창업동아리/KU창업동아리_2026-2_plan-it_지원서류_초안.docx` + `INNERVERSE_시스템구성도.png` — 빈칸(학년·생년월일·송욱봉 정보·인호 교수님 성함) 채워서 HWP에 옮기기

## 4. 다음 작업 후보 (우선순위 순)
1. **푸시 알림** — PWA 웹 푸시 또는 Capacitor. 리텐션의 핵심. (공유 카드만으로는 바이럴 유입이 그날 이탈)
2. **클로즈드 베타 100명 + 측정** — D1/D7/D30, 일기 수, 구독 전환 의향 대시보드
3. **모모 캐릭터 바이블** — 말투·금지어·리듬, 이름 부르기, 세션 간 대화 이어받기(지금 history 6턴)
4. **신뢰 장치** — 개인정보처리방침, "내 데이터 전체 삭제", 위기 대응 흐름 문서
5. **기능 다이어트** — 홈 카드 8→3, 안 쓰는 화면 숨기기
6. 시드 우주 끄는 시점 결정(0012 RPC 비활성) — 그때 온보딩이 진짜 첫 경험이 됨

## 5. 행성 주민의 캐릭터 — 제안대로 구현됨 (2차 세션), 감상 후 조정할 것
**질문(고연오)**: 인물들을 행성 위에 떠다니게 할지, 석상(statue)처럼 세울지. 인물 캐릭터의 스코프도 정해야 함.

**결정(구현)**: 기본은 **표면 위 저폴리 피규어**, 떠다니는 건 머리 위 감정 구슬만. 석상은 `PlanetPeople.tsx`의 `PEOPLE_VARIANT = "statue"`(회색 돌 재질·받침대·고정 포즈·구슬 없음). 사용자가 아직 실물을 못 봤으니 다음 세션은 **`/glass`에서 한 바퀴 돌려 본 감상**부터.
- 조정 손잡이: 홈 피규어 크기 `HomeAvatarStage` ratio 0.34, 디오라마 `diorama/Planet.tsx` ratio 0.27, 라벨 `LABEL_Y`/planeGeometry 4.4×1.1, 치수 상수(`HEAD_Y`, `BODY_R` …). 홈 200px 캔버스에선 이름이 안 읽히는 게 정상 — 탭 유도 문구가 대신한다.
- 관계 유형은 키워드 정규식(`relationKind`) — 모델이 '지인'처럼 주면 장식 없음(의도). 별칭은 `nameVariants`가 호칭(님/씨/이/아/야)만 떼고 찾음. 그 외 별칭은 못 잡고 mention_count 최소 1로 유지.
- 백엔드 `PROMPT_REFLECT`는 손대지 않음(관계 name/relation/sentiment만). 언급 횟수·감정은 프론트가 일기에서 계산해 DB에 캐시(`memory.ts cacheMentionStats`) → Render 재배포 불필요.
- 후보: 주민 탭 시 모모 말풍선 한 줄("수진 얘기, 오랜만이네"), 관계 거리(친밀도)를 모모와의 거리로.

**원래 제안(참고)**: 둘을 섞되 기본은 **표면 위 저폴리 피규어**, 상태 변화는 **떠다니는 요소**로.
- **형태**: 모모와 같은 결(구 머리 + 캡슐 몸, 결정면 아님)로 코드 생성 — 에셋 0, 모모 옆에 서도 이질감 없음. 머리 위에 이름 라벨.
- **관계 데이터 → 시각 속성**
  | 데이터 | 표현 |
  |---|---|
  | `sentiment` 긍정/중립/갈등 | 몸 색(초록/하늘/주황) · 갈등이면 모모에게서 등을 돌린 자세 |
  | 언급 횟수 (신규 컬럼 `mention_count`) | 피규어 크기 0.8~1.3배 |
  | 마지막 언급일 (`last_mentioned`) | 30일 넘으면 반투명·"잠든" 표시, 다시 언급되면 깨어남 |
  | 최근 함께 나온 감정 (신규 `last_emotion`) | 머리 위 작은 감정색 구슬이 **떠다님** — "떠다니는" 요소는 여기 |
  | 관계 유형(가족/친구/동료/연인) | 머리 장식 하나(리본·모자·안경) 정도로만 |
- **인터랙션**: 탭 → 그 사람 일기 목록(지금 구현됨) + "모모에게 이 사람 얘기하기" 버튼 → 모모 대화가 그 사람 컨텍스트로 시작.
- **스코프 상한**: 표시 12명(언급 순), 이름 5자, 사용자가 `/memory`에서 "잊기"하면 사라짐.
- **필요한 작업**: `relations`에 `mention_count int`, `last_emotion text` 컬럼(마이그레이션) + `reflect` 갱신 로직 + `PlanetPeople` 피규어 지오메트리(반나절). 석상 버전은 피규어를 회색·정적 포즈로 두는 변형이라 같은 코드에서 토글 가능.
- 대안 A "정령 오브(orb)" — 감정색 발광 구가 낮은 궤도로 떠다님, 관계 거리 = 궤도 반경. 에셋 0이고 예쁘지만 "사람"으로 읽히기 어려움. 홈 화면 밀도가 이미 높아 비추천.

## 6. 함정 · 팁
- Windows: 소스는 CRLF 혼재. 파이썬으로 편집할 때 `\r\n`→`\n` 정규화 후 되돌리기. 콘솔 출력은 `PYTHONIOENCODING=utf-8`.
- 300줄 넘는 파일을 bash heredoc(`cat > f <<'EOF'`)으로 쓰면 이 환경에서 셸 파싱이 깨질 수 있음(`unexpected EOF while looking for matching`) → 큰 새 파일은 Write 도구. heredoc 안의 `\`도 한 겹 벗겨질 수 있으니 경로는 `/` 로.
- `/glass` 라우트는 `src/diorama/`(DioramaScene→Scene→Planet). `src/glass-momo/GlassPlanet.tsx`는 pitch 전용이라 두 행성에 같이 올릴 건 두 파일 다 손대야 한다.
- 0017 미적용 DB에선 첫 `relations` select가 400 한 번 → 기본 컬럼으로 폴백(에러 아님, `memory.ts mentionColsMissing`).
- `backend/main.py`에 `/health`가 3개 정의돼 있고 앞 2개는 `'''` 주석 블록 안(죽은 코드). 살아 있는 건 마지막 것.
- `supabase/migrations/0013_*.sql`이 두 개(팀원 `user_items`, 내 `anon_safe_profile_trigger`) — 둘 다 적용됨, 번호만 충돌.
- 타입체크: `npx tsc -p tsconfig.app.json --noEmit` — `AddFriend.tsx/FriendPlanet.tsx`의 `Friend.id` 에러 5개는 팀원 코드 기존 문제(빌드엔 영향 없음).
- Claude in Chrome 확장은 Supabase SQL 에디터에서 자주 멈춤 → SQL은 파일로 만들어 사용자에게 붙여넣기 요청이 빠름. Render 배포 메뉴는 좌표 클릭(1428,130) 후 `find "menuitem Deploy latest commit"`.
- 내장 브라우저 패널은 마이크·위치 권한이 막혀 있음(앱 문제 아님).
- 익명 테스트 계정이 DB에 계속 쌓임 → 대회 끝나면 `delete from auth.users where is_anonymous and created_at < now() - interval '30 days'`(이건 의도적 정리이니 실행 전 확인).

## 7. 자주 쓰는 경로
- 앱: `src/app/screens/*`, UI: `src/app/ui/*`, 3D: `src/diorama/`, `src/glass-momo/`, `src/planet-items/`
- 서비스: `src/services/{auth,demoSeed,diaryApi,memory,relationStats,rag,profileApi,cloudSync}.ts`, API: `src/lib/api.ts`
- 백엔드: `backend/{main,analyzers,auth,config}.py` — 프롬프트는 `analyzers.py`의 `PROMPT_ANALYZE`, `PROMPT_MOMO_SYSTEM`
- DB: `supabase/migrations/0001~0017`(0017 미적용), 재실행용 `supabase/RUN_ME_*.sql`
- 지원서류·구성도: `Documents/대학교 활동/26-1/KU 창업동아리/`
