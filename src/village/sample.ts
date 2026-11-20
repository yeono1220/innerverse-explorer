// 예시 단톡방 (가상의 9명, 실제 인물·대화 아님) — '예시 마을 보기'·광고 시안·테스트에 쓴다.
// 윈도우 PC 내보내기 형식의 글을 그대로 만들어서 파서까지 같이 거친다.
// 사람마다 버릇(수다·웃음·새벽·빠른 답장·질문·사진·긴 글·조용함)과 친한 사이를 심어 두었다.
import { makeRng, type Rng } from "@/specimen/rng";

interface Cast {
  name: string;
  talk: number;
  start: number;
  laugh: number;
  ask: number;
  media: number;
  long: number;
  night: number;
  /** 답장 지연 배수 (작을수록 빠름) */
  speed: number;
  emoticon: number;
}

const CAST: Cast[] = [
  { name: "민지", talk: 3.2, start: 1.0, laugh: 0.1, ask: 0.1, media: 0.04, long: 0, night: 0.5, speed: 1.0, emoticon: 0.05 },
  { name: "준호", talk: 1.5, start: 0.6, laugh: 0.72, ask: 0.05, media: 0.03, long: 0, night: 0.5, speed: 0.9, emoticon: 0.08 },
  { name: "서연", talk: 1.1, start: 4.2, laugh: 0.08, ask: 0.18, media: 0.05, long: 0, night: 0.2, speed: 1.2, emoticon: 0.04 },
  { name: "도윤", talk: 1.0, start: 0.7, laugh: 0.1, ask: 0.08, media: 0.04, long: 0, night: 5.0, speed: 1.1, emoticon: 0.03 },
  { name: "지아", talk: 1.1, start: 0.5, laugh: 0.1, ask: 0.05, media: 0.03, long: 0, night: 0.4, speed: 0.12, emoticon: 0.06 },
  { name: "태오", talk: 0.95, start: 0.8, laugh: 0.06, ask: 0.6, media: 0.03, long: 0, night: 3.2, speed: 1.4, emoticon: 0.02 },
  { name: "수아", talk: 0.9, start: 1.0, laugh: 0.12, ask: 0.05, media: 0.5, long: 0, night: 0.4, speed: 1.3, emoticon: 0.25 },
  { name: "하루", talk: 0.55, start: 0.6, laugh: 0.05, ask: 0.05, media: 0.04, long: 0.85, night: 0.4, speed: 2.4, emoticon: 0.02 },
  { name: "은우", talk: 0.22, start: 0.15, laugh: 0.08, ask: 0.05, media: 0.02, long: 0, night: 0.4, speed: 2.0, emoticon: 0.05 },
];

/** 누가 누구 말에 잘 답하나 (기본 1) */
const AFFINITY: [string, string, number][] = [
  ["민지", "준호", 4.2],
  ["준호", "민지", 4.0],
  ["도윤", "태오", 3.6],
  ["태오", "도윤", 3.4],
  ["서연", "지아", 3.2],
  ["지아", "서연", 1.8],
  ["준호", "수아", 2.2],
  ["수아", "준호", 1.4],
  ["하루", "서연", 2.4],
  ["은우", "하루", 2.6],
  ["하루", "은우", 2.6],
  ["민지", "도윤", 1.7],
  ["도윤", "민지", 1.7],
];

/** 친해서 막말하는 사이 · 맞장구 쳐 주는 사이 (앞 사람 말에 뒤 사람이 받아칠 때) */
const BANTER_PAIRS = new Set(["민지>도윤", "도윤>민지"]);
const AGREE_PAIRS = new Set(["서연>지아"]);

