// 실험실·진열장용 예시 일기와 무작위 일기 생성기.
// 예시는 감정 7종과 소품 대부분이 한 번씩 나오도록 골랐다(실제 사용자 데이터 아님).
import type { DiaryLike } from "./types";

export interface SampleDiary extends DiaryLike {
  id: string;
  body: string;
  /** 진열장 이름표 */
  title: string;
}

export const SAMPLE_DIARIES: SampleDiary[] = [
  {
    id: "s-rain", title: "비 오는 한강",
    body: "비가 와서 우산을 쓰고 한강을 따라 걸었다. 빗소리 덕분에 마음이 차분해졌다.",
    emotions: [{ label: "차분", pct: 50 }, { label: "슬픔", pct: 25 }, { label: "기쁨", pct: 15 }, { label: "사랑", pct: 10 }],
    primary: "차분",
  },
  {
    id: "s-exam", title: "시험 전날 밤",
    body: "시험 전날 밤, 카페에서 커피를 세 잔이나 마셨다. 손이 떨리고 불안하다.",
    emotions: [{ label: "긴장", pct: 55 }, { label: "슬픔", pct: 20 }, { label: "공허", pct: 15 }, { label: "차분", pct: 10 }],
    primary: "긴장",
  },
  {
    id: "s-birthday", title: "생일 파티",
    body: "생일이라 친구들이 케이크랑 선물을 들고 왔다. 너무 행복했다!",
    emotions: [{ label: "기쁨", pct: 60 }, { label: "사랑", pct: 30 }, { label: "차분", pct: 10 }],
    primary: "기쁨",
  },
  {
    id: "s-mom", title: "엄마와 통화",
    body: "엄마랑 오랜만에 통화했다. 보고싶다는 말에 마음이 따뜻해졌다.",
    emotions: [{ label: "사랑", pct: 55 }, { label: "기쁨", pct: 20 }, { label: "슬픔", pct: 15 }, { label: "차분", pct: 10 }],
    primary: "사랑",
  },
  {
    id: "s-meeting", title: "무시당한 회의",
    body: "회의에서 내 아이디어를 무시당했다. 너무 화가 나서 퇴근길 버스에서 내내 씩씩거렸다.",
    emotions: [{ label: "분노", pct: 60 }, { label: "긴장", pct: 20 }, { label: "슬픔", pct: 20 }],
    primary: "분노",
  },
  {
    id: "s-sunday", title: "텅 빈 일요일",
    body: "아무것도 하기 싫은 일요일. 침대에서 넷플릭스만 봤다. 텅 빈 느낌.",
    emotions: [{ label: "공허", pct: 60 }, { label: "슬픔", pct: 20 }, { label: "차분", pct: 20 }],
    primary: "공허",
  },
  {
    id: "s-cat", title: "고양이와 햇살",
    body: "고양이 보리가 무릎에서 잠들었다. 창밖엔 햇살. 평온한 오후였다.",
    emotions: [{ label: "차분", pct: 50 }, { label: "사랑", pct: 30 }, { label: "기쁨", pct: 20 }],
    primary: "차분",
  },
  {
    id: "s-run", title: "첫 5km",
    body: "처음으로 한강에서 5km를 뛰었다. 다리는 아픈데 기분은 최고!",
    emotions: [{ label: "기쁨", pct: 55 }, { label: "차분", pct: 25 }, { label: "긴장", pct: 10 }, { label: "슬픔", pct: 10 }],
    primary: "기쁨",
  },
  {
    id: "s-snow", title: "첫눈",
    body: "첫눈이 왔다. 사진을 잔뜩 찍어서 친구에게 보냈다.",
    emotions: [{ label: "기쁨", pct: 45 }, { label: "사랑", pct: 30 }, { label: "차분", pct: 25 }],
    primary: "기쁨",
  },
  {
    id: "s-deadline", title: "마감 전 새벽",
    body: "마감이 내일인데 아직 반도 못 했다. 노트북 앞에서 새벽까지 버텼다.",
    emotions: [{ label: "긴장", pct: 65 }, { label: "공허", pct: 15 }, { label: "분노", pct: 10 }, { label: "슬픔", pct: 10 }],
    primary: "긴장",
  },
  {
    id: "s-song", title: "그 노래",
    body: "헤어진 지 한 달. 그 노래를 들으면 아직 눈물이 난다.",
    emotions: [{ label: "슬픔", pct: 65 }, { label: "사랑", pct: 20 }, { label: "공허", pct: 15 }],
    primary: "슬픔",
  },
  {
    id: "s-payday", title: "첫 월급",
    body: "월급날! 부모님께 용돈을 드렸다. 뿌듯하고 감사하다.",
    emotions: [{ label: "기쁨", pct: 50 }, { label: "사랑", pct: 40 }, { label: "차분", pct: 10 }],
    primary: "기쁨",
  },
  {
    id: "s-bike", title: "자전거와 꽃",
    body: "자전거를 타고 공원에 갔다가 꽃을 샀다. 바람이 좋았다.",
    emotions: [{ label: "차분", pct: 45 }, { label: "기쁨", pct: 40 }, { label: "사랑", pct: 15 }],
    primary: "차분",
  },
  {
    id: "s-trip", title: "여행 출발",
    body: "여행 가는 비행기 안. 설레면서도 조금 긴장된다.",
    emotions: [{ label: "기쁨", pct: 45 }, { label: "긴장", pct: 35 }, { label: "차분", pct: 20 }],
    primary: "기쁨",
  },
  {
    id: "s-dog", title: "산책길 재회",
    body: "강아지랑 산책하다가 오랜 친구를 만났다. 수다 떨다 보니 해가 졌다.",
    emotions: [{ label: "사랑", pct: 40 }, { label: "기쁨", pct: 35 }, { label: "차분", pct: 25 }],
    primary: "사랑",
  },
  {
    id: "s-voice", title: "목소리 일기",
    body: "",
    audioSec: 40,
    emotions: [{ label: "슬픔", pct: 40 }, { label: "차분", pct: 30 }, { label: "긴장", pct: 30 }],
    primary: "슬픔",
  },
];

