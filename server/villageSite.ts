// 관계 마을 사이트용 Vite 플러그인 — vite.config.ts 가 쓰고, 테스트(src/village/village.test.ts)가 직접 시험한다.
// - 개발·미리보기 서버: /village, /village/ (+ ?쿼리) → /village.html (배포에서는 vercel.json rewrites 가 같은 일을 한다)
//   configureServer 안에서 바로 use 하므로 Vite 의 SPA 대체(index.html)보다 먼저 돈다 — 함수를 돌려주면 나중에 돌아 안 된다.
// - village.html 의 __SITE_URL__ → 사이트 주소(링크 미리보기 이미지는 절대 주소여야 한다).
//   SITE_URL 환경변수 > Vercel 이 주는 프로덕션 도메인(VERCEL_PROJECT_PRODUCTION_URL, 사용자 도메인을 달면 그것) > 지금 주소
import type { IncomingMessage, ServerResponse } from "http";
import type { Plugin } from "vite";

/** 마을 사이트 페이지(village.html)를 여는 주소: /village, /village/ (+ ?쿼리). vercel.json rewrites 와 같은 범위 */
export const VILLAGE_PAGE_RE = /^\/village\/?(\?.*)?$/;

export const DEFAULT_SITE = "https://innerverse-explorer.vercel.app";

export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  const prod = env.VERCEL_PROJECT_PRODUCTION_URL;
  return (env.SITE_URL || (prod ? `https://${prod}` : DEFAULT_SITE)).replace(/\/+$/, "");
}

export function villagePageRewrite(req: IncomingMessage, _res: ServerResponse, next: () => void): void {
  const m = VILLAGE_PAGE_RE.exec(req.url ?? "");
  if (m) req.url = `/village.html${m[1] ?? ""}`;
  next();
}

export function villageSite(env: Record<string, string | undefined> = process.env): Plugin {
  const site = siteUrl(env);
  return {
    name: "village-site",
    configureServer(server) {
      server.middlewares.use(villagePageRewrite);
    },
    configurePreviewServer(server) {
      server.middlewares.use(villagePageRewrite);
    },
    transformIndexHtml(html) {
      return html.split("__SITE_URL__").join(site); // replaceAll 은 앱 쪽 타입 설정(ES2020)에 없다
    },
  };
}
