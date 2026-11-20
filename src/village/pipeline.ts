// 대화 → 마을 한 벌을 한 번에 만드는 길. Web Worker(village.worker.ts)와 화면 쪽 대체 경로(offThread.ts)가 같이 쓴다.
// 이 파일은 네트워크·DOM 을 쓰지 않는다(워커 안에서 돈다).
// 원문은 chatToVillage 안에서만 살고, 결과에는 고른 실제 대사(quotes)만 남는다 — 화면에서 만들 때와 똑같다.
import { buildVillage, type BuiltVillage } from "./build";
import { parseKakao, readChatFiles } from "./parse";

export const FORMAT_ERR = "카톡 '대화 내보내기' 파일이 아닌 것 같아요. 휴대폰·윈도우는 .txt, 맥은 .csv 파일이에요.";
export const PEOPLE_ERR = "대화한 사람이 2명 이상이어야 마을을 지을 수 있어요.";

/** 고른 파일들(txt·csv·zip) 또는 붙여넣은 글 */
export type ChatInput = { files: File[] } | { text: string };

export interface ChatResult {
  built: BuiltVillage;
  /** 읽은 메시지 수 (분석 연출 문구에 쓴다) */
  count: number;
}

/** 워커 → 화면 답. 오류도 답으로 보낸다 */
export type ChatReply = ({ ok: true } & ChatResult) | { ok: false; error: string };

export async function chatToVillage(input: ChatInput): Promise<ChatResult> {
  const text = "text" in input ? input.text : await readChatFiles(input.files);
  const parsed = parseKakao(text);
  if (parsed.format === "unknown" || parsed.messages.length < 20) throw new Error(FORMAT_ERR);
  if (new Set(parsed.messages.map((m) => m.who)).size < 2) throw new Error(PEOPLE_ERR);
  return { built: buildVillage(parsed.messages, parsed.title), count: parsed.messages.length };
}

/** 요청 하나 → 답 하나. 예외를 밖으로 던지지 않는다(워커에서 던지면 화면 쪽이 이유를 모른다) */
export async function answerChat(input: ChatInput): Promise<ChatReply> {
  try {
    return { ok: true, ...(await chatToVillage(input)) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "" };
  }
}
