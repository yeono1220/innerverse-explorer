// 관계 마을 화면 공통 색·버튼·패널 모양 + 이야기 카드 순서.
import type { VillageModel } from "./analyze";

/** 글꼴: 마을 사이트(village.html)는 웹 글꼴을 받지 않는다 → 기기에 Pretendard 가 깔려 있지 않으면 시스템 글꼴(외부 요청 0).
 *  일기 앱 안에서 열리면 그쪽 CSS 의 정적 Pretendard(화면 글자와 무관하게 같은 파일). */
export const FONT = `"Pretendard Variable","Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",system-ui,sans-serif`;

export const C = {
  bg: "#0d0b1c",
  panel: "rgba(22,18,44,0.9)",
  line: "#3a3360",
  text: "#f4f1ff",
  sub: "#b8b0e8",
  purple: "#8b7ff0",
  gold: "#ffd98a",
  soft: "#251f45",
};

export const btn = (on = false): React.CSSProperties => ({
  border: `1px solid ${on ? C.purple : C.line}`,
  background: on ? C.purple : "rgba(33,28,61,0.92)",
  color: "#fff",
  borderRadius: 12,
  padding: "9px 13px",
  fontSize: 13.5,
  fontWeight: 700,
  cursor: "pointer",
  textDecoration: "none",
  whiteSpace: "nowrap",
  fontFamily: "inherit",
});

export const panel: React.CSSProperties = {
  background: C.panel,
  border: `1px solid ${C.line}`,
  borderRadius: 18,
  backdropFilter: "blur(8px)",
  WebkitBackdropFilter: "blur(8px)",
};

export type StoryCard = { kind: "intro" } | { kind: "rel"; i: number } | { kind: "loner"; i: number } | { kind: "dex" } | { kind: "end" };

/** loner: 혼잣말 장인 (이 기기에서 만든 마을에만 있다) */
export function storyCards(m: VillageModel, loner: number | null = null): StoryCard[] {
  return [
    { kind: "intro" },
    ...m.relations.slice(0, 6).map((_, i) => ({ kind: "rel" as const, i })),
    ...(loner !== null ? [{ kind: "loner" as const, i: loner }] : []),
    { kind: "dex" },
    { kind: "end" },
  ];
}
