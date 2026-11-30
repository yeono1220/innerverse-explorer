// 관계 마을 Claude 통로 상태와 오류 문구 — 'AI 마을 이야기'·'말투 복제'가 같이 쓴다.
// 통로는 개발 서버(vite.config.ts)와 배포판(Vercel 서버 함수 api/village-*.ts, vercel.json rewrites)에 같은 주소로 있다.
import { useEffect, useState } from "react";

export interface Status {
  configured: boolean;
  key: boolean;
  sdk: boolean;
  model: string;
}

export const REASON: Record<string, string> = {
  "no-sdk": "공식 SDK가 아직 설치되지 않았어요 (npm install -D @anthropic-ai/sdk).",
  "no-key": "API 키가 설정되지 않았어요 (.env.local 또는 Vercel 환경 변수 ANTHROPIC_API_KEY).",
  "bad-key": "API 키가 맞지 않아요. ANTHROPIC_API_KEY 값을 확인해 주세요.",
  "rate-limit": "요청이 몰렸어요. 잠시 뒤 다시 눌러 주세요.",
  refusal: "모델이 이번 요청을 거절했어요.",
  "bad-output": "답을 읽지 못했어요. 한 번 더 눌러 주세요.",
  "bad-request": "보낼 내용 모양이 맞지 않아요.",
  "local-only": "이 컴퓨터에서만 쓸 수 있어요.",
  "bad-origin": "이 사이트 안에서만 쓸 수 있어요.",
  "too-large": "보낼 내용이 너무 커요.",
  method: "허용되지 않는 요청이에요.",
  "too-long": "답이 너무 길어 잘렸어요. 한 번 더 눌러 주세요.",
};

/** Claude 통로 상태 (통로가 없거나 JSON 이 아니면 null, 키가 없으면 configured:false → 버튼·체크 칸을 숨긴다) */
export function useStoryStatus(): Status | null {
  const [s, setS] = useState<Status | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/__village/story", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: unknown) => {
        if (alive && j && typeof j === "object" && typeof (j as Status).configured === "boolean") setS(j as Status);
      })
      .catch(() => undefined); // 통로가 없다(정적 서버 등) → 버튼을 숨긴다
    return () => {
      alive = false;
    };
  }, []);
  return s;
}
