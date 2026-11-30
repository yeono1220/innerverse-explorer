// '말투 복제' — 개발 서버(vite dev) 안에서만 도는 Claude API 호출.
// API 키는 브라우저로 가지 않는다: .env.local 의 ANTHROPIC_API_KEY 를 이 서버만 읽는다.
// 보내는 것은 validatePersonaRequest 를 통과한 모양뿐(주민마다 가드레일 통과한 짧은 말 ≤20개·말투 카드, 이름은 '주민N').
// SDK 불러오기·호출 모양은 villageStory.ts 와 같다 (한 번 실제로 돌려 본 모양).
import { PERSONA_SYSTEM, parsePersona, type PersonaReply } from "../src/village/personaShared.js";
import { sdkInstalled } from "./villageStory.js";

export type PersonaResult =
  | { ok: true; reply: PersonaReply; model: string; usage: { input: number; output: number } }
  | { ok: false; reason: "no-sdk" | "no-key" | "bad-key" | "rate-limit" | "refusal" | "bad-output" | "api-error"; detail?: string };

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

export async function generatePersona(opts: { apiKey: string; model: string; user: string; ids: string[]; relCount: number }): Promise<PersonaResult> {
  if (!(await sdkInstalled())) return { ok: false, reason: "no-sdk" };
  const mod = (await import(/* @vite-ignore */ SDK_NAME)) as SdkModule;
  const Anthropic = mod.default;
  const client = new Anthropic({ apiKey: opts.apiKey });
  try {
    const resp = await client.beta.messages.create({
      model: opts.model,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      // 말투를 흉내 내려면 조금은 생각해야 한다 (Sonnet 5.5 기본은 high — 한 단계 낮춰 값을 아낀다)
      output_config: { effort: "medium" },
      system: PERSONA_SYSTEM,
      messages: [{ role: "user", content: opts.user }],
    });
    if (resp.stop_reason === "refusal") return { ok: false, reason: "refusal" };
    const usage = { input: resp.usage.input_tokens, output: resp.usage.output_tokens };
    if (resp.stop_reason === "max_tokens") return { ok: false, reason: "bad-output", detail: "답이 너무 길어 잘렸어요" };
    const text = resp.content.map((b) => (b.type === "text" && typeof b.text === "string" ? b.text : "")).join("");
    const reply = parsePersona(text, opts.ids, opts.relCount);
    if (!reply) return { ok: false, reason: "bad-output" };
    return { ok: true, reply, model: resp.model, usage };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, reason: "bad-key" };
    if (e instanceof Anthropic.RateLimitError) return { ok: false, reason: "rate-limit" };
    if (e instanceof Anthropic.APIError) return { ok: false, reason: "api-error", detail: e.message.slice(0, 200) };
    return { ok: false, reason: "api-error", detail: e instanceof Error ? e.message.slice(0, 200) : undefined };
  }
}