const SAY = [
  "오늘 날씨 미쳤다", "점심 뭐 먹었어", "나 방금 일어남", "퇴근하고 싶다", "아 맞다", "근데 있잖아", "ㅇㅇ", "오 좋다", "헐 대박",
  "그거 나도 봤어", "배고파", "오늘 너무 피곤하다", "커피 수혈 중", "드디어 금요일", "비 온대 우산 챙겨", "지금 출발!", "거의 다 왔어",
  "조금 늦을 듯 ㅠ", "고마워", "굿굿", "인정", "완전 공감", "아 귀여워", "다음에 또 가자", "사진 잘 나왔다", "나 오늘 운동 갔다 옴",
  "새로 생긴 빵집 가 봤는데 맛있더라", "이번 주 진짜 길다", "내일 뭐 입지", "편의점 신상 먹어 봤는데 괜찮아", "오늘 하늘 예쁘다",
  "다들 화이팅", "집 가는 중", "버스 놓침", "고양이 영상 보다가 한 시간 지남", "나 이거 사고 싶어", "주말 기다리는 중",
];
const ASK = [
  "이번 주 토요일 다들 시간 돼?", "몇 시에 볼까?", "어디서 만날까?", "그 영화 봤어?", "점심 뭐 먹을래?", "누구 우산 있어?",
  "그거 어디서 샀어?", "다들 뭐 해?", "브런치 어디가 좋아?", "내일 비 온대?", "그 노래 제목 뭐였지?", "다음 모임 언제 할까?",
];
const ANSWER = [
  "나 돼!", "난 2시 이후 가능", "역 앞에서 보자", "응 봤어 완전 재밌어", "나 아무거나 좋아", "나 있어 빌려줄게", "링크 보내줄게",
  "난 집에서 뒹구는 중", "새로 생긴 데 가 보자", "응 오후부터 온대", "다음 주 금요일 어때", "찾아볼게 잠깐만",
];
const LAUGH = ["ㅋㅋㅋㅋㅋ", "ㅋㅋㅋ 미쳤다", "아 ㅋㅋㅋ 진짜 웃겨", "ㅋㅋㅋㅋ 이게 뭐야", "ㅎㅎ 귀엽다", "ㅋㅋ 인정", "아 배아파 ㅋㅋㅋ", "ㅋㅋㅋㅋ 천재냐"];
const BANTER = ["야 이 바보야 ㅋㅋ", "닥쳐 ㅋㅋㅋ", "아 진짜 미친놈 ㅋㅋ", "꺼져 ㅋㅋ 장난", "또라이냐고 ㅋㅋ", "맞을래? ㅋㅋㅋ"];
const AGREE = ["ㅇㅈ", "ㄹㅇ 인정", "맞아 맞아", "그니까!!", "완전 공감", "나도 그 생각 했어"];
const NIGHT = ["아직 안 자는 사람", "새벽 감성 온다", "잠이 안 와", "야식 먹고 싶다", "내일 출근 어떡하지", "별 엄청 많이 보인다", "나도 안 잠", "라면 끓일까 말까"];
const MEDIA = ["사진", "사진 3장", "동영상", "https://example.com/brunch-menu", "이거 봐 https://example.com/cat-video", "https://example.com/playlist", "사진 2장"];
/** 사람마다 자기만 하는 말 (입버릇) — 예시 마을에서도 '그 사람다운 말'이 보이게.
 *  웃음·물음표·이모지·막말·맞장구·이름을 넣지 않아서 관계·종 분석에는 영향이 없다 (말투만 바뀜) */
