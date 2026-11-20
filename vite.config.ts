import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import type { IncomingMessage, ServerResponse } from "http";
import { generatePersona } from "./server/villagePersona";
import { generateStory, sdkInstalled } from "./server/villageStory";
import { villageSite } from "./server/villageSite";
import { validatePersonaRequest } from "./src/village/personaShared";
import { STORY_MODEL_DEFAULT, validateStoryRequest } from "./src/village/storyShared";

/**
 * 개발 전용: 관계 마을의 Claude API 통로 두 개.
 * - /__village/story   — 'AI 마을 이야기' (숫자 통계만)
 * - /__village/persona — '말투 복제' (동의 후, 주민마다 가드레일 통과한 짧은 말 ≤20개·말투 카드, 이름은 '주민N')
 * 공통:
 * - API 키는 .env.local 의 ANTHROPIC_API_KEY 에서 서버만 읽는다(VITE_ 접두사가 아니라 브라우저 번들에 안 들어감).
 * - 이 컴퓨터(localhost)에서 온 요청만 받는다 — 같은 와이파이의 다른 기기가 키를 쓰지 못하게.
 * - 정해진 모양(validate…Request)만 통과시킨다.
 * - 프로덕션 빌드에는 없다(apply: "serve").
 */
function villageStoryDev(): Plugin {
  const route = (server: ViteDevServer, url: string, maxBody: number, handle: (body: unknown, key: string, model: string, send: (code: number, body: unknown) => void) => void) => {
    server.middlewares.use(url, (req: IncomingMessage, res: ServerResponse) => {
      const send = (code: number, body: unknown) => {
        res.statusCode = code;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.end(JSON.stringify(body));
      };
      const ip = req.socket.remoteAddress ?? "";
      if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(ip)) return send(403, { ok: false, reason: "local-only" });
      // 매번 다시 읽어서 .env.local 을 고친 뒤 서버를 다시 켜지 않아도 되게
      const env = loadEnv(server.config.mode, process.cwd(), "");
      const key = env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY || "";
      const model = env.VILLAGE_STORY_MODEL || STORY_MODEL_DEFAULT;
      if (req.method === "GET") {
        void sdkInstalled().then((sdk) => send(200, { configured: !!key && sdk, key: !!key, sdk, model }));
        return;
      }
      if (req.method !== "POST") return send(405, { ok: false });
      if (!key) return send(503, { ok: false, reason: "no-key" });
      const chunks: Buffer[] = [];
      let size = 0;
      req.on("data", (c: Buffer) => {
        size += c.length;
        if (size > maxBody) req.destroy();
        else chunks.push(c);
      });
      req.on("end", () => {
        let body: unknown = null;
        try {
          body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {
          /* 아래 검사에서 거절 */
        }
        handle(body, key, model, send);
      });
    });
  };
  return {
    name: "village-story-dev",
    apply: "serve",
    configureServer(server) {
      route(server, "/__village/story", 24000, (body, key, model, send) => {
        const user = validateStoryRequest(body);
        if (!user) return send(400, { ok: false, reason: "bad-request" });
        const parsed = JSON.parse(user) as { relations: unknown[]; residents: unknown[] };
        void generateStory({ apiKey: key, model, user, counts: { relations: parsed.relations.length, residents: parsed.residents.length } }).then((r) => send(r.ok ? 200 : 502, r));
      });
      route(server, "/__village/persona", 240000, (body, key, model, send) => {
        const user = validatePersonaRequest(body);
        if (!user) return send(400, { ok: false, reason: "bad-request" });
        const parsed = JSON.parse(user) as { relations: { i: number }[]; residents: { id: string }[] };
        const relCount = parsed.relations.reduce((mx, r) => Math.max(mx, r.i + 1), 0); // i = 마을 관계 목록에서의 번호
        void generatePersona({ apiKey: key, model, user, ids: parsed.residents.map((r) => r.id), relCount }).then((r) => send(r.ok ? 200 : 502, r));
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(() => ({
  server: {
    host: "::",
    port: Number(process.env.PORT) || 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), villageStoryDev(), villageSite()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      // 일기 앱(index.html) + 관계 마을 사이트(village.html) — 마을은 일기 앱 번들 없이 따로 받는다
      input: { main: path.resolve(__dirname, "index.html"), village: path.resolve(__dirname, "village.html") },
    },
  },
}));
