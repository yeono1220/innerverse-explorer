import * as Sentry from "@sentry/react";
// 에러 모니터링 — VITE_SENTRY_DSN 이 있을 때만 켠다 (없으면 no-op).
const SENTRY_DSN = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_SENTRY_DSN;
// URL 의 # 뒤(관계 마을 공유 데이터)는 에러 보고에도 싣지 않는다 — '#' 뒤는 이 기기 밖으로 안 나간다는 약속.
const stripHash = (u?: string) => (u ? u.replace(/#.*$/, "") : u);
if (SENTRY_DSN) {
  Sentry.init({
    dsn: SENTRY_DSN,
    tracesSampleRate: 0.1,
    environment: import.meta.env.MODE,
    beforeSend(event) {
      if (event.request?.url) event.request.url = stripHash(event.request.url);
      return event;
    },
    beforeBreadcrumb(b) {
      if (b.data) {
        for (const k of ["from", "to", "url"]) if (typeof b.data[k] === "string") b.data[k] = stripHash(b.data[k]);
      }
      return b;
    },
  });
}
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./styles/innerverse.css";

createRoot(document.getElementById("root")!).render(<App />);
