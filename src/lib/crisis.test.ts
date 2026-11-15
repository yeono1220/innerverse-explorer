import { describe, it, expect } from "vitest";
import { CRISIS_LINE, CRISIS_RE } from "./crisis";

describe("위기 표현 감지", () => {
  it("직접적인 표현을 잡는다", () => {
    for (const t of ["죽고 싶다", "자해했다", "살고 싶지 않다", "죽어버리고 싶다", "다 끝내고 싶어", "목숨을 끊고 싶다"]) {
      expect(CRISIS_RE.test(t), t).toBe(true);
    }
  });
  it("일상 표현은 잡지 않는다", () => {
    for (const t of ["배고파 죽겠다는 농담", "오늘 정말 즐거웠다", "살기 좋은 동네"]) {
      expect(CRISIS_RE.test(t), t).toBe(false);
    }
  });
  it("상담전화는 109", () => {
    expect(CRISIS_LINE).toBe("109");
    expect(CRISIS_RE.source).not.toMatch(/\(\?<[=!]/);
  });
});
