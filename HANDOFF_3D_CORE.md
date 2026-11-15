# INNERVERSE 3D 핵심 사이클 재구축 핸드오프 (2026-11-10)

> 새 세션에서 이 파일을 먼저 읽히면 바로 이어서 작업할 수 있다.
> 목표는 기능을 더하는 것이 아니라 **하나의 사이클을 제대로 동작하게** 만드는 것이다.

---

## 0. 한 줄 목표

**일기 1편을 저장하면 → 행성 색이 바뀌고 → 구조물이 하나 생기고 → 모모가 자란다.**
이 장면이 홈과 /glass 두 화면에서 같은 데이터로, 새로고침해도 그대로 보이게 만든다.

이 문장에 없는 것(모모 대화, 주간 리뷰, 은하수, 인벤토리, 친구, 편지 등)은 이번 작업 범위가 아니다. 지우지 말고 건드리지 않는다.

---

## 1. 지금 상태 — 무엇이 되고 무엇이 끊겨 있나

코드로 확인한 사실이다(2026-11-10).

| 사이클 단계 | 상태 | 근거 |
|---|---|---|
| 일기 저장 | ✅ 동작 | `src/app/screens/DiaryWrite.tsx:169` analyzeText → `:207` 결과 화면 이동 |
| 감정 분석 | ✅ 동작 | Claude 또는 규칙 기반 폴백. 결과는 `diaryStore.entries`에 저장 |
| 구조물 생성 | ⚠️ /glass에서만 | `src/diorama/Structures.tsx`가 `diaryStore.entries`에서 직접 그림(일기 1편 = 구조물 1개). **홈 행성에는 구조물이 없음** |
| 행성 색 변화 | ❌ 끊김 | 행성 색 출처가 `emotionStore.emo`인데, 일반 일기 저장 경로가 이걸 갱신하지 않음. 갱신하는 곳은 모모 대화 완료(`DiaryComplete.tsx:70`), 온보딩(`Onboarding.tsx:53`), 감정 버튼(`feed`)뿐. 게다가 **메모리에만 있어 새로고침하면 초기값으로 돌아감** |
| 홈 행성 색 | ❌ 고정 | `HomeAvatarStage.tsx:40` 표면 색이 가입 때 고른 `planetColor` 고정. 감정과 무관 |
| 결과 화면 행성 | ❌ 고정 | `EmotionResult.tsx:63` 도 `planetColor` 고정 2D 행성 |
| 모모 성장 | ❌ 끊김 | 단계 = `streak`(`growth.ts` `streakToStage`). streak는 **출석 버튼**(`Attendance.tsx:27` → `claimDailyReward`)으로만 오름. 일기 저장과 무관 |
| 성장 벌칙 | ❌ 문제 | `userStore.ts` `claimDailyReward`: 하루 빠지면 streak=1, 14 넘으면 1로 순환 → **모모가 씨앗으로 돌아감** |

요약: **구조물만 데이터 기반이고, 색과 성장은 데이터와 끊겨 있다.**

---

## 2. 3D 코드 지도 — 남길 것 / 합칠 것 / 무시할 것

| 경로 | 역할 | 판단 |
|---|---|---|
| `src/diorama/` (Planet, Structures, Momo, MomoCharacter, growth, utils, constants, CameraRig, DioramaScene) | **/glass 라우트 실제 화면** | ✅ 기준 구현. 여기서 출발 |
| `src/diorama/MomoCharacter.tsx` | 모모 메시, 7단계 외형 | ✅ 그대로 재사용 |
| `src/diorama/Structures.tsx` + `utils.ts placeStructures` | 감정별 구조물 7종, 일기 id 해시로 위치 결정 | ✅ 재사용. 홈에도 붙일 것 |
| `src/app/ui/HomeAvatarStage.tsx` | 홈의 작은 3D 행성(반지름 0.6) | 🔁 diorama 행성과 **같은 컴포넌트**로 합칠 대상 |
| `src/planet-items/PlanetPeople.tsx` + `services/relationStats.ts` | 일기 속 인물 피규어 | ✅ 유지(이미 데이터 기반, 테스트 있음) |
| `src/planet-items/PlanetItems.tsx` | 상점 아이템 | ⏸ 이번 범위 밖. 이미지 없어 이모지로 뜸 → 캡처 품질 저하. 숨기는 걸 권장 |
| `src/glass-momo/` | 옛 글래스 모모 씬. `GlassMomoScene`은 `src/pages/Index.tsx`에서만 import, **라우트 없음** | 🚫 사실상 죽은 코드. 단 `constants.ts`의 `BRANCH`/`COL`/`SLUG_OF`, `sharedRefs.ts`, `EmotionParticles`, 오버레이들은 diorama가 import 중 → 삭제 말고 참조만 정리 |
| `src/pitch/glass-momo/` | /pitch 랜딩용 복사본 | 🚫 무시(손대지 말 것) |
| `src/app/ui/planet.tsx` `Planet2D` | 온보딩·결과 화면·공유 카드의 2D 행성 | 🔁 색 출처만 통일 |
| `src/store/emotionStore.ts` | 감정 상태 + 말풍선·버스트 연출 | 🔁 **행성 색의 출처에서 빼고**, 연출(버스트·말풍선·hop) 전용으로 축소 |

