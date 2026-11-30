// @vitest-environment node
// 관계 마을 Claude 통로 — Vercel 서버 함수·개발 서버가 같이 쓰는 처리기(server/villageApi.ts)와 배포 설정(vercel.json·api/·package.json) 검사.
// Claude 는 부르지 않는다: 호출 부분(run)은 가짜로 바꾸고, 모양 검사에서 거절되는 경우만 진짜 runVillageRoute 를 쓴다.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BODY_LIMIT, RATE, RateLimiter, clientIp, runVillageRoute, sameOrigin, villageFetchHandler, villageStatus, type RouteResult, type VillageRoute } from "../../server/villageApi";
import { analyzeChat } from "./analyze";
import { storyPayload } from "./llmPayload";
import { parseKakao } from "./parse";
import { personaPayload } from "./personaPayload";
import { buildQuotes } from "./quotes";
import { sampleChatText } from "./sample";
import { STORY_MODEL_DEFAULT } from "./storyShared";

const SITE = "https://innerverse-explorer.vercel.app";
const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");

/** 브라우저가 보내는 모양의 POST (같은 출처 Origin, Vercel 이 붙이는 x-forwarded-for) */
const post = (route: VillageRoute, body: string, headers: Record<string, string> = {}) =>
  new Request(`${SITE}/__village/${route}`, { method: "POST", headers: { "Content-Type": "application/json", Origin: SITE, "x-forwarded-for": "203.0.113.7", ...headers }, body });

/** 헤더만 흉내 낸 요청 (content-length 처럼 fetch 가 직접 못 붙이는 헤더를 시험할 때) */
const fakeReq = (method: string, headers: Record<string, string>, text = "", url = `${SITE}/__village/persona`) =>
  ({ method, url, headers: new Headers(headers), text: async () => text }) as unknown as Request;

/** Claude 호출 대신: 받은 인자를 기록하고 정해진 답을 돌려준다 */
const fakeRun = (result: RouteResult = { status: 200, body: { ok: true, model: "claude-test", usage: { input: 10, output: 20 } } }) => {
  const calls: { route: VillageRoute; body: unknown; key: string; model: string }[] = [];
  const run = async (route: VillageRoute, body: unknown, key: string, model: string) => {
    calls.push({ route, body, key, model });
    return result;
  };
  return { calls, run };
};

/** 테스트 출력에 처리기 로그를 남기지 않는다 (로그 내용은 따로 검사) */
const quiet = () => undefined;

const sample = (() => {
  const parsed = parseKakao(sampleChatText());
  const model = analyzeChat(parsed.messages, { title: parsed.title });
  const quotes = buildQuotes(parsed.messages, model);
  return { persona: personaPayload(model, quotes), story: storyPayload(model).user };
})();

