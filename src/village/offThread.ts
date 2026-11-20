// 화면 쪽: 대화 분석을 Web Worker 에 맡겨 화면이 멈추지 않게 한다.
// 워커를 못 쓰는 환경(모듈 워커를 모르는 옛 브라우저·테스트)이거나 워커가 죽으면 지금까지처럼 화면에서 직접 계산한다.
import { chatToVillage, type ChatInput, type ChatReply, type ChatResult } from "./pipeline";

function spawn(): Worker | null {
  if (typeof Worker === "undefined") return null;
  try {
    return new Worker(new URL("./village.worker.ts", import.meta.url), { type: "module", name: "village-analyze" });
  } catch {
    return null;
  }
}

export function chatToVillageOffThread(input: ChatInput): Promise<ChatResult> {
  const w = spawn();
  if (!w) return chatToVillage(input);
  return new Promise<ChatResult>((resolve, reject) => {
    let settled = false;
    const close = () => {
      settled = true;
      w.terminate();
    };
    const local = () => {
      if (settled) return;
      close();
      chatToVillage(input).then(resolve, reject);
    };
    w.onmessage = (e: MessageEvent<ChatReply>) => {
      if (settled) return;
      close();
      const r = e.data;
      if (r.ok === false) reject(new Error(r.error));
      else resolve({ built: r.built, count: r.count });
    };
    w.onerror = (ev) => {
      ev.preventDefault();
      local();
    };
    w.onmessageerror = local;
    try {
      w.postMessage(input);
    } catch {
      local();
    }
  });
}
