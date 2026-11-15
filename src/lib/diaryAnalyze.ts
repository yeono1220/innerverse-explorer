// 일기 본문 → 감정 비중 · 키워드 추출.
// 작성(DiaryWrite)과 수정(DiaryEdit)이 같은 파이프라인을 쓰도록 한 곳에 모았다.
import { analyzeDiary, type DiaryInsight } from "@/lib/api";
import type { EmotionLabel } from "@/store/diaryStore";

export interface Analysis {
  emotions: Array<{ label: EmotionLabel; pct: number }>;
  keywords: string[];
  primary: EmotionLabel;
  /** 백엔드(Claude) 분석일 때만. 규칙 기반 폴백엔 없다. */
  insight?: DiaryInsight;
}

// 일기는 대부분 과거형이라 어간 변화(슬프→슬펐, 기쁘→기뻤, 아프→아팠 …)까지 넣는다.
// '화'는 대화·전화가·영화가 같은 단어에 걸리므로 '화가 나/났', '화를 냈' 같은 형태로만 잡는다.
// lookbehind 는 쓰지 않는다(Safari 16.4 미만에서 앱 전체가 로드되지 않음).
const RULES: Array<[EmotionLabel, RegExp]> = [
  ["기쁨", /기쁘|기뻤|기뻐|행복|뿌듯|좋|감사|신나|신났|설레|설렜|즐거|즐겁|웃었|재밌|재미있/],
  ["사랑", /사랑|보고\s?싶|애틋|따뜻|애정|고마|그리워|그립/],
  ["차분", /평온|편안|안정|차분|괜찮|담담|쉬었|쉬는|쉬고|휴식|여유(?!가?\s?없)|느긋|잔잔/],
  ["슬픔", /슬프|슬펐|슬퍼|우울|눈물|울었|외로|외롭|지쳤|지친|허전|아프|아팠|서운|속상/],
  ["분노", /(?:^|[^가-힣])화(?:가\s?(?:나|났)|를\s?(?:냈|내)|내)|화났|화나[서고는다요]|짜증|답답|억울|열받|분노|빡치|미웠|원망/],
  ["긴장", /불안|걱정|초조|긴장|무섭|무서웠|두렵|두려|떨려|떨렸|떨리|조마조마|압박|회의/],
  ["공허", /공허|텅 빈|텅빈|무기력|허무|아무것|의미 없|멍했|멍하/],
];

/** 본문이 비었을 때 쓰는 표시용 문구 */
export const VOICE_ONLY_BODY = "음성으로 남긴 마음";

/** 목록/카드에 쓰는 미리보기 (본문 앞부분) */
export function makePreview(text: string): string {
  return (text.trim() || VOICE_ONLY_BODY).slice(0, 60);
}

/**
 * 감정 단어처럼 보이지만 감정이 아닌 흔한 표현을 채점 전에 지운다.
 *  · '가 보고 싶다 / 먹어 보고 싶다' = 해 보고 싶다 (그리움 아님). '엄마가 보고 싶다'는 남긴다(앞 낱말이 붙어 있음).
 *  · '한숨(만) 쉬었다' = 쉼이 아님.
 */
function stripFalseCues(text: string): string {
  return text.replace(/(?:[어아해워]|(?:^|\s)[가-힣])\s보고\s?싶/g, " ").replace(/숨\S{0,2}\s?쉬/g, " ");
}

/** 백엔드 없이 도는 규칙 기반 분석 (폴백 겸 오프라인 경로) */
export function analyzeLocal(text: string): Analysis {
  const scores: Record<EmotionLabel, number> = { 기쁨: 4, 차분: 4, 사랑: 2, 슬픔: 2, 분노: 1, 긴장: 2, 공허: 1 };
  const cleaned = stripFalseCues(text);
  RULES.forEach(([label, re]) => {
    const m = cleaned.match(new RegExp(re, "g"));
    if (m) scores[label] += m.length * 8;
  });
  const total = Object.values(scores).reduce((s, v) => s + v, 0);
  const emotions = (Object.entries(scores) as Array<[EmotionLabel, number]>)
    .map(([label, v]) => ({ label, pct: Math.round((v / total) * 100) }))
    .filter((x) => x.pct >= 5)
    .sort((a, b) => b.pct - a.pct);
  const keywords = Array.from(text.matchAll(/[가-힣]{2,6}/g))
    .map((m) => m[0])
    .filter((w, i, a) => a.indexOf(w) === i)
    .slice(0, 4);
  return { emotions, keywords, primary: emotions[0]?.label ?? "차분" };
}

/**
 * 본문 분석. 백엔드(Gemini) 우선, 실패하거나 결과가 비면 규칙 기반으로 폴백.
 * 작성·수정 어느 쪽에서 불러도 같은 결과 형태를 돌려준다.
 */
export async function analyzeText(text: string): Promise<Analysis> {
  const input = text.trim() || "(음성 기록만)";
  try {
    const a = await analyzeDiary(input);
    if (a.emotions.length) return a as Analysis;
  } catch {
    /* 백엔드 실패 → 규칙 기반 */
  }
  return analyzeLocal(input);
}
