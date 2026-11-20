// /village 의 CSP(vercel.json)는 '문서'를 받을 때 붙고, 그 문서가 살아 있는 동안 계속 남는다.
// 이 앱은 화면을 바꿔도 같은 문서를 계속 쓰므로(SPA) 앱 안에서 마을 ↔ 다른 화면을 오가면
// - 마을에서 나갈 때: CSP 가 다른 화면에 남아 그 화면의 통신(Supabase·AI 서버)이 막히고
// - 마을로 들어올 때: CSP 없이 마을이 열린다(보호 없음).
// 그래서 경계를 넘으면 문서를 새로 불러온다(VillageBoundary).

/** vercel.json 의 마을 CSP 규칙("/village/:path*" + "/village/")이 붙는 경로인가.
 *  Vercel 은 경로를 엄격하게 맞춘다(끝의 / 를 따로 보고, 대소문자를 가린다):
 *  "/village"·"/village/"·"/village/ad" 는 붙고, "/village/ad/"·"/Village" 는 안 붙는다. */
export const isVillagePath = (path: string) => path === "/village" || path === "/village/" || /^\/village(?:\/[^/]+)+$/.test(path);

/** 라우터는 /village// · /vill%61ge 같은 주소로도 마을을 띄우지만(끝의 / 여러 개 허용, %인코딩을 풀고 맞춤)
 *  Vercel 의 CSP 규칙은 거기에 안 붙는다 → 그런 주소면 정식 주소를 돌려준다(# · ? 는 그대로). 정식 주소면 null */
export function canonicalVillageUrl(loc: { pathname: string; search: string; hash: string }): string | null {
  return isVillagePath(loc.pathname) ? null : `/village${loc.search}${loc.hash}`;
}

/** 이 문서를 처음 받은 경로 — 앱 모듈이 처음 실행될 때(라우터가 움직이기 전) 기록한다.
 *  (App 이 이 파일을 바로 가져오므로 첫 화면에서 실행된다. Performance API 가 없는 옛 브라우저에서도 된다) */
const INITIAL_PATH: string | null = typeof window === "undefined" ? null : window.location.pathname;
export const documentPath = (): string | null => INITIAL_PATH;

/** 지금 화면이 문서의 CSP 범위와 다르면 true → 새로 불러와야 한다 */
export function crossesVillageBoundary(docPath: string | null, current: string): boolean {
  return docPath !== null && isVillagePath(docPath) !== isVillagePath(current);
}
