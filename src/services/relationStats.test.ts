import { describe, it, expect } from "vitest";
import { decorateRelations, mentionStats, nameVariants, relationKind, sizeFactor } from "./relationStats";
import type { RelationRow } from "./memory";

const E = (date: string, body: string, primary: "기쁨" | "슬픔" | "차분" = "차분") => ({ date, body, primary });

const row = (name: string, extra: Partial<RelationRow> = {}): RelationRow => ({
  id: name,
  name,
  relation: "",
  sentiment: "",
  mention_count: null,
  last_emotion: null,
  last_mentioned: null,
  ...extra,
});

describe("mentionStats", () => {
  it("이름이 나온 일기 수와, 가장 최근 일기의 감정을 돌려준다", () => {
    const s = mentionStats(
      [E("2026-09-01", "수진이랑 통화", "슬픔"), E("2026-09-10", "수진과 산책", "기쁨"), E("2026-09-12", "혼자 있었다", "차분")],
      "수진",
    );
    expect(s).toEqual({ count: 2, lastEmotion: "기쁨", lastDate: "2026-09-10" });
  });
  it("호칭을 떼고도 찾는다 (팀장님 → 팀장)", () => {
    expect(nameVariants("팀장님")).toEqual(["팀장님", "팀장"]);
    expect(mentionStats([E("2026-09-01", "팀장이 발표를 칭찬함")], "팀장님").count).toBe(1);
  });
  it("한 글자로 줄어드는 호칭 제거는 하지 않는다", () => {
    expect(nameVariants("은이")).toEqual(["은이"]);
  });
});

describe("decorateRelations", () => {
  const now = Date.parse("2026-09-26T00:00:00Z");
  it("30일 넘게 언급이 없으면 잠든다", () => {
    const r = decorateRelations([row("민재")], [E("2026-07-01", "민재와 회의")], now)[0];
    expect(r.sleeping).toBe(true);
    const fresh = decorateRelations([row("수진")], [E("2026-09-20", "수진과 저녁")], now)[0];
    expect(fresh.sleeping).toBe(false);
  });
  it("일기가 아직 없으면 DB 캐시 값을 쓴다", () => {
    const r = decorateRelations(
      [row("엄마", { mention_count: 4, last_emotion: "사랑", last_mentioned: "2026-09-24T00:00:00Z" })],
      [],
      now,
    )[0];
    expect(r.count).toBe(4);
    expect(r.lastEmotion).toBe("사랑");
    expect(r.sleeping).toBe(false);
  });
  it("언급 많은 순(일기 편수 기준, 동률이면 최근 순)으로 정렬한다", () => {
    const names = decorateRelations(
      [row("A"), row("B"), row("C")],
      [E("2026-09-01", "B B B"), E("2026-09-02", "B와 C"), E("2026-09-03", "C"), E("2026-09-04", "B")],
      now,
    ).map((r) => r.name);
    expect(names).toEqual(["B", "C", "A"]); // B=3편(한 일기에 여러 번은 1회), C=2편, A=0
    const tie = decorateRelations([row("B"), row("C")], [E("2026-09-01", "B"), E("2026-09-05", "C")], now).map((r) => r.name);
    expect(tie).toEqual(["C", "B"]);
  });
  it("갈등 관계는 conflict, 관계 유형은 relation+name 으로 판정", () => {
    const [a, b] = decorateRelations([row("민재", { relation: "동료", sentiment: "갈등" }), row("엄마", { relation: "가족" })], [], now);
    expect(a.conflict).toBe(true);
    expect(a.kind).toBe("work");
    expect(b.kind).toBe("family");
  });
});

describe("sizeFactor / relationKind", () => {
  it("0.8~1.3 범위", () => {
    expect(sizeFactor(1)).toBeCloseTo(0.8);
    expect(sizeFactor(10)).toBeCloseTo(1.3);
    expect(sizeFactor(100)).toBeCloseTo(1.3);
    expect(sizeFactor(0)).toBe(1);
  });
  it("키워드 매핑", () => {
    expect(relationKind("친구 수진")).toBe("friend");
    expect(relationKind("상사 팀장님")).toBe("work");
    expect(relationKind("연인")).toBe("lover");
    expect(relationKind("")).toBe("other");
  });
});
