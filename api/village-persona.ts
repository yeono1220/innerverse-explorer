// Vercel 서버 함수: /__village/persona (vercel.json rewrites) — '🤖 말투 복제' (동의 후, 가드레일 통과한 짧은 말 ≤20개·말투 카드, 이름은 '주민N').
// 처리 내용은 server/villageApi.ts 에 있다(개발 서버와 같은 코드). 키는 Vercel 환경 변수 ANTHROPIC_API_KEY 에서만 읽는다.
// 1분쯤 걸린다 → vercel.json functions.maxDuration 300 (Hobby 플랜 최대).
// 상대 import 는 .js 확장자 필수: Vercel 이 TS 를 파일마다 NodeNext ESM 으로 바꾸고 경로를 그대로 두어, 확장자가 없으면 배포에서 ERR_MODULE_NOT_FOUND (테스트가 검사).
import "@anthropic-ai/sdk"; // server/villageStory.ts 는 SDK 를 변수 경로로 늦게 불러서 Vercel 의 파일 추적기가 못 본다 → 여기서 정적으로 적어 번들에 넣는다
import { villageFetchHandler } from "../server/villageApi.js";

export default { fetch: villageFetchHandler("persona") };
