// 방문 집계가 실제로 붙이는 스크립트 확인 (jsdom): 같은 출처 /_vercel/insights/script.js 하나, 외부 주소 0, 개발 모드에선 아무것도 안 붙임
import { afterEach, describe, expect, it, vi } from "vitest";

const scripts = () => Array.from(document.querySelectorAll("script")).map((s) => s.getAttribute("src") ?? "");

describe("startAnalytics", () => {
  afterEach(() => {
    document.head.innerHTML = "";
    document.body.innerHTML = "";
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("배포판: 같은 출처 스크립트 하나만 붙이고(외부 주소 0) beforeSend 가 걸린다", async () => {
    vi.stubEnv("PROD", true);
    const { startAnalytics } = await import("./analytics");
    startAnalytics();
    expect(scripts()).toEqual(["/_vercel/insights/script.js"]);
    expect(scripts().join(" ")).not.toMatch(/https?:/);
    // 스크립트가 아직 안 왔을 때 inject 는 window.va(...) 호출을 window.vaq 큐에 쌓는다 → ["beforeSend", fn] 이 있어야 한다
    const w = window as unknown as { vaq?: [string, unknown][] };
    const hook = w.vaq?.find((x) => x[0] === "beforeSend")?.[1] as ((e: { type: string; url: string }) => { url: string }) | undefined;
    expect(typeof hook).toBe("function");
    expect(hook!({ type: "pageview", url: "https://x.app/village?s=share#v=p1.abc" }).url).toBe("https://x.app/village?s=share");
  });

  it("개발 모드: 아무것도 붙이지 않는다 (디버그 스크립트는 외부 주소)", async () => {
    vi.stubEnv("PROD", false);
    const { startAnalytics } = await import("./analytics");
    startAnalytics();
    expect(scripts()).toEqual([]);
  });
});