describe("Claude 통로 처리기 (Vercel 함수·개발 서버 공통)", () => {
  it("GET 상태: 키가 없으면 configured:false (화면이 지금처럼 숨김), 있으면 true — 키 값은 안 나간다", async () => {
    const off = await villageFetchHandler("story", { env: {} })(new Request(`${SITE}/__village/story`));
    expect(off.status).toBe(200);
    expect(off.headers.get("cache-control")).toBe("no-store");
    expect(await off.json()).toEqual({ configured: false, key: false, sdk: true, model: STORY_MODEL_DEFAULT });
    const on = await villageFetchHandler("persona", { env: { ANTHROPIC_API_KEY: "sk-ant-test", VILLAGE_STORY_MODEL: "claude-haiku-5-5" } })(new Request(`${SITE}/__village/persona`));
    const j = await on.json();
    expect(j).toEqual({ configured: true, key: true, sdk: true, model: "claude-haiku-5-5" });
    expect(JSON.stringify(j)).not.toContain("sk-ant");
    expect(await villageStatus({})).toMatchObject({ configured: false, key: false });
  });

  it("POST 가 아니면 405, 다른 출처면 403, 키가 없으면 503 — Claude 는 부르지 않는다", async () => {
    const { calls, run } = fakeRun();
    const h = villageFetchHandler("story", { env: {}, run, log: quiet });
    const put = await h(new Request(`${SITE}/__village/story`, { method: "PUT", headers: { Origin: SITE } }));
    expect(put.status).toBe(405);
    expect(put.headers.get("allow")).toBe("GET, POST");
    expect(await h(post("story", "{}", { Origin: "https://evil.example" })).then((r) => r.status)).toBe(403);
    expect(await h(fakeReq("POST", {}, "{}")).then((r) => r.status)).toBe(403); // Origin·Referer 둘 다 없음
    expect(await h(post("story", "{}")).then((r) => r.json())).toEqual({ ok: false, reason: "no-key" });
    expect(calls).toHaveLength(0);
  });

  it("같은 출처 판정: Origin 또는 Referer 의 호스트가 host·x-forwarded-host·요청 주소 중 하나와 같아야 한다", () => {
    expect(sameOrigin(fakeReq("POST", { origin: SITE }))).toBe(true);
    expect(sameOrigin(fakeReq("POST", { referer: `${SITE}/village?x=1` }))).toBe(true);
    expect(sameOrigin(fakeReq("POST", { origin: "https://preview-abc.vercel.app", "x-forwarded-host": "preview-abc.vercel.app" }, "", "http://localhost/__village/persona"))).toBe(true);
    expect(sameOrigin(fakeReq("POST", { origin: "https://innerverse-explorer.vercel.app.evil.example" }))).toBe(false);
    expect(sameOrigin(fakeReq("POST", { origin: "null" }))).toBe(false);
    expect(sameOrigin(fakeReq("POST", {}))).toBe(false);
    expect(clientIp(fakeReq("POST", { "x-forwarded-for": "198.51.100.9, 10.0.0.1" }))).toBe("198.51.100.9");
    expect(clientIp(fakeReq("POST", { "x-real-ip": "198.51.100.10" }))).toBe("198.51.100.10");
    expect(clientIp(fakeReq("POST", {}))).toBe("unknown");
  });

  it("본문 크기: content-length 나 실제 크기가 한도(이야기 24000·말투 240000 바이트)를 넘으면 413", async () => {
    const { calls, run } = fakeRun();
    const env = { ANTHROPIC_API_KEY: "k" };
    expect(BODY_LIMIT).toEqual({ story: 24000, persona: 240000 });
    const declared = await villageFetchHandler("persona", { env, run, log: quiet })(fakeReq("POST", { origin: SITE, "content-length": String(BODY_LIMIT.persona + 1) }, "{}"));
    expect(declared.status).toBe(413);
    const big = await villageFetchHandler("story", { env, run, log: quiet })(post("story", JSON.stringify({ user: "가".repeat(BODY_LIMIT.story) }))); // 한글 3바이트 → 한도 넘음
    expect(await big.json()).toEqual({ ok: false, reason: "too-large" });
    expect(calls).toHaveLength(0);
  });

  it("예시 마을 페이로드가 통로를 지나 그대로 전달되고(키·모델 포함), 답은 개발 서버와 같은 모양으로 돌아온다", async () => {
    const reply = { residents: { 주민1: { idle: ["ㅋㅋ"] } }, pairs: [] };
    const { calls, run } = fakeRun({ status: 200, body: { ok: true, reply, model: "claude-sonnet-5-5", usage: { input: 5000, output: 3000 } } });
    const env = { ANTHROPIC_API_KEY: "sk-ant-test", VILLAGE_STORY_MODEL: "claude-sonnet-5-5" };
    const r = await villageFetchHandler("persona", { env, run, log: quiet })(post("persona", JSON.stringify({ user: sample.persona })));
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toMatch(/application\/json/);
    expect(await r.json()).toEqual({ ok: true, reply, model: "claude-sonnet-5-5", usage: { input: 5000, output: 3000 } });
    expect(calls).toEqual([{ route: "persona", body: { user: sample.persona }, key: "sk-ant-test", model: "claude-sonnet-5-5" }]);
    // 실패 답도 그대로 (개발 서버는 ok:false 를 502 로 보낸다)
    const bad = fakeRun({ status: 502, body: { ok: false, reason: "refusal" } });
    const r2 = await villageFetchHandler("story", { env, run: bad.run, log: quiet })(post("story", JSON.stringify({ user: sample.story })));
    expect(r2.status).toBe(502);
    expect(await r2.json()).toEqual({ ok: false, reason: "refusal" });
  });

  it("runVillageRoute: 키 없음 503, JSON 아님·다른 모양·대화 원문 꼴은 400 — 모양 검사 뒤에만 Claude 로 간다", async () => {
    expect(await runVillageRoute("persona", { user: sample.persona }, "", "m")).toEqual({ status: 503, body: { ok: false, reason: "no-key" } });
    for (const body of [null, "x", { user: "not json" }, { user: JSON.stringify({ prompt: "아무 말" }) }, { user: JSON.stringify({ residents: [], relations: [] }) }]) expect(await runVillageRoute("persona", body, "k", "m"), JSON.stringify(body)).toEqual({ status: 400, body: { ok: false, reason: "bad-request" } });
    for (const body of [null, { user: sample.persona }, { user: JSON.stringify({ village: {}, residents: [], bonds: [], relations: [] }) }]) expect(await runVillageRoute("story", body, "k", "m"), JSON.stringify(body)).toEqual({ status: 400, body: { ok: false, reason: "bad-request" } });
    // 예시 마을 페이로드 자체는 검사를 통과한다 (실제 호출은 하지 않으므로 여기서 멈춘다)
    const { validatePersonaRequest } = await import("./personaShared");
    const { validateStoryRequest } = await import("./storyShared");
    expect(validatePersonaRequest({ user: sample.persona })).toBe(sample.persona);
    expect(validateStoryRequest({ user: sample.story })).toBe(sample.story);
  });

  it("호출 수 한도: IP 당 분당·시간당, 인스턴스 전체 분당 — 넘으면 429 + Retry-After, 시간이 지나면 다시 열린다", async () => {
    let t = 1_700_000_000_000;
    const limiter = new RateLimiter(() => t);
    const { calls, run } = fakeRun();
    const h = villageFetchHandler("persona", { env: { ANTHROPIC_API_KEY: "k" }, run, limiter, log: quiet });
    const body = JSON.stringify({ user: sample.persona });
    const hit = (ip: string) => h(post("persona", body, { "x-forwarded-for": ip })).then((r) => r.status);
    expect(RATE.persona).toEqual({ perMinute: 3, perHour: 15, instancePerMinute: 20 });
    for (let i = 0; i < RATE.persona.perMinute; i++) expect(await hit("203.0.113.1")).toBe(200);
    const blocked = await h(post("persona", body, { "x-forwarded-for": "203.0.113.1" }));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("60");
    expect(await blocked.json()).toEqual({ ok: false, reason: "rate-limit" });
    expect(await hit("203.0.113.2")).toBe(200); // 다른 IP 는 그대로
    t += 61_000;
    expect(await hit("203.0.113.1")).toBe(200); // 1분 지나면 다시
    // 시간당 한도: 분마다 3개씩 → 15개째까지만
    const limiter2 = new RateLimiter(() => t);
    const h2 = villageFetchHandler("persona", { env: { ANTHROPIC_API_KEY: "k" }, run, limiter: limiter2, log: quiet });
    let ok = 0;
    for (let i = 0; i < 30; i++) {
      if (i % 3 === 0) t += 61_000;
      if ((await h2(post("persona", body, { "x-forwarded-for": "203.0.113.3" }))).status === 200) ok++;
    }
    expect(ok).toBe(RATE.persona.perHour);
    // 인스턴스 전체: IP 를 바꿔 가며 때려도 분당 20개
    const limiter3 = new RateLimiter(() => t);
    const h3 = villageFetchHandler("persona", { env: { ANTHROPIC_API_KEY: "k" }, run, limiter: limiter3, log: quiet });
    let ok3 = 0;
    for (let i = 0; i < 40; i++) if ((await h3(post("persona", body, { "x-forwarded-for": `198.51.100.${i}` }))).status === 200) ok3++;
    expect(ok3).toBe(RATE.persona.instancePerMinute);
    expect(calls.length).toBe(RATE.persona.perMinute + 2 + RATE.persona.perHour + RATE.persona.instancePerMinute);
    // 거절된 호출은 기록하지 않는다 (계속 두드려도 창이 밀리지 않음)
    const lim = new RateLimiter(() => 0);
    expect(lim.allow("a", [{ limit: 1, windowMs: 1000 }])).toBe(true);
    expect(lim.allow("a", [{ limit: 1, windowMs: 1000 }])).toBe(false);
    expect(lim.allow("a", [{ limit: 2, windowMs: 1000 }])).toBe(true);
  });

  it("로그에는 경로·상태·토큰 수만 남고, 본문(친구들의 실제 말)은 한 글자도 안 남는다", async () => {
    const lines: string[] = [];
    const { run } = fakeRun({ status: 200, body: { ok: true, reply: { residents: {}, pairs: [] }, model: "claude-sonnet-5-5", usage: { input: 4321, output: 1234 } } });
    const h = villageFetchHandler("persona", { env: { ANTHROPIC_API_KEY: "sk-ant-secret" }, run, log: (l) => lines.push(l) });
    await h(post("persona", JSON.stringify({ user: sample.persona })));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^\[village\/persona\] 200 \d+ms in=4321 out=1234 claude-sonnet-5-5$/);
    const samples = (JSON.parse(sample.persona) as { residents: { samples: string[] }[] }).residents.flatMap((r) => r.samples);
    expect(samples.length).toBeGreaterThan(10);
    for (const s of samples) expect(lines[0]).not.toContain(s);
    expect(lines[0]).not.toContain("sk-ant");
  });
});

