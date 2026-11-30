// 'AI 마을 이야기' — 개발 서버(vite dev) 안에서만 도는 Claude API 호출.
// API 키는 브라우저로 가지 않는다: .env.local 의 ANTHROPIC_API_KEY 를 이 서버만 읽는다.
// 보내는 것은 validateStoryRequest 를 통과한 숫자 통계뿐(이름은 '주민N', 대화 원문 없음).
// 공식 SDK(@anthropic-ai/sdk)는 요청이 왔을 때만 불러온다 → 설치 전에도 앱·빌드는 그대로 돈다.
import { STORY_SYSTEM, parseStory, type VillageStory } from "../src/village/storyShared.js";

export type StoryResult =
  | { ok: true; story: VillageStory; model: string; usage: { input: number; output: number } }
  | { ok: false; reason: "no-sdk" | "no-key" | "bad-key" | "rate-limit" | "refusal" | "bad-output" | "api-error"; detail?: string };

/** 이 파일이 쓰는 SDK 부분만 적은 모양 (설치 전 빌드를 깨지 않으려고 정적 import 를 하지 않는다) */
interface SdkText {
  type: string;
  text?: string;
}
interface SdkResponse {
  model: string;
  stop_reason: string | null;
  content: SdkText[];
  usage: { input_tokens: number; output_tokens: number };
}
interface SdkClient {
  beta: { messages: { create(params: Record<string, unknown>): Promise<SdkResponse> } };
}
interface SdkModule {
  default: (new (opts: { apiKey: string }) => SdkClient) & {
    AuthenticationError: new (...a: never[]) => Error;
    RateLimitError: new (...a: never[]) => Error;
    APIError: new (...a: never[]) => Error;
  };
}

const SDK_NAME = "@anthropic-ai/sdk";

async function loadSdk(): Promise<SdkModule | null> {
  try {
    return (await import(/* @vite-ignore */ SDK_NAME)) as SdkModule;
  } catch {
    return null;
  }
}

export async function sdkInstalled(): Promise<boolean> {
  return (await loadSdk()) !== null;
}

export async function generateStory(opts: { apiKey: string; model: string; user: string; counts: { relations: number; residents: number } }): Promise<StoryResult> {
  const mod = await loadSdk();
  if (!mod) return { ok: false, reason: "no-sdk" };
  const Anthropic = mod.default;
  const client = new Anthropic({ apiKey: opts.apiKey });
  try {
    const resp = await client.beta.messages.create({
      model: opts.model,
      max_tokens: 16000,
      // 안전 분류기가 거절하면 서버 쪽에서 추천 모델로 다시 돌린다
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      // 짧은 이야기라 깊게 생각할 필요가 없다
      output_config: { effort: "low" },
      system: STORY_SYSTEM,
      messages: [{ role: "user", content: opts.user }],
    });
    if (resp.stop_reason === "refusal") return { ok: false, reason: "refusal" };
    const text = resp.content.map((b) => (b.type === "text" && typeof b.text === "string" ? b.text : "")).join("");
    const story = parseStory(text, opts.counts);
    if (!story) return { ok: false, reason: "bad-output" };
    return { ok: true, story, model: resp.model, usage: { input: resp.usage.input_tokens, output: resp.usage.output_tokens } };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, reason: "bad-key" };
    if (e instanceof Anthropic.RateLimitError) return { ok: false, reason: "rate-limit" };
    if (e instanceof Anthropic.APIError) return { ok: false, reason: "api-error", detail: e.message.slice(0, 200) };
    return { ok: false, reason: "api-error", detail: e instanceof Error ? e.message.slice(0, 200) : undefined };
  }
}
