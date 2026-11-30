// 관계 마을 Claude 통로의 공통 처리기 — Vercel 서버 함수(api/village-story.ts·api/village-persona.ts)가 쓰고,
// 개발 서버(vite.config.ts)도 같은 runVillageRoute 로 요청을 처리한다 → 두 곳의 응답 모양이 같다.
//   GET  → { configured, key, sdk, model }  (키가 없으면 configured:false → 화면이 기능을 숨긴다)
//   POST → { ok:true, story|reply, model, usage } | { ok:false, reason, detail? }
// 지키는 것:
// - API 키는 환경 변수 ANTHROPIC_API_KEY 에서만 읽는다(Vercel 대시보드 또는 .env.local). 브라우저로 가지 않는다.
// - POST 만, 같은 도메인(Origin/Referer)에서 온 요청만, 본문 크기 제한, IP 당 분당·시간당 호출 수 제한.
// - 요청 본문(친구들의 실제 짧은 말이 들어 있다)은 절대 로그에 남기지 않는다. 남기는 것은 경로·상태·토큰 수뿐.
// - 이 파일과 여기서 닿는 server/*.ts 의 상대 import 는 .js 확장자 필수 (Vercel 의 NodeNext ESM 컴파일, 테스트가 검사).
import { validatePersonaRequest } from "../src/village/personaShared.js";
import { STORY_MODEL_DEFAULT, validateStoryRequest } from "../src/village/storyShared.js";
import { generatePersona } from "./villagePersona.js";
import { generateStory, sdkInstalled } from "./villageStory.js";

export type VillageRoute = "story" | "persona";

/** 요청 본문 최대 크기(바이트) — validate…Request 의 글자 수 한도(12000·60000자)보다 넉넉한 거친 방어선 */
export const BODY_LIMIT: Record<VillageRoute, number> = { story: 24000, persona: 240000 };

/** 호출 수 한도 — IP 하나당 분당·시간당, 그리고 이 인스턴스 전체 분당 (비용 브레이크) */
export const RATE: Record<VillageRoute, { perMinute: number; perHour: number; instancePerMinute: number }> = {
  story: { perMinute: 6, perHour: 30, instancePerMinute: 40 },
  persona: { perMinute: 3, perHour: 15, instancePerMinute: 20 },
};

/** process.env 모양 (테스트에서는 필요한 두 값만 넣는다) */
export interface VillageEnv {
  ANTHROPIC_API_KEY?: string;
  VILLAGE_STORY_MODEL?: string;
  [name: string]: string | undefined;
}

export interface VillageStatus {
  configured: boolean;
  key: boolean;
  sdk: boolean;
  model: string;
}

export function villageConfig(env: VillageEnv = process.env): { key: string; model: string } {
  return { key: env.ANTHROPIC_API_KEY || "", model: env.VILLAGE_STORY_MODEL || STORY_MODEL_DEFAULT };
}

/** GET 상태 — 키 유무만 알린다(키 값은 절대 안 나간다) */
export async function villageStatus(env: VillageEnv = process.env): Promise<VillageStatus> {
  const { key, model } = villageConfig(env);
  const sdk = await sdkInstalled();
  return { configured: !!key && sdk, key: !!key, sdk, model };
}

export interface RouteResult {
  status: number;
  body: { ok: boolean; reason?: string; model?: string; usage?: { input: number; output: number } } & Record<string, unknown>;
}

/** POST 본문(JSON 으로 읽은 것) → 응답 코드·본문. 모양 검사(validate…Request)를 통과한 것만 Claude 로 간다 */
export async function runVillageRoute(route: VillageRoute, body: unknown, key: string, model: string): Promise<RouteResult> {
  if (!key) return { status: 503, body: { ok: false, reason: "no-key" } };
  if (route === "story") {
    const user = validateStoryRequest(body);
    if (!user) return { status: 400, body: { ok: false, reason: "bad-request" } };
    const parsed = JSON.parse(user) as { relations: unknown[]; residents: unknown[] };
    const r = await generateStory({ apiKey: key, model, user, counts: { relations: parsed.relations.length, residents: parsed.residents.length } });
    return { status: r.ok ? 200 : 502, body: r };
  }
  const user = validatePersonaRequest(body);
  if (!user) return { status: 400, body: { ok: false, reason: "bad-request" } };
  const parsed = JSON.parse(user) as { relations: { i: number }[]; residents: { id: string }[] };
  const relCount = parsed.relations.reduce((mx, r) => Math.max(mx, r.i + 1), 0); // i = 마을 관계 목록에서의 번호
  const r = await generatePersona({ apiKey: key, model, user, ids: parsed.residents.map((x) => x.id), relCount });
  return { status: r.ok ? 200 : 502, body: r };
}