describe("배포 설정 — Vercel 서버 함수", () => {
  const vercel = JSON.parse(read("../../vercel.json")) as { fluid?: boolean; functions: Record<string, { maxDuration: number }>; rewrites: { source: string; destination: string }[] };
  const pkg = JSON.parse(read("../../package.json")) as { dependencies: Record<string, string>; devDependencies: Record<string, string> };

  it("/__village/story·persona 는 api/ 함수로 가고, 그 규칙은 index.html 폴백보다 앞에 있다 (CSP connect-src 'self' 라 같은 도메인)", () => {
    const at = (s: string) => vercel.rewrites.findIndex((r) => r.source === s);
    expect(vercel.rewrites[at("/__village/story")]?.destination).toBe("/api/village-story");
    expect(vercel.rewrites[at("/__village/persona")]?.destination).toBe("/api/village-persona");
    for (const s of ["/__village/story", "/__village/persona"]) expect(at(s), s).toBeLessThan(at("/(.*)"));
    // 브라우저 쪽이 부르는 주소와 같다
    expect(read("./aiStatus.ts")).toContain('fetch("/__village/story"');
    expect(read("./personaRequest.ts")).toContain('fetch("/__village/persona"');
    expect(read("./AiStory.tsx")).toContain('fetch("/__village/story"');
  });

  it("함수 파일이 있고(Web 표준 fetch 처리기), SDK 를 정적으로 import 해 번들에 넣고, 공통 처리기를 쓴다", () => {
    for (const [f, route] of [
      ["../../api/village-story.ts", "story"],
      ["../../api/village-persona.ts", "persona"],
    ] as const) {
      const src = read(f);
      expect(src, f).toContain('import "@anthropic-ai/sdk"');
      expect(src, f).toContain(`export default { fetch: villageFetchHandler("${route}") }`);
      expect(src, f).not.toMatch(/process\.env\.ANTHROPIC_API_KEY\s*=|sk-ant-/); // 키를 코드에 쓰지 않는다
    }
    expect(read("../../server/villageApi.ts")).not.toMatch(/\(\?<[=!]/); // 옛 사파리 규칙은 서버 코드엔 안 해당하지만 같은 습관
  });

  it("함수가 닿는 파일의 상대 import 는 .js 확장자 — Vercel 은 TS 를 파일마다 NodeNext ESM 으로 바꾸고 경로를 그대로 두므로, 확장자가 없으면 배포에서 ERR_MODULE_NOT_FOUND", () => {
    // 2026-11-30 @vercel/node 34 의 build() 를 직접 돌려 확인: 확장자 없으면 TS2835 + 불러오기 실패, .js 면 추적(nft 가 .ts 로 다시 찾음)·불러오기 모두 됨
    for (const f of ["../../api/village-story.ts", "../../api/village-persona.ts", "../../server/villageApi.ts", "../../server/villageStory.ts", "../../server/villagePersona.ts"]) {
      const rel = [...read(f).matchAll(/from\s+["'](\.{1,2}\/[^"']+)["']/g)].map((m) => m[1]);
      expect(rel.length, f).toBeGreaterThan(0);
      for (const spec of rel) expect(spec, `${f}: ${spec}`).toMatch(/\.js$/);
    }
  });

  it("말투 복제는 1분쯤 걸린다 → maxDuration 300 (Hobby 플랜 최대, Fluid compute 기준), fluid 켬", () => {
    expect(vercel.fluid).toBe(true);
    const entry = Object.entries(vercel.functions).find(([glob]) => /^api\/village-\*\.ts$|^api\/\*\*?/.test(glob));
    expect(entry).toBeDefined();
    expect(entry![1].maxDuration).toBeGreaterThanOrEqual(120);
    expect(entry![1].maxDuration).toBeLessThanOrEqual(300);
  });

  it("@anthropic-ai/sdk 는 서버 함수 런타임 의존성 → dependencies", () => {
    expect(pkg.dependencies["@anthropic-ai/sdk"]).toBeDefined();
    expect(pkg.devDependencies["@anthropic-ai/sdk"]).toBeUndefined();
  });

  it("개발 서버(vite.config.ts)도 같은 처리기를 쓴다 — 두 곳의 응답 모양이 갈라지지 않게", () => {
    const cfg = read("../../vite.config.ts");
    expect(cfg).toMatch(/runVillageRoute\(/);
    expect(cfg).toMatch(/villageStatus\(/);
    expect(cfg).not.toMatch(/generateStory\(|generatePersona\(/);
  });
});
