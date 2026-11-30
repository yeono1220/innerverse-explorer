import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import type { IncomingMessage, ServerResponse } from "http";
import { runVillageRoute, villageConfig, villageStatus, type VillageEnv, type VillageRoute } from "./server/villageApi";
import { villageSite } from "./server/villageSite";

/**
 * 개발 서버용: 관계 마을의 Claude API 통로 두 개 (배포판에서는 같은 주소를 Vercel 서버 함수 api/village-*.ts 가 받는다 — vercel.json rewrites).
 * - /__village/story   — 'AI 마을 이야기' (숫자 통계만)
 * - /__village/persona — '말투 복제' (동의 후, 주민마다 가드레일 통과한 짧은 말 ≤20개·말투 카드, 이름은 '주민N')
 * 공통:
 * - API 키는 .env.local 의 ANTHROPIC_API_KEY 에서 서버만 읽는다(VITE_ 접두사가 아니라 브라우저 번들에 안 들어감).
 * - 이 컴퓨터(localhost)에서 온 요청만 받는다 — 같은 와이파이의 다른 기기가 키를 쓰지 못하게.
 * - 요청 처리(모양 검사·Claude 호출·응답 모양)는 server/villageApi.ts 의 runVillageRoute — 서버 함수와 같은 코드.
 * - 프로덕션 빌드에는 없다(apply: "serve").
 */
function villageStoryDev(): Plugin {
  const route = (server: ViteDevServer, url: string, name: VillageRoute, maxBody: number) => {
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
      const cfg: VillageEnv = { ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY, VILLAGE_STORY_MODEL: env.VILLAGE_STORY_MODEL || process.env.VILLAGE_STORY_MODEL };
      const { key, model } = villageConfig(cfg);
      if (req.method === "GET") {
        void villageStatus(cfg).then((s) => send(200, s));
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
        void runVillageRoute(name, body, key, model).then((r) => send(r.status, r.body));
      });
    });
  };
  return {
    name: "village-story-dev",
    apply: "serve",
    configureServer(server) {
      route(server, "/__village/story", "story", 24000);
      route(server, "/__village/persona", "persona", 240000);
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