const OWN: Record<string, string[]> = {
  민지: ["TMI 하나 투척함 오늘 지하철에서 졸다가 종점 감", "아 몰라 일단 먹고 생각함", "속보) 나 방금 또 지갑 두고 나옴", "잠깐 이거 들어 봐 레전드임", "내 인생 시트콤 시즌 3 찍는 중", "오늘의 TMI 끝 내일 또 옴"],
  준호: ["아 웃다가 광대 승천함", "웃음 참기 챌린지 실패함", "나 지금 웃느라 숨 못 쉼", "개웃겨서 커피 뿜었다", "오늘도 웃음 장전 완료"],
  서연: ["긴급회의 소집합니다", "다들 주목 오늘의 안건 발표함", "공지) 브런치 클럽 정모 추진 중", "내가 또 맛집 찾아냄 믿고 따라와", "단톡방 너무 조용해서 내가 깨움"],
  도윤: ["새벽 세 시 라면은 국룰이다", "아침형 인간은 전설 속 동물임", "해 뜨는 거 보고 자는 게 내 루틴", "밤이 되니까 정신이 맑아짐", "오늘도 잠은 포기한다"],
  지아: ["1초 컷으로 읽음", "답장 속도 내가 1등", "폰이 손에 붙어 있음", "알림 뜨자마자 달려옴", "읽씹은 내 사전에 없다"],
  태오: ["궁금한 거 생기면 못 참음", "오늘의 의문 하나 추가", "검색 기록이 질문으로 가득함"],
  수아: ["이 각도 미쳤다 내가 찍었지만", "오늘의 사진 작가 출근함", "필터 없이 이 정도면 반칙", "갤러리 용량 또 꽉 참"],
  하루: ["할 말이 많은데 줄이는 중", "세 줄 요약 실패", "이거 쓰다가 세 번 지움"],
  은우: ["…듣고 있음", "조용히 응원 중", "나 여기 있음", "오늘은 한마디만 할게"],
};
/** 물음달팽이 태오의 엉뚱한 질문 */
const OWN_ASK: Record<string, string[]> = {
  태오: ["근데 그거 왜 그런 거임?", "치킨은 왜 밤에 더 맛있지?", "고양이는 왜 상자를 좋아함?", "펭귄 무릎 있는 거 알아?", "우주 끝에는 뭐가 있을까?"],
};
/** 도윤의 새벽 혼잣말 — 새벽 수다가 끝나고 다들 잠든 뒤 혼자 몇 마디 (아무도 답 안 함) */
const ALONE = ["아무도 없네", "다들 잤구나", "나만 깨어 있음", "편의점 다녀와야지", "창밖에 비 온다", "새벽 공기 좋다", "라면 끓였다", "오늘따라 조용하네", "노래 한 곡만 더 듣고 잔다", "해 뜨는 거 보고 잘까", "다들 자?", "아 배고파"];
const LONG = [
  "오늘 산책하다가 강가에서 노을을 봤는데 하늘이 진짜 분홍색이었어.",
  "요즘 일이 많아서 정신없었는데 너희랑 얘기하니까 좀 풀린다.",
  "다음 모임 때는 내가 쿠키 구워 갈게, 레시피 새로 배웠거든.",
  "지난번에 추천해 준 책 다 읽었는데 마지막 장면에서 울 뻔했어.",
  "주말에 혼자 전시 보고 왔는데 생각보다 사람이 적어서 오래 머물렀어.",
  "아침에 일찍 일어나서 동네 한 바퀴 걸었더니 하루가 길게 느껴져.",
];

function pickWeighted<T>(r: Rng, items: T[], w: (x: T) => number): T {
  const ws = items.map(w);
  let x = r.next() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) {
    x -= ws[i];
    if (x <= 0) return items[i];
  }
  return items[items.length - 1];
}

const two = (n: number) => String(n).padStart(2, "0");
/** 부르는 말: 받침 있으면 "아", 없으면 "야" (서연아, 준호야) */
const call = (name: string) => {
  const c = name.charCodeAt(name.length - 1) - 0xac00;
  return `${name}${c >= 0 && c < 11172 && c % 28 !== 0 ? "아" : "야"}`;
};
const DOW = ["일", "월", "화", "수", "목", "금", "토"];

/** ro: 입버릇 고르기 전용 난수 (본 흐름 r 의 순서를 바꾸지 않는다) */
function line(r: Rng, c: Cast, prev: { who: Cast; q: boolean } | null, isNight: boolean, ro: Rng): string {
  if (prev && BANTER_PAIRS.has(`${prev.who.name}>${c.name}`) && r.chance(0.4)) return r.pick(BANTER);
  if (prev && AGREE_PAIRS.has(`${prev.who.name}>${c.name}`) && r.chance(0.45)) return r.pick(AGREE);
  if (prev?.q && r.chance(0.7)) return r.pick(ANSWER);
  if (r.chance(c.laugh)) return r.pick(LAUGH);
  if (r.chance(c.media)) return r.pick(MEDIA);
  if (r.chance(c.emoticon)) return "이모티콘";
  if (r.chance(c.ask)) {
    const q = r.pick(ASK);
    const own = OWN_ASK[c.name];
    return own && ro.chance(0.5) ? ro.pick(own) : q;
  }
  if (r.chance(c.long)) return `${r.pick(LONG)} ${r.pick(LONG)}${r.chance(0.5) ? ` ${r.pick(LONG)}` : ""}`;
  if (isNight && r.chance(0.5)) return r.pick(NIGHT);
  let s = r.pick(SAY);
  const own = OWN[c.name];
  if (own && ro.chance(0.3)) s = ro.pick(own);
  // 하루는 서연 이름을 자주 부르고, 다른 사람도 단짝 이름을 가끔 부른다
  if (c.name === "하루" && r.chance(0.4)) s = `${call("서연")} ${s}`;
  else if (prev && r.chance(0.07)) s = `${call(prev.who.name)} ${s}`;
  return s;
}

