// 감정 7종의 이름과 색 — 다른 모듈에 기대지 않는 작은 파일.
// 관계 마을 사이트(village.html)의 3D 부품(specimen/parts.ts)이 색만 가져가려다 일기 저장소(+Supabase)를 끌고 오지 않게 분리했다.
// store/diaryStore.ts 가 그대로 다시 내보내므로 기존 import 는 바꾸지 않아도 된다.
export type EmotionLabel = "기쁨" | "차분" | "사랑" | "슬픔" | "분노" | "긴장" | "공허";

export const EMOTION_COLORS: Record<EmotionLabel, string> = {
  기쁨: "#e8c45f",
  차분: "#5fc88a",
  사랑: "#e87fb8",
  슬픔: "#6f9ae8",
  분노: "#e8744e",
  긴장: "#d99a4e",
  공허: "#8a82a0",
};
