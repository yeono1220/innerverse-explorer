// 방문 집계 — Vercel Web Analytics (쿠키 없음, 스크립트·전송 주소 모두 같은 출처 /_vercel/insights/… → 마을 CSP 그대로 통과).
// 보내는 것: 페이지 주소·유입 경로·국가·브라우저 종류 같은 익명 방문 기록뿐. 대화 내용·이름은 애초에 주소에 없고,
// 공유 링크의 # 뒤(마을 데이터)는 브라우저가 어디에도 안 보내지만 여기서도 한 번 더 떼어 낸다.
// 배포판(PROD)에서만 켠다 — 개발 모드의 디버그 스크립트는 외부 주소라 마을의 '외부 요청 0' 과 맞지 않는다.
import { inject, type BeforeSendEvent } from "@vercel/analytics";

/** 집계로 보낼 주소: # 뒤를 떼고, ? 뒤는 s(유입 표시: share 등)만 남긴다 */
export function analyticsUrl(url: string): string {
  try {
    const u = new URL(url);
    const s = u.searchParams.get("s");
    u.hash = "";
    u.search = s ? `?s=${encodeURIComponent(s)}` : "";
    return u.toString();
  } catch {
    return url.split("#")[0].split("?")[0];
  }
}

export function scrubEvent(e: BeforeSendEvent): BeforeSendEvent {
  return { ...e, url: analyticsUrl(e.url) };
}

export function startAnalytics(): void {
  if (!import.meta.env.PROD) return;
  inject({ mode: "production", beforeSend: scrubEvent }); // mode 를 못 박아 개발용 외부 디버그 스크립트로 빠지지 않게
}