/** 윈도우 PC 내보내기 형식의 예시 대화 (같은 seed → 같은 글) */
export function sampleChatText(days = 120, seed = 20261115): string {
  const r = makeRng(seed);
  const aff = (a: string, b: string) => AFFINITY.find(([x, y]) => x === a && y === b)?.[2] ?? 1;
  const out: string[] = ["토요일 브런치 클럽 9 님과 카카오톡 대화", "저장한 날짜 : 2026-10-29 23:10:00", ""];
  const base = new Date(2026, 6, 1); // 2026-07-01 (오늘 날짜와 무관하게 고정)
  // 혼잣말은 따로 굴리는 난수로 — 본 대화의 난수 순서를 바꾸지 않는다
  const ra = makeRng(seed + 7);
  const ro = makeRng(seed + 11);
  const stamp = (t: number) => {
    const hh = Math.floor(t / 3600) % 24;
    const mm = Math.floor((t % 3600) / 60);
    return `${hh < 12 ? "오전" : "오후"} ${hh % 12 === 0 ? 12 : hh % 12}:${two(mm)}`;
  };
  for (let d = 0; d < days; d++) {
    const day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + d);
    out.push(`--------------- ${day.getFullYear()}년 ${day.getMonth() + 1}월 ${day.getDate()}일 ${DOW[day.getDay()]}요일 ---------------`);
    // 하루 대화 묶음: 아침·점심·저녁(+가끔 새벽은 전날 밤 이어서가 아니라 그날 0~3시)
    const slots: number[] = [];
    if (r.chance(0.35)) slots.push(r.range(0.5, 3.2)); // 새벽
    if (r.chance(0.6)) slots.push(r.range(8, 10));
    if (r.chance(0.7)) slots.push(r.range(12, 13.5));
    slots.push(r.range(19, 23));
    let lastEnd = -Infinity; // 앞 대화 묶음이 끝난 시각 (묶음끼리 겹치지 않게)
    for (const h0 of slots.sort((a, b) => a - b)) {
      const isNight = h0 < 5;
      let t = Math.max(h0 * 3600, lastEnd + 1800);
      const first = pickWeighted(r, CAST, (c) => c.start * (isNight ? c.night : 1));
      let prev: { who: Cast; q: boolean } | null = null;
      let who = first;
      const turns = r.int(isNight ? 6 : 8, isNight ? 22 : 34);
      for (let k = 0; k < turns; k++) {
        const burst = r.chance(0.3) ? r.int(2, 3) : 1;
        let q = false;
        for (let j = 0; j < burst; j++) {
          const text = line(r, who, j === 0 ? prev : null, isNight, ro);
          if (/[?]$/.test(text)) q = true;
          const [firstLine, ...rest] = text.split("\n");
          out.push(`[${who.name}] [${stamp(t)}] ${firstLine}`, ...rest);
          t += r.range(5, 40);
        }
        prev = { who, q };
        const next = pickWeighted(
          r,
          CAST.filter((c) => c !== who),
          (c) => c.talk * aff(who.name, c.name) * (isNight ? c.night : 1),
        );
        // 답장 지연: 지아는 몇 초, 하루는 몇 분
        t += Math.min(540, -Math.log(1 - r.next()) * 70 * next.speed);
        who = next;
        if (t >= 86340) break; // 그날 안에서 끝낸다
      }
      lastEnd = t;
      // 새벽 수다가 끝나고 다들 잠든 뒤, 도윤 혼자 몇 마디 (같은 대화 묶음 안: 2시간 안쪽)
      if (isNight && ra.chance(0.5)) {
        let at = t + ra.range(35, 85) * 60;
        const k = ra.int(2, 3);
        for (let j = 0; j < k; j++) {
          out.push(`[도윤] [${stamp(at)}] ${ra.pick(ALONE)}`);
          if (j < k - 1) at += ra.range(40, 200);
        }
        lastEnd = at;
      }
    }
  }
  return out.join("\n");
}