/**
 * 메모리 호출 수 버킷. Fluid compute 는 인스턴스를 얼마간 재사용하므로 그동안은 남지만, 인스턴스가 늘거나 바뀌면 비워진다.
 * 완전한 방어가 아니라 비용 브레이크 — 더 세게 막으려면 Vercel Firewall 의 속도 제한을 쓴다.
 */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private readonly now: () => number = Date.now) {}

  /** 모든 규칙(windowMs 안에 limit 번 미만)을 지키면 기록하고 true, 하나라도 넘으면 기록 없이 false */
  allow(key: string, rules: { limit: number; windowMs: number }[]): boolean {
    const t = this.now();
    const keep = Math.max(...rules.map((r) => r.windowMs));
    const arr = (this.hits.get(key) ?? []).filter((x) => t - x < keep);
    const over = rules.some((r) => arr.filter((x) => t - x < r.windowMs).length >= r.limit);
    if (!over) arr.push(t);
    this.hits.set(key, arr);
    if (this.hits.size > 5000) this.prune(t, keep);
    return !over;
  }

  private prune(t: number, keep: number) {
    for (const [k, arr] of this.hits) if (!arr.some((x) => t - x < keep)) this.hits.delete(k);
    if (this.hits.size > 5000) this.hits.clear(); // 그래도 넘치면(IP 를 바꿔 가며 때리는 경우) 통째로 비운다 — 메모리를 지키는 쪽이 낫다
  }
}

/** Origin(없으면 Referer)의 호스트가 요청받은 호스트와 같은가 — 다른 사이트에서 이 통로로 키를 쓰지 못하게 */
export function sameOrigin(req: Request): boolean {
  const hosts = new Set<string>();
  const add = (h: string | null) => h?.split(",").forEach((x) => x.trim() && hosts.add(x.trim().toLowerCase()));
  add(req.headers.get("x-forwarded-host"));
  add(req.headers.get("host"));
  try {
    hosts.add(new URL(req.url).host.toLowerCase());
  } catch {
    /* 상대 주소면 헤더만 본다 */
  }
  const from = req.headers.get("origin") || req.headers.get("referer");
  if (!from) return false;
  try {
    return hosts.has(new URL(from).host.toLowerCase());
  } catch {
    return false; // "null" 같은 값
  }
}

export function clientIp(req: Request): string {
  const first = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  return first || req.headers.get("x-real-ip") || "unknown";
}

export interface HandlerOptions {
  /** 기본 process.env (테스트에서 바꿔 끼운다) */
  env?: VillageEnv;
  limiter?: RateLimiter;
  /** 기본 runVillageRoute (테스트에서 Claude 호출을 가짜로 바꾼다) */
  run?: typeof runVillageRoute;
  log?: (line: string) => void;
}

/** Web 표준 (Request) => Response 처리기 — Vercel Node 함수의 `export default { fetch }` 에 그대로 꽂는다 */
export function villageFetchHandler(route: VillageRoute, opts: HandlerOptions = {}): (req: Request) => Promise<Response> {
  const limiter = opts.limiter ?? new RateLimiter();
  const run = opts.run ?? runVillageRoute;
  const log = opts.log ?? ((line: string) => console.log(line));
  const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra } });
  return async (req: Request): Promise<Response> => {
    const env = opts.env ?? process.env;
    if (req.method === "GET") return json(200, await villageStatus(env));
    if (req.method !== "POST") return json(405, { ok: false, reason: "method" }, { Allow: "GET, POST" });
    if (!sameOrigin(req)) return json(403, { ok: false, reason: "bad-origin" });
    const { key, model } = villageConfig(env);
    if (!key) return json(503, { ok: false, reason: "no-key" });
    const limit = BODY_LIMIT[route];
    if (Number(req.headers.get("content-length") ?? 0) > limit) return json(413, { ok: false, reason: "too-large" });
    const text = await req.text();
    if (Buffer.byteLength(text, "utf8") > limit) return json(413, { ok: false, reason: "too-large" });
    const r = RATE[route];
    const minute = 60_000;
    const perIp = limiter.allow(`${route}:ip:${clientIp(req)}`, [
      { limit: r.perMinute, windowMs: minute },
      { limit: r.perHour, windowMs: 60 * minute },
    ]);
    if (!perIp || !limiter.allow(`${route}:all`, [{ limit: r.instancePerMinute, windowMs: minute }])) return json(429, { ok: false, reason: "rate-limit" }, { "Retry-After": "60" });
    let body: unknown = null;
    try {
      body = JSON.parse(text);
    } catch {
      /* 아래 모양 검사에서 거절 */
    }
    const started = Date.now();
    const out = await run(route, body, key, model);
    // 본문·답은 적지 않는다. 비용을 보려고 토큰 수만.
    const u = out.body.usage;
    log(`[village/${route}] ${out.status}${out.body.reason ? ` ${out.body.reason}` : ""} ${Date.now() - started}ms${u ? ` in=${u.input} out=${u.output} ${out.body.model ?? ""}` : ""}`);
    return json(out.status, out.body);
  };
}