const SCENES = [
  "비가 오는 아침,", "새벽 두 시,", "퇴근길 버스에서", "한강 벤치에서", "카페 창가에서", "도서관에서",
  "생일 저녁,", "첫눈 오는 날", "주말 오후,", "시험 전날 밤,", "공원 산책길에", "자취방에서",
];
const EVENTS = [
  "오랜 친구에게 전화가 왔다.", "고양이가 무릎에 올라왔다.", "발표를 망쳤다.", "케이크를 선물 받았다.",
  "5km를 뛰었다.", "사진을 잔뜩 찍었다.", "엄마에게 편지를 썼다.", "혼자 영화를 봤다.",
  "노트북이 갑자기 꺼졌다.", "가족이랑 밥을 먹었다.", "자전거를 탔다.", "좋아하는 노래를 들었다.",
  "게임을 밤새 했다.", "월급이 들어왔다.", "마감을 겨우 맞췄다.", "화분에 꽃이 피었다.",
];
const FEELINGS = [
  "너무 행복했다.", "마음이 평온했다.", "보고싶고 따뜻했다.", "괜히 눈물이 났다.",
  "화가 나서 답답했다.", "불안하고 초조했다.", "텅 빈 것처럼 무기력했다.", "뿌듯하고 설렜다.",
  "편안하고 담담했다.", "억울하고 짜증이 났다.",
];

/** 장면 + 사건 + 감정 문장을 섞어 그럴듯한 일기 한 줄을 만든다 (rand: 0~1 난수 함수) */
export function randomDiary(rand: () => number = Math.random): string {
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length) % arr.length];
  return `${pick(SCENES)} ${pick(EVENTS)} ${pick(FEELINGS)}`;
}