### 색 테이블이 4개다 (같은 감정이 화면마다 다른 색)
- `src/store/diaryStore.ts` `EMOTION_COLORS` (기쁨 #E8C45F …) ← **기준으로 삼을 것**
- `src/glass-momo/constants.ts` `BRANCH` tint/soul, `COL`
- `src/store/userStore.ts` `PLANET_COLORS` (6색, 7감정을 못 담음)
- `src/pitch/glass-momo/constants.ts` (무시)

---

## 3. 재구축 설계 — 일기가 유일한 출처

핵심 원칙: **행성 상태는 저장하지 않고, 일기 목록에서 매번 계산한다.**
그러면 새로고침·기기 변경·시드 데이터 모두 자동으로 맞는다.

```
diaryStore.entries  ──►  derivePlanet(entries)  ──►  { color, emoMix, structures, stage, recordedDays }
                                 (순수 함수, 테스트 가능)            │
                                                                  ├─► 홈 행성 (작게)
                                                                  ├─► /glass 행성 (크게)
                                                                  ├─► 결과 화면 (이전→이후 전환)
                                                                  └─► 공유 카드 / 2D 행성
```

### 새 파일: `src/core/planetState.ts` (순수 함수만, React·Three 의존 없음)

| 함수 | 입력 → 출력 | 규칙 |
|---|---|---|
| `emotionMix(entries, now)` | 일기 → 7감정 비율 | 최근 7일 일기의 `emotions` 가중 평균. 최근일수록 가중(예: 오늘 1.0, 6일 전 0.4). 일기 없으면 중립(차분) |
| `planetColor(mix)` | 비율 → hex 3톤(hi/mid/lo) | `EMOTION_COLORS` 기준 가중 블렌딩. `shareCard.ts`의 `toneOf` 를 옮겨 재사용 |
| `structures(entries)` | 일기 → 구조물 목록 | 기존 `placeStructures` 그대로 이동 |
| `recordedDays(entries)` | 일기 → 기록한 날짜 수(중복 날짜 1회) | **로컬 날짜** 기준(`toISOString` 금지 — UTC라 KST 0~9시가 전날로 잡힘) |
| `growthStage(days)` | 누적 기록일 → 1~7단계 | **누적, 절대 내려가지 않음.** 예: 1·2·3·5·7·10·14일. 연속 여부와 무관 |
| `derivePlanet(entries, now)` | 위를 묶어 한 번에 | 홈·/glass·결과 화면이 모두 이것만 호출 |

### 컴포넌트 정리
1. **`<PlanetCore radius detail />` 하나로 통일** — diorama `Planet.tsx`의 표면·코어·대기 + `Structures` + `PlanetPeople` + 모모를 담고, 색은 `derivePlanet` 결과만 받는다. 홈(`HomeAvatarStage`)과 /glass(`diorama/Planet`)가 같은 컴포넌트를 반지름만 다르게 쓴다.
2. **모모 단계**: `useCurrentStage()`를 `growthStage(recordedDays(entries))` 로 교체. 미리보기 스크럽(`useGrowthPreview`)은 유지.
3. **emotionStore**: `emo`/`branch`는 행성 색에 쓰지 않는다. 저장 직후 연출(버스트 파티클, hop, 말풍선)만 트리거한다.
4. **결과 화면(`EmotionResult`)**: 저장 전 entries로 `derivePlanet` → 저장 후 entries로 `derivePlanet` → 두 색 사이를 약 1초 보간 + 새 구조물 등장 + 단계가 올랐으면 "모모가 자랐어". 지금의 1.4초 스피너와 고정색 2D 행성을 대체한다.

### 건드리지 않을 것
- 백엔드(`backend/*`) — 이번 작업은 프론트만. Render 재배포 불필요.
- DB 스키마 — 새 컬럼 없음. 일기 테이블만 읽는다.
- `streak`/`claimDailyReward`/레벨·별조각 — 그대로 두되 모모 단계 계산에서만 뺀다(출석 화면은 계속 동작).

---

## 4. 작업 순서 (각 단계가 끝나면 브라우저로 확인)

1. **`src/core/planetState.ts` + `planetState.test.ts`** — 순수 함수와 테스트 먼저. 아래 6번의 기준을 테스트로 쓴다.
2. **색 단일화** — `EMOTION_COLORS`를 기준표로 `planetColor`가 쓰게 하고, `Planet2D`가 hex 톤을 받도록 prop 추가.
3. **/glass 연결** — `diorama/Planet.tsx`의 `targetCol` 계산을 `derivePlanet().color`로 교체. 구조물은 이미 동작하니 그대로.
4. **홈 연결** — `HomeAvatarStage`를 `PlanetCore`로 교체(또는 같은 색·구조물 소스를 쓰게). 홈 행성에도 구조물이 보여야 한다.
5. **모모 성장 교체** — `growth.ts useCurrentStage`를 누적 기록일 기반으로.
6. **결과 화면 전환 장면** — 이전→이후 색 보간 + 새 구조물 + 성장 알림.
7. **연출 정리** — 저장 직후 `emotionStore.setEmotions` 대신 연출 전용 트리거 호출(버스트·말풍선).

### 완료 기준 (테스트 + 화면 확인)
- [ ] 일기 1편 저장 → 홈 행성과 /glass 행성의 색이 **같은 색으로** 바뀐다.
- [ ] 새로고침해도 색·구조물·모모 단계가 그대로다.
- [ ] 일기 N편 = 구조물 N개, 홈과 /glass 위치가 같다.
- [ ] 기록일이 늘면 모모가 자라고, **하루 빠지거나 15일째가 돼도 단계가 내려가지 않는다.**
- [ ] KST 오전 0~9시에 쓴 일기도 그날 날짜로 센다.
- [ ] 결과 화면에서 이전 색 → 오늘 색 전환이 보인다.
- [ ] `npx vitest run`, `npx tsc -p tsconfig.app.json --noEmit`(기존 Friend.id 에러 5개 제외), `npm run build` 통과.

---

## 5. 지금 환경에서 막히는 것

- **Supabase가 꺼져 있다** — `xyypblaymphozvbrohco.supabase.co` DNS가 사라짐(2026-11-05부터, 11-10 재확인). 무료 플랜 일시정지로 추정. 대시보드에서 Restore 해야 함(사용자만 가능). 그 전엔 로컬·배포 모두 빈 행성.
- **복구 전 로컬 테스트 방법** — 브라우저 콘솔에서 스토어에 시드 일기를 직접 넣으면 된다:
  ```js
  const D = await import('/src/store/diaryStore.ts');
  D.useDiaryStore.getState().setEntries([/* {id,date,preview,body,audioSec,emotions:[{label,pct}],keywords,primary,insight} */]);
  ```
  또는 `.env`에서 Supabase 변수를 비우면 `isSupabaseConfigured=false`가 되어 `DEMO_ENTRIES`로 동작한다(`diaryStore.ts:163`). 시드 내용은 `supabase/migrations/0012_anon_demo_seed.sql`.
- **푸시 안 된 커밋 1개** — `8b0c42b`(행성 주민 피규어). `git push origin main` 필요. Vercel 자동 배포.
- **`0017_relations_mentions.sql` 미적용** — 안 돌려도 동작(프론트가 계산). 급하지 않음.

---

## 6. 함정

- 소스 줄바꿈이 CRLF/LF 혼재. 파이썬으로 편집하면 `\r\n` 정규화 후 되돌릴 것.
- 날짜는 `userStore.ts`의 `todayStr()`(로컬) 기준으로 통일. `DiaryWrite.tsx:172`, `DiaryComplete.tsx`, `Calendar.tsx`에 `toISOString().slice(0,10)`(UTC)이 남아 있다.
- `LevelUpWatcher`가 레벨업 시 어느 화면에서든 `/levelup`으로 끌고 간다. 결과 화면 전환 장면을 가로채면 `LevelUpWatcher.tsx` 첫 줄에서 막을 것.
- 무료 플랜 주 5편 제한(`src/lib/plan.ts`) — 매일 쓰는 테스트를 하면 6일째 막힌다. 테스트 중엔 올려 둘 것.
- 홈 3D 캔버스는 200px 남짓이라 이름 라벨은 안 읽히는 게 정상.
- `/glass`는 `src/diorama/`이고, `src/glass-momo/GlassPlanet.tsx`는 /pitch와 죽은 Index 전용이다. 이름에 속지 말 것.
- 감정 슬러그 변환: 한글 라벨 ↔ `Emo7`(joy/calm/love/sad/anger/tension/empty)는 `glass-momo/constants.ts`의 `SLUG_OF`, `diorama/utils.ts`의 `emotionLabelToKey`.

---

## 7. 이번 범위 다음 (참고만)

- 홈 간소화: 3D 행성 + 모모 + "오늘 마음 남기기" 버튼 하나 + 맥락 카드 1장. 나머지는 플래그로 숨김(`SESSION_HANDOFF.md`·메모리의 간소화안 참고).
- 10초 기록: 감정 1탭 + 한 줄이면 저장, 감정만 고르면 AI 호출 0회.
- 일기 경로 위기 연계(지금은 모모 대화에만 있음), 상담전화 표기 1393 → 109 갱신.
- 공유 카드 기본값에서 해석 문장·키워드 빼기(원문 0%).

---

## 8. 2026-11-10 추가: 일기 → 3D 표본(specimen) 생성기 — 구현됨

일기 1편 = 그 일기만의 3D 모형 1개. **백엔드·AI 호출·외부 에셋 없이** 브라우저에서 절차적으로 조립한다.
`/glass`와 홈 행성의 구조물이 이걸로 바뀌었고(`src/diorama/Structures.tsx`의 `STRUCTURE_STYLE = "specimen"`, `"classic"`으로 되돌리기 가능), `/lab` 실험실에서 직접 써 보고 PNG·GLB로 뽑을 수 있다.

### 방식 (왜 이 방법인가)
| 방식 | 다양성 | 비용 | 백엔드 | 스타일 일관성 |
|---|---|---|---|---|
| 고정 에셋 (예전 7종) | 7 | 0 | 불필요 | 높음 |
| 텍스트→3D 생성 AI | 무한 | 건당 과금·수십 초 | 필요 | 낮음 |
| **절차적 조립 (채택)** | 사실상 무한 | 0 | 불필요 | 높음 (같은 부품·같은 팔레트) |

```
일기 ─features.ts─► 특징(감정 비율·각성도·글 길이·문장 속 단어·음성 여부)
     ─recipe.ts──► 설계도 JSON (형태 계열 · 보조 장식 · 치수 8개 · 색 5개 · 소품 ≤3 · seed)
     ─build.ts───► 기본 도형 수십 개를 정점 색으로 칠해 지오메트리 2개(일반·발광)로 병합 → 표본 1개 = 그리기 2번
```
- **형태 계열 7종**(대표 감정): 꽃나무·돌탑·하트꽃·비구름 기억돌(비석 대신)·불꽃 결정·시계탑·열린 새장(문은 항상 열림).
- **치수**(감정 비율 연속값): 키·퍼짐·개수·처짐(슬픔)·날카로움(긴장·분노)·꽃(기쁨·사랑)·빛(각성도)·크기 → 같은 계열도 일기마다 다르다.
- **보조 장식**(두 번째 감정 14% 이상): 작은 꽃·조약돌·하트·물방울·불씨·톱니·빈 고리.
- **소품 34종**(문장 속 단어): 우산·커피·책·고양이·케이크·노트북·달·별 … `motifs.ts`의 정규식. 음성 일기는 마이크.
- **seed**: 일기 id 해시 → 같은 일기는 항상 같은 모양, `variant`로 같은 일기의 다른 버전.

### 파일
`src/specimen/` — `types.ts`(설계도 계약), `features.ts`, `recipe.ts`(+`normalizeRecipe` 검증), `assembler.ts`(조립기·난수), `archetypes.ts`, `motifs.ts`, `parts.ts`, `build.ts`(+캐시 400개), `materials.ts`, `Specimen.tsx`, `PlanetSpecimens.tsx`, `samples.ts`, `SpecimenLab.tsx`(/lab), `specimen.test.ts`(13개).

### 늘리는 법
- **소품 추가**: `types.ts`의 `MOTIF_IDS`에 id, `motifs.ts`의 `MOTIFS`에 `{ id, name, icon, pattern, build }` 한 항목. 단어가 다른 단어 속에 끼면 lookbehind로 막는다(예: `(?<![우])산(에|을)` — "우산을" 제외).
- **형태 추가/변형**: `archetypes.ts`의 해당 함수에서 `p.*` 치수로 개수·각도를 바꾸면 된다. 좌표 규칙: 바닥 y=0, 정면 +z, 높이 1 안팎.
- **AI로 다양성 확장(선택)**: LLM이 설계도 JSON만 내게 하면 된다 → `normalizeRecipe`로 검증 후 그대로 렌더(렌더러 수정 없음). 기본 경로는 계속 무료·오프라인.

### 같이 고친 것
- `src/lib/diaryAnalyze.ts` 규칙 기반 분석: 과거형(슬펐·기뻤·아팠·설렜 …) 인식, '대화·화장실·영화'가 분노로 잡히던 문제 제거. 백엔드가 꺼졌을 때 실제 앱도 이 분석기를 쓴다.
- 위기 단어 정규식을 `src/lib/crisis.ts`로 분리(모모 대화·실험실 공유). 실험실은 위기 표현이면 109 안내 + 저장 막음.

### 아직 남은 것 (1~5절 그대로 유효)
- 일반 일기 저장 시 **행성 색**·**모모 성장** 배선은 여전히 끊겨 있다(표본은 일기에서 직접 그리므로 바로 보이지만, 행성 바탕색·모모 단계는 별개).
- 결과 화면에 "오늘의 표본이 생기는 장면"을 붙이면 사이클이 완성된다(`Specimen` 컴포넌트에 `recipeFromEntry(entry)`만 넘기면 됨).

---

## 9. 2026-11-10 추가: 모모의 섬 (/island) — 행성 대안 시안, 구현됨

동그란 행성 대신 **우주에 떠 있는 섬**. 같은 일기 데이터로 /glass(행성)와 나란히 비교하려고 별도 화면으로 만들었다. 행성 코드는 그대로다.

- **배치**: 일기를 오래된 것부터 가운데에서 바깥으로 해바라기 나선에 놓는다(`src/island/layout.ts`). 새 일기는 항상 가장자리에 붙고 기존 자리는 안 움직인다 → **기록할수록 섬이 넓어진다.** 가운데 광장엔 모모의 '마음 관측소'.
- **지형**: 잔디·흙·바위 밑동·종유석 + 일기마다 감정색 흙 조각(감정 지도) + 빈 땅의 풀·꽃·돌 (`terrain.ts`, 표본과 같은 조립기로 그리기 2번).
- **모모**(`MomoWanderer.tsx`): 표본을 하나씩 찾아가(최근 일기일수록 자주) 대표 감정에 맞는 한마디(판단·훈계 없는 반말) → 쉬고 → 다음. 가끔 관측소 앞에서 쉬거나 빈 땅 산책. 다른 표본·관측소는 비켜 걷는다. 표본을 누르면 그리로, 빈 땅을 누르면 그 자리로 간다.
- **성장**: 모모 단계 = 누적 기록일(1·2·3·5·7·10·14일), 절대 하락 없음 — 1~5절에서 제안한 새 규칙을 이 화면에서 먼저 적용. 몸속 빛은 가장 최근 일기 감정색.
- **화면**(`IslandPage.tsx`): 모모 따라가기 카메라, 사진(PNG) 저장, 아래 칸에 쓴 일기는 **저장하지 않는 미리보기**로 가장자리에 자라 오른다(빛나는 테두리). 내 일기가 없으면 예시 16편. 위기 표현이면 109 안내 + 사진 저장 막음.
- **테스트**: `island.test.ts` 7개 (겹침 없음·광장 비움·자리 고정·섬 확장·성장 단계·지형 범위).

### 행성 대신 섬으로 갈 때 할 일
1. 홈(`HomeAvatarStage`)과 /glass 를 `IslandWorld` 로 교체 (작은 화면은 카메라만 가깝게). 행성은 플래그로 남겨 두기.
2. 아이템(`PlanetItems`)·인물(`PlanetPeople`) 배치를 위도·경도 → 섬 좌표로. 저장된 user_items 의 lat·lon 은 거리·각도로 바꿔 읽으면 DB 변경 없음.
3. 앱 전체 모모 단계(`useCurrentStage`)를 누적 기록일 규칙으로 (layout.ts `growthStageFromDays` 재사용).
4. 문구: "행성" → "우주에 떠 있는 내 마음의 섬" 정도로 풀면 이름은 유지 가능.

---

## 10. 2026-11-10 코드 검토 반영 (별도 에이전트 검토)

### 고친 확실한 버그
1. **lookbehind 정규식 → 구형 iOS 흰 화면** (`motifs.ts`): 앞 글자 소비형 `(?:^|[^가-힣])` 로 교체. 테스트가 lookbehind 재등장을 막는다.
2. **분노 오분류** (`diaryAnalyze.ts`): '전화가·영화가·대화가'가 분노로 잡히고 '화를 냈다'는 놓치던 것 → '화'가 단어 첫 글자일 때만.
3. **친구 행성에 내 표본·아이템·주민 표시** → `HomeAvatarStage` `showMine={false}` (FriendPlanet).
4. **/lab 을 떠날 때 캔버스 오류** (effect 가 렌더러를 정리 함수로 반환) → 수정.
5. **소품 오인식** 20여 건 (필요가→요가, 준비가→비, 부산에→산, 전화를 걸었다→산책, 마음먹었다→밥, 가슴이 뛰었다→달리기, 보리차→고양이, 첫눈에 반했다→눈사람, 작별을→별, 자책을→책, 모집에→집, 정리정돈→돈, 동기가 안 생긴다→친구 …) → 회귀 테스트 포함.
6. **'해 보고 싶다'→사랑, '여유가 없다·한숨 쉬었다'→차분** 오분류 → 채점 전 제거.
7. **고정 7종 설정이 홈엔 안 먹던 것** → `STRUCTURE_STYLE` 을 `diorama/constants.ts` 로 옮겨 홈·/glass 공통.

### 같이 반영한 개선
- 캐시: 정규화한 설계도로 키·빌드(LLM 설계도 대비), 상한 120 + 밀려나면 GPU 해제, 캔버스가 사라질 때 공유 재질·지오메트리 해제(`SpecimenGpuJanitor`) → 사라진 렌더러가 메모리에 남지 않음.
- 행성: 표본을 프레임마다 4개씩 나눠 세움(첫 화면 멈춤 방지), 위도를 넓이 기준으로 고르게, 지형 굴곡에 맞춰 세움, 땅 소품 1개(compact).
- GLB 저장 시 면 법선 재계산(블렌더에서도 각진 모양), 진열장 PNG 도 위기 표현이면 막음.
- 위기 표현 확대('살고 싶지 않다', '죽어버리고 싶다', '목숨을 끊', '극단적 선택'), 상담전화 109 통일.

### 남은 제안 (안 함)
- 행성 위 표본 전체를 지오메트리 하나로 합치기(그리기 호출 2×N → 2). 일기 80편 이상이면 고려.
- 행성 위 표본 간 겹침은 줄었지만 80편 이상이면 여전히 생긴다 → 섬으로 가면 자연히 해결(나선 배치는 겹침 없음).
