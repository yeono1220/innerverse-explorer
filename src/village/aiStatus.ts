// 관계 마을 Claude 통로(개발 서버 전용) 상태와 오류 문구 — 'AI 마을 이야기'·'말투 복제'가 같이 쓴다.
import { useEffect, useState } from "react";

export interface Status {
  configured: boolean;
  key: boolean;
  sdk: boolean;
  model: string;
}

export const REASON: Record<string, string> = {
  "no-sdk": "공식 SDK가 아직 설치되지 않았어요 (npm install -D @anthropic-ai/sdk).",
  "no-key": ".env.local 에 ANTHROPIC_API_KEY 가 없어요.",
  "bad-key": "API 키가 맞지 않아요. .env.local 의 키를 확인해 주세요.",
  "rate-limit": "요청이 몰렸어요. 잠시 뒤 다시 눌러 주세요.",
  refusal: "모델이 이번 요청을 거절했어요.",
  "bad-output": "답을 읽지 못했어요. 한 번 더 눌러 주세요.",
  "bad-request": "보낼 내용 모양이 맞지 않아요.",
  "local-only": "이 컴퓨터에서만 쓸 수 있어요.",
  "too-long": "답이 너무 길어 잘렸어요. 한 번 더 눌러 주세요.",
};

/** 개발 서버에 Claude 통로가 있나 (프로덕션에서는 null → 버튼을 숨긴다) */
export function useStoryStatus(): Status | null {
  const [s, setS] = useState<Status | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/__village/story", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: unknown) => {
        if (alive && j && typeof j === "object" && typeof (j as Status).configured === "boolean") setS(j as Status);
      })
      .catch(() => undefined); // 프로덕션: 통로가 없다 → 버튼을 숨긴다
    return () => {
      alive = false;
    };
  }, []);
  return s;
}
