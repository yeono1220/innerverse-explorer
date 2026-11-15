import { describe, it, expect } from "vitest";
import { analyzeLocal } from "./diaryAnalyze";

describe("규칙 기반 감정 분석 (백엔드 없을 때)", () => {
  it("일기에 흔한 과거형도 읽는다", () => {
    expect(analyzeLocal("오늘 정말 슬펐다. 혼자 울었다.").primary).toBe("슬픔");
    expect(analyzeLocal("너무 기뻤고 설렜다.").primary).toBe("기쁨");
    expect(analyzeLocal("발표 전에 손이 떨렸고 무서웠다.").primary).toBe("긴장");
  });

  it("'화'가 들어간 다른 단어를 분노로 잡지 않는다", () => {
    expect(analyzeLocal("친구랑 대화를 오래 했다. 영화도 봤다.").primary).not.toBe("분노");
    expect(analyzeLocal("너무 화가 났다").primary).toBe("분노");
  });
});

describe("검토에서 나온 오분류 회귀 방지", () => {
  it("전화가·영화가는 분노가 아니고, 화를 냈다는 분노다", () => {
    expect(analyzeLocal("엄마한테 전화가 왔다. 영화가 재밌었다.").primary).not.toBe("분노");
    expect(analyzeLocal("보고 싶던 영화가 나왔다").primary).not.toBe("분노");
    expect(analyzeLocal("엄마한테 화를 냈다").primary).toBe("분노");
  });

  it("'해 보고 싶다'는 그리움이 아니고, '엄마가 보고 싶다'는 그리움이다", () => {
    expect(analyzeLocal("제주도에 가 보고 싶다. 파스타를 먹어 보고 싶다.").primary).not.toBe("사랑");
    expect(analyzeLocal("엄마가 너무 보고 싶다").primary).toBe("사랑");
  });

  it("'여유가 없다', '한숨 쉬었다'는 차분이 아니다", () => {
    expect(analyzeLocal("요즘 마음의 여유가 없다. 한숨만 쉬었다.").primary).not.toBe("차분");
  });
});
