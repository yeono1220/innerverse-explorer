// 관계 마을 사이트 진입점(village.html). 일기 앱(라우터·Supabase·Sentry·테마 CSS) 없이 마을만 띄운다.
// → 첫 로딩이 가볍고, 링크 미리보기(제목·이미지)도 마을 것으로 나간다.
// /village 주소는 vercel.json rewrites(배포)와 vite.config.ts villageSite(개발·미리보기)가 이 페이지로 잇는다.
import { createRoot } from "react-dom/client";
import VillagePage from "./VillagePage";
import { startAnalytics } from "./analytics";
import "./village.css";

startAnalytics(); // 배포판에서만: 익명 방문 수 (analytics.ts)
createRoot(document.getElementById("root")!).render(<VillagePage />);
