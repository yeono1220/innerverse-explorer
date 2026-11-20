// 관계 마을 분석 워커 — 파일 읽기·파싱·관계 분석·실제 대사 고르기를 화면(메인 스레드) 밖에서 한다.
// 21만 개짜리 방에서 화면이 2초쯤 멈추던 것을 없앤다. 네트워크를 쓰지 않는다.
// 요청 하나에 워커 하나: 답을 보내면 화면 쪽이 워커째 닫는다(terminate) → 원문이 이 워커 메모리에 남지 않는다.
import { answerChat, type ChatInput, type ChatReply } from "./pipeline";

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<ChatInput>) => void) | null;
  postMessage: (reply: ChatReply) => void;
};

scope.onmessage = (e) => {
  void answerChat(e.data).then((reply) => {
    try {
      scope.postMessage(reply);
    } catch (err) {
      // 답을 못 보냄(복제 실패 등) → 워커 오류로 올려서 화면 쪽이 직접 다시 계산하게 한다
      setTimeout(() => {
        throw err;
      });
    }
  });
};
