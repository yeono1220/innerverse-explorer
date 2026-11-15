// 모티프(소품) 사전: 일기 문장의 단어 → 표본 옆에 놓이는 작은 3D 소품.
// 새 소품을 늘리려면 MOTIFS 에 { id, name, icon, pattern, build } 한 줄을 더하고
// types.ts 의 MOTIF_IDS 에 id 를 추가하면 끝이다(렌더러·설계도 형식은 그대로).
//
// 좌표 규칙: 바닥 y=0, 정면 +z, 대략 높이 0.15~0.32 · 반경 0.12 이내. sky=true 는 공중에 뜨는 소품.
//
// 정규식 주의: lookbehind((?<!…)) 금지 — Safari 16.4 미만에서 모듈 로드 자체가 실패해 앱이 흰 화면이 된다.
//   다른 단어 속에 끼는 걸 막을 때는 앞 글자를 소비하는 (?:^|[^가-힣]) 를 쓴다 (예: 우산을 ≠ 산을).
import { Assembler, G, col, mix, shade } from "./assembler";
import { EMO_HEX, heart, type Pal } from "./parts";
import type { MotifHit, MotifId } from "./types";

type Builder = (a: Assembler, P: Pal) => void;

export interface MotifDef {
  id: MotifId;
  name: string;
  icon: string;
  sky?: boolean;
  /** 이 단어들이 일기에 나오면 소품이 생긴다. 없으면 다른 조건(음성 등)으로만 붙는다. */
  pattern?: RegExp;
  build: Builder;
}

const PI = Math.PI;

export const MOTIFS: MotifDef[] = [
  {
    id: "umbrella", name: "우산", icon: "☂️",
    pattern: /(?:^|[^가-힣])비(?:가|\s?오|\s?와)|빗소리|빗길|빗물|우산|장마|소나기|폭우/g,
    build: (a, P) => {
      const canopy = a.rng.chance(0.5) ? P.accent : P.main;
      a.within([0, 0.03, 0], [0, 0, 0.14], 1, () => {
        a.segment([0, 0, 0], [0, 0.27, 0], 0.008, 0.008, P.dark, 5);
        a.add(G.cone(0.16, 0.075, 8), canopy, [0, 0.3, 0]);
        a.add(G.ball(0.012, 0), P.dark, [0, 0.343, 0]);
        a.add(G.torus(0.022, 0.006, 4, 8, PI), P.dark, [-0.022, 0, 0], [0, 0, PI]);
      });
    },
  },
  {
    id: "snowman", name: "눈사람", icon: "⛄",
    pattern: /눈이 (?:와|왔|온|내)|첫눈(?!에)|눈사람|함박눈|눈 내|눈이 쌓/g,
    build: (a, P) => {
      a.add(G.ball(0.075, 1), P.cream, [0, 0.07, 0]);
      a.add(G.ball(0.055, 1), P.cream, [0, 0.18, 0]);
      a.add(G.cone(0.012, 0.05, 5), "#f08a3c", [0, 0.185, 0.068], [PI / 2, 0, 0]);
      a.add(G.ball(0.008, 0), P.dark, [-0.02, 0.2, 0.05]);
      a.add(G.ball(0.008, 0), P.dark, [0.02, 0.2, 0.05]);
      a.add(G.torus(0.045, 0.012, 4, 10), P.main, [0, 0.135, 0], [PI / 2, 0, 0]);
      a.add(G.disc(0.05, 0.008, 8), P.dark, [0, 0.232, 0]);
      a.add(G.cyl(0.034, 0.034, 0.05, 8), P.dark, [0, 0.26, 0]);
    },
  },
  {
    id: "sun", name: "햇살", icon: "☀️", sky: true,
    pattern: /햇살|햇빛|햇볕|화창|맑은 날|날씨가 좋|날이 좋|맑았/g,
    build: (a) => {
      a.add(G.ball(0.06, 1), "#ffd36b", [0, 0, 0], [0, 0, 0], 1, true);
      for (let k = 0; k < 8; k++) {
        const t = (k / 8) * PI * 2;
        a.along(G.cone(0.016, 0.05, 4), "#ffe39a", [Math.cos(t) * 0.092, Math.sin(t) * 0.092, 0], [Math.cos(t), Math.sin(t), 0], 1, 0, true);
      }
    },
  },
  {
    id: "moon", name: "밤", icon: "🌙", sky: true,
    pattern: /밤하늘|새벽|잠이 안|잠 못|불면|야근|달빛|자정|밤새|늦은 밤|밤에|한밤/g,
    build: (a) => {
      a.add(G.torus(0.058, 0.024, 6, 12, PI * 1.25), "#fff2c2", [0, 0, 0], [0, 0, PI * 0.4], 1, true);
      a.add(G.tetra(0.016), "#fff7d6", [0.1, 0.06, 0], [0.4, 0.3, 0], 1, true);
      a.add(G.tetra(0.011), "#fff7d6", [-0.085, 0.09, 0.02], [0.9, 0.1, 0.5], 1, true);
    },
  },
  {
    id: "star", name: "별", icon: "⭐", sky: true,
    pattern: /(?:^|[^가-힣])별(?:이|을|빛)|별자리|소원|유성|별똥별/g,
    build: (a) => {
      for (let k = 0; k < 5; k++) {
        const t = PI / 2 + (k / 5) * PI * 2;
        a.along(G.cone(0.028, 0.075, 4), "#ffe08a", [Math.cos(t) * 0.042, Math.sin(t) * 0.042, 0], [Math.cos(t), Math.sin(t), 0], [1, 1, 0.45], 0, true);
      }
      a.add(G.ball(0.034, 0), "#fff0b0", [0, 0, 0], [0, 0, 0], [1, 1, 0.6], true);
    },
  },
  {
    id: "coffee", name: "커피", icon: "☕",
    pattern: /커피|카페|라떼|아메리카노|모카|에스프레소|디저트/g,
    build: (a, P) => {
      a.add(G.disc(0.08, 0.01, 12), P.cream, [0, 0.005, 0]);
      a.add(G.cyl(0.052, 0.042, 0.075, 10), P.cream, [0, 0.0475, 0]);
      a.add(G.cyl(0.0505, 0.0465, 0.016, 10), P.main, [0, 0.042, 0]);
      a.add(G.disc(0.046, 0.004, 10), "#6b4430", [0, 0.083, 0]);
      a.add(G.torus(0.022, 0.007, 4, 8), P.cream, [0.056, 0.05, 0]);
      a.add(G.ball(0.014, 0), "#ffffff", [0.005, 0.112, 0], [0, 0, 0], 1, true);
      a.add(G.ball(0.01, 0), "#ffffff", [-0.012, 0.142, 0.006], [0, 0, 0], 1, true);
    },
  },
  {
    id: "books", name: "책", icon: "📚",
    pattern: /(?:^|[^가-힣])책(?:을|이|\s|장)|독서|공부|시험|과제|도서관|강의|수업|레포트|리포트|논문|중간고사|기말/g,
    build: (a, P) => {
      const covers = [P.main, P.accent, shade(P.main, -0.16)];
      let y = 0;
      for (let i = 0; i < 3; i++) {
        const w = 0.17 - i * 0.016;
        const d = 0.12 - i * 0.01;
        const h = 0.032;
        const rot = a.rng.range(-0.3, 0.3);
        const ox = a.rng.range(-0.01, 0.01);
        a.add(G.box(w, h, d), covers[i], [ox, y + h / 2, 0], [0, rot, 0]);
        a.add(G.box(w * 0.9, h * 0.62, d * 1.03), P.cream, [ox, y + h / 2, 0], [0, rot, 0]);
        y += h;
      }
      a.segment([-0.06, y + 0.006, 0.02], [0.07, y + 0.006, -0.01], 0.006, 0.006, EMO_HEX.joy, 6);
    },
  },
  {
    id: "laptop", name: "노트북", icon: "💻",
    pattern: /노트북|코딩|개발|업무|회사|야근|출근|퇴근|보고서|프로젝트|회의|엑셀/g,
    build: (a, P) => {
      const body = mix(col("#b9bccb"), P.main, 0.1);
      a.add(G.box(0.19, 0.012, 0.13), body, [0, 0.006, 0]);
      a.add(G.box(0.15, 0.003, 0.06), P.dark, [0, 0.0135, 0.018]);
      a.within([0, 0.012, -0.063], [-0.32, 0, 0], 1, () => {
        a.add(G.box(0.19, 0.12, 0.008), body, [0, 0.06, 0]);
        a.add(G.box(0.17, 0.1, 0.002), mix(col("#9ec8ff"), P.glow, 0.3), [0, 0.062, 0.0047], [0, 0, 0], 1, true);
      });
    },
  },
  {
    id: "phone", name: "연락", icon: "📱",
    pattern: /전화|통화|카톡|문자|연락|메시지|디엠/g,
    build: (a, P) => {
      a.within([0, 0.068, 0], [-0.25, 0.2, 0], 1, () => {
        a.add(G.box(0.07, 0.13, 0.012), P.dark);
        a.add(G.box(0.058, 0.11, 0.002), "#bfe0ff", [0, 0, 0.0068], [0, 0, 0], 1, true);
      });
      a.add(G.ball(0.042, 1), P.main, [0.085, 0.18, 0], [0, 0, 0], [1, 0.72, 0.42], true);
      a.add(G.cone(0.014, 0.032, 4), P.main, [0.064, 0.145, 0], [0, 0, 0.6], 1, true);
      for (let k = -1; k <= 1; k++) a.add(G.ball(0.006, 0), P.cream, [0.085 + k * 0.016, 0.18, 0.018]);
    },
  },
  {
    id: "note", name: "음악", icon: "🎵", sky: true,
    pattern: /노래|음악|플레이리스트|콘서트|공연|이어폰|기타를|피아노|노래방/g,
    build: (a, P) => {
      a.add(G.ball(0.032, 0), P.main, [0, 0, 0], [0, 0, 0.5], [1.25, 0.85, 0.7], true);
      a.segment([0.03, 0, 0], [0.03, 0.13, 0], 0.006, 0.006, P.main, 4, true);
      a.add(G.box(0.05, 0.016, 0.01), P.main, [0.052, 0.112, 0], [0, 0, -0.6], 1, true);
    },
  },
  {
    id: "cake", name: "케이크", icon: "🎂",
    pattern: /생일|케이크|축하|기념일/g,
    build: (a, P) => {
      a.add(G.disc(0.1, 0.012, 12), P.cream, [0, 0.006, 0]);
      a.add(G.cyl(0.085, 0.085, 0.055, 12), "#f6e3c8", [0, 0.0395, 0]);
      a.add(G.torus(0.085, 0.01, 4, 16), P.main, [0, 0.067, 0], [PI / 2, 0, 0]);
      a.add(G.cyl(0.06, 0.06, 0.045, 12), "#fff1f5", [0, 0.0895, 0]);
      for (let k = 0; k < 3; k++) {
        const t = (k / 3) * PI * 2 + 0.4;
        const x = Math.cos(t) * 0.032;
        const z = Math.sin(t) * 0.032;
        a.add(G.cyl(0.006, 0.006, 0.04, 5), P.accent, [x, 0.132, z]);
        a.add(G.ball(0.01, 0), "#ffcf6a", [x, 0.16, z], [0, 0, 0], [0.8, 1.3, 0.8], true);
      }
    },
  },
  {
    id: "gift", name: "선물", icon: "🎁",
    pattern: /선물/g,
    build: (a, P) => {
      const ribbon = P.accent.equals(P.main) ? P.cream : P.accent;
      a.within([0, 0, 0], [0, 0.3, 0], 1, () => {
        a.add(G.box(0.12, 0.1, 0.12), P.main, [0, 0.05, 0]);
        a.add(G.box(0.124, 0.102, 0.022), ribbon, [0, 0.05, 0]);
        a.add(G.box(0.022, 0.102, 0.124), ribbon, [0, 0.05, 0]);
        a.add(G.box(0.128, 0.025, 0.128), shade(P.main, -0.05), [0, 0.11, 0]);
        a.add(G.torus(0.022, 0.008, 4, 8), ribbon, [-0.02, 0.137, 0], [0, 0, 0.6]);
        a.add(G.torus(0.022, 0.008, 4, 8), ribbon, [0.02, 0.137, 0], [0, 0, -0.6]);
      });
    },
  },
  {
    id: "bowl", name: "밥", icon: "🍚",
    pattern: /밥|라면|국수|요리|식사|떡볶이|치킨|맛있|맛집|배달|점심을|저녁을|아침을/g,
    build: (a, P) => {
      const bowl = mix(P.cream, P.main, 0.35);
      a.add(G.cyl(0.034, 0.034, 0.012, 10), shade(bowl, -0.1), [0, 0.006, 0]);
      a.add(G.bowl(0.075, 10), bowl, [0, 0.075, 0]);
      a.add(G.disc(0.069, 0.012, 10), P.cream, [0, 0.07, 0]);
      a.segment([-0.07, 0.085, 0.03], [0.09, 0.11, -0.02], 0.004, 0.003, "#c9925a", 4);
      a.segment([-0.07, 0.085, 0.045], [0.09, 0.11, -0.005], 0.004, 0.003, "#c9925a", 4);
      a.add(G.ball(0.012, 0), "#ffffff", [0, 0.11, 0], [0, 0, 0], 1, true);
    },
  },
  {
    id: "cat", name: "고양이", icon: "🐈",
    pattern: /고양이|냥이|냥냥|보리(?:가|를|랑|와|한테)/g, // '보리'는 예시·시드 일기 속 고양이 이름 (보리차·보리밥 제외)
    build: (a, P) => {
      const fur = col(a.rng.pick(["#e8a15e", "#9a9aa6", "#f1e3cf", "#4a4458"]));
      a.add(G.ball(1, 1), fur, [0, 0.065, 0], [0, 0, 0], [0.07, 0.065, 0.085]);
      a.add(G.ball(0.052, 1), fur, [0, 0.145, 0.035]);
      a.add(G.cone(0.02, 0.04, 4), fur, [-0.03, 0.19, 0.03], [0, 0, 0.25]);
      a.add(G.cone(0.02, 0.04, 4), fur, [0.03, 0.19, 0.03], [0, 0, -0.25]);
      a.add(G.ball(0.008, 0), P.dark, [-0.018, 0.152, 0.082]);
      a.add(G.ball(0.008, 0), P.dark, [0.018, 0.152, 0.082]);
      a.add(G.ball(0.006, 0), "#f2a0b4", [0, 0.138, 0.086]);
      a.add(G.ball(0.016, 0), fur, [-0.026, 0.012, 0.062]);
      a.add(G.ball(0.016, 0), fur, [0.026, 0.012, 0.062]);
      a.segment([0, 0.03, -0.07], [0.06, 0.06, -0.09], 0.012, 0.01, fur, 5);
      a.segment([0.06, 0.06, -0.09], [0.08, 0.13, -0.06], 0.01, 0.007, fur, 5);
    },
  },
  {
    id: "dog", name: "강아지", icon: "🐕",
    pattern: /강아지|댕댕|반려견|산책시키|멍멍/g,
    build: (a, P) => {
      const fur = col(a.rng.pick(["#c58b55", "#f0e2c8", "#6a5446"]));
      a.add(G.ball(1, 1), fur, [0, 0.065, 0], [0, 0, 0], [0.065, 0.06, 0.09]);
      a.add(G.ball(0.05, 1), fur, [0, 0.14, 0.04]);
      a.add(G.ball(1, 1), shade(fur, 0.08), [0, 0.128, 0.083], [0, 0, 0], [0.028, 0.022, 0.03]);
      a.add(G.ball(0.009, 0), P.dark, [0, 0.135, 0.112]);
      a.add(G.ball(1, 0), shade(fur, -0.14), [-0.046, 0.14, 0.03], [0, 0, 0.4], [0.015, 0.036, 0.022]);
      a.add(G.ball(1, 0), shade(fur, -0.14), [0.046, 0.14, 0.03], [0, 0, -0.4], [0.015, 0.036, 0.022]);
      a.add(G.ball(0.007, 0), P.dark, [-0.018, 0.152, 0.083]);
      a.add(G.ball(0.007, 0), P.dark, [0.018, 0.152, 0.083]);
      a.segment([0, 0.07, -0.08], [0, 0.13, -0.1], 0.01, 0.006, fur, 5);
    },
  },
  {
    id: "dumbbell", name: "운동", icon: "🏋️",
    pattern: /헬스|근력|운동|필라테스|(?:^|[^가-힣])요가|(?:^|[^A-Za-z])PT(?![A-Za-z])/g,
    build: (a, P) => {
      a.within([0, 0.04, 0], [0, 0.4, 0], 1, () => {
        a.segment([-0.08, 0, 0], [0.08, 0, 0], 0.009, 0.009, "#9aa0ad", 6);
        for (const s of [-1, 1]) {
          a.add(G.cyl(0.04, 0.04, 0.028, 8), P.dark, [s * 0.065, 0, 0], [0, 0, PI / 2]);
          a.add(G.cyl(0.032, 0.032, 0.02, 8), P.main, [s * 0.091, 0, 0], [0, 0, PI / 2]);
        }
      });
    },
  },
  {
    id: "flag", name: "달리기", icon: "🏁",
    pattern: /(?:^|[^가-힣])러닝|달리기|조깅|마라톤|완주|\d\s?km/g,
    build: (a, P) => {
      a.segment([0, 0, 0], [0, 0.3, 0], 0.007, 0.006, "#d9d4e8", 5);
      a.add(G.box(0.11, 0.07, 0.006), P.main, [0.058, 0.26, 0]);
      a.add(G.box(0.027, 0.0175, 0.008), P.cream, [0.0305, 0.2775, 0]);
      a.add(G.box(0.027, 0.0175, 0.008), P.cream, [0.0855, 0.2425, 0]);
      a.add(G.ball(0.012, 0), P.accent, [0, 0.306, 0]);
    },
  },
  {
    id: "bicycle", name: "자전거", icon: "🚲",
    pattern: /자전거|따릉이|라이딩/g,
    build: (a, P) => {
      const rear = [-0.07, 0.048, 0] as const;
      const front = [0.07, 0.048, 0] as const;
      const pedal = [0, 0.045, 0] as const;
      const seat = [-0.02, 0.11, 0] as const;
      const head = [0.05, 0.115, 0] as const;
      a.add(G.torus(0.046, 0.006, 4, 14), P.dark, rear);
      a.add(G.torus(0.046, 0.006, 4, 14), P.dark, front);
      for (const [s, e] of [[rear, pedal], [pedal, seat], [seat, rear], [seat, head], [pedal, head], [head, front]] as const) {
        a.segment(s, e, 0.005, 0.005, P.main, 4);
      }
      a.add(G.box(0.03, 0.008, 0.016), P.dark, [-0.022, 0.118, 0]);
      a.segment([0.05, 0.115, -0.026], [0.052, 0.124, 0.026], 0.004, 0.004, P.dark, 4);
    },
  },
  {
    id: "pond", name: "물가", icon: "🌊",
    pattern: /바다|한강|강변|강가|호수|파도|해변|수영/g,
    build: (a, P) => {
      a.add(G.disc(0.11, 0.012, 12), mix(col("#7fb0e0"), P.glow, 0.2), [0, 0.006, 0], [0, 0, 0], [1, 1, 0.75]);
      for (let k = 0; k < 6; k++) {
        const t = (k / 6) * PI * 2 + a.rng.range(-0.2, 0.2);
        a.add(G.rock(1), shade(P.stone, a.rng.range(-0.05, 0.05)), [Math.cos(t) * 0.112, 0.01, Math.sin(t) * 0.086], [0, a.rng.next() * 6, 0], [0.022, 0.014, 0.02]);
      }
      a.add(G.torus(0.04, 0.003, 3, 16), "#ffffff", [0.02, 0.0135, 0.01], [PI / 2, 0, 0], 1, true);
      a.segment([-0.07, 0, -0.045], [-0.075, 0.13, -0.05], 0.004, 0.002, P.leaf, 3);
      a.segment([-0.055, 0, -0.05], [-0.05, 0.1, -0.055], 0.004, 0.002, P.leaf, 3);
      a.add(G.cyl(0.007, 0.007, 0.028, 5), "#8a5a3a", [-0.075, 0.115, -0.05]);
    },
  },
  {
    id: "mountain", name: "산", icon: "⛰️",
    pattern: /등산|(?:^|[^가-힣])산(?:에|을)|정상에|트레킹|산길/g,
    build: (a, P) => {
      const rock = mix(P.stone, P.leaf, 0.4);
      a.add(G.cone(0.1, 0.2, 5), rock, [0, 0.1, 0], [0, 0.3, 0]);
      a.add(G.cone(0.035, 0.045, 5), P.cream, [0, 0.178, 0], [0, 0.3, 0]);
      a.add(G.cone(0.07, 0.13, 5), shade(rock, -0.06), [0.08, 0.065, -0.03], [0, 1, 0]);
    },
  },
  {
    id: "bench", name: "산책", icon: "🌳",
    pattern: /산책|공원|벤치|걷다|걸으며|걷는|걸어서|(?:^|[^를을\s]\s)걸었/g, // '전화를/말을 걸었다'는 제외
    build: (a, P) => {
      a.add(G.box(0.2, 0.012, 0.06), P.wood, [0, 0.07, 0]);
      a.add(G.box(0.2, 0.05, 0.01), P.wood, [0, 0.11, -0.028], [-0.15, 0, 0]);
      a.add(G.box(0.012, 0.07, 0.05), P.dark, [-0.085, 0.035, 0]);
      a.add(G.box(0.012, 0.07, 0.05), P.dark, [0.085, 0.035, 0]);
      a.segment([0.13, 0, -0.02], [0.13, 0.25, -0.02], 0.005, 0.004, P.dark, 5);
      a.add(G.ball(0.022, 1), "#ffe9a8", [0.13, 0.268, -0.02], [0, 0, 0], 1, true);
    },
  },
  {
    id: "house", name: "집·가족", icon: "🏠",
    pattern: /엄마|아빠|부모님|가족|동생|할머니|할아버지|(?:^|[^가-힣])집(?:에|으로)|우리 집|본가|자취방/g,
    build: (a, P) => {
      a.add(G.box(0.14, 0.1, 0.12), P.cream, [0, 0.05, 0]);
      a.add(G.cone(0.115, 0.08, 4), P.main, [0, 0.14, 0], [0, PI / 4, 0], [1, 1, 0.92]);
      a.add(G.box(0.03, 0.05, 0.004), P.wood, [-0.02, 0.025, 0.061]);
      a.add(G.box(0.03, 0.026, 0.004), "#ffe08a", [0.035, 0.062, 0.061], [0, 0, 0], 1, true);
      a.add(G.box(0.02, 0.04, 0.02), shade(P.main, -0.15), [0.04, 0.17, -0.02]);
    },
  },
  {
    id: "letter", name: "편지", icon: "💌",
    pattern: /편지|엽서/g,
    build: (a, P) => {
      a.within([0, 0.05, 0], [-0.3, 0.2, 0], 1, () => {
        a.add(G.box(0.13, 0.085, 0.006), P.cream);
        a.add(G.box(0.074, 0.004, 0.002), shade(P.cream, -0.14), [-0.031, 0.018, 0.0036], [0, 0, -0.55]);
        a.add(G.box(0.074, 0.004, 0.002), shade(P.cream, -0.14), [0.031, 0.018, 0.0036], [0, 0, 0.55]);
        heart(a, [0, 0.002, 0.006], 0.013, P.main, true);
      });
    },
  },
  {
    id: "camera", name: "사진", icon: "📷",
    pattern: /사진|카메라|찍었|인생샷/g,
    build: (a, P) => {
      a.add(G.box(0.12, 0.075, 0.05), P.dark, [0, 0.0375, 0]);
      a.add(G.box(0.122, 0.012, 0.052), P.main, [0, 0.012, 0]);
      a.add(G.box(0.03, 0.015, 0.03), shade(P.dark, 0.1), [-0.03, 0.082, 0]);
      a.add(G.cyl(0.026, 0.028, 0.03, 10), "#9aa0ad", [0.012, 0.0375, 0.04], [PI / 2, 0, 0]);
      a.add(G.disc(0.018, 0.004, 10), "#9ec8ff", [0.012, 0.0375, 0.056], [PI / 2, 0, 0], 1, true);
      a.add(G.box(0.018, 0.01, 0.004), "#fff6d6", [-0.04, 0.06, 0.026], [0, 0, 0], 1, true);
    },
  },
  {
    id: "plane", name: "여행", icon: "✈️", sky: true,
    pattern: /여행|비행기|공항|해외|휴가|기차/g,
    build: (a, P) => {
      a.within([0, 0, 0], [0, -0.5, 0.12], 1, () => {
        a.add(G.cone(0.05, 0.16, 3), P.cream, [0, 0, 0], [0, 0, -PI / 2], [0.22, 1, 1]);
        a.add(G.cone(0.03, 0.15, 3), shade(P.cream, -0.08), [0, -0.012, 0], [0, 0, -PI / 2], [1, 1, 0.15]);
        a.add(G.ball(0.012, 0), P.glow, [-0.12, 0, 0], [0, 0, 0], 1, true);
        a.add(G.ball(0.009, 0), P.glow, [-0.17, 0.01, 0], [0, 0, 0], 1, true);
        a.add(G.ball(0.006, 0), P.glow, [-0.21, 0.02, 0], [0, 0, 0], 1, true);
      });
    },
  },
  {
    id: "film", name: "영화", icon: "🎬",
    pattern: /영화|드라마|넷플릭스|극장/g,
    build: (a, P) => {
      a.within([0, 0.05, 0], [-0.15, 0.25, 0], 1, () => {
        a.add(G.box(0.13, 0.09, 0.012), P.dark);
        a.add(G.box(0.1, 0.008, 0.014), P.cream, [0, 0.01, 0]);
        a.add(G.box(0.07, 0.008, 0.014), P.cream, [-0.015, -0.015, 0]);
        a.within([-0.065, 0.047, 0], [0, 0, 0.35], 1, () => {
          a.add(G.box(0.13, 0.02, 0.012), P.cream, [0.065, 0.012, 0]);
          for (let k = 0; k < 4; k++) a.add(G.box(0.014, 0.021, 0.014), P.dark, [0.014 + k * 0.032, 0.012, 0], [0, 0, 0.5]);
        });
      });
    },
  },
  {
    id: "game", name: "게임", icon: "🎮",
    pattern: /게임|플스|닌텐도|스위치/g,
    build: (a, P) => {
      const shell = mix(P.dark, P.main, 0.35);
      a.within([0, 0.03, 0], [0.5, 0, 0], 1, () => {
        a.add(G.ball(1, 1), shell, [0, 0, 0], [0, 0, 0], [0.07, 0.022, 0.04]);
        a.add(G.ball(0.03, 1), shell, [-0.055, -0.005, 0.02]);
        a.add(G.ball(0.03, 1), shell, [0.055, -0.005, 0.02]);
        a.add(G.box(0.026, 0.008, 0.008), P.cream, [-0.035, 0.02, 0]);
        a.add(G.box(0.008, 0.008, 0.026), P.cream, [-0.035, 0.02, 0]);
        const btn = [EMO_HEX.joy, EMO_HEX.love, EMO_HEX.calm, EMO_HEX.sad];
        [[0.035, -0.01], [0.045, 0], [0.035, 0.01], [0.025, 0]].forEach(([x, z], i) => a.add(G.ball(0.006, 0), btn[i], [x, 0.022, z], [0, 0, 0], 1, true));
      });
    },
  },
  {
    id: "plant", name: "꽃", icon: "🌷",
    pattern: /꽃|화분|식물|정원/g,
    build: (a, P) => {
      a.add(G.cyl(0.052, 0.04, 0.065, 8), "#c97b55", [0, 0.0325, 0]);
      a.add(G.cyl(0.056, 0.056, 0.014, 8), "#b86b47", [0, 0.065, 0]);
      a.add(G.disc(0.048, 0.006, 8), "#5a3f2e", [0, 0.069, 0]);
      a.segment([0, 0.07, 0], [0, 0.17, 0], 0.005, 0.004, P.leaf, 4);
      a.add(G.ball(1, 0), P.leaf, [-0.026, 0.12, 0], [0, 0, 0.6], [0.03, 0.012, 0.018]);
      a.add(G.ball(1, 0), P.leaf, [0.026, 0.14, 0], [0, 0, -0.6], [0.03, 0.012, 0.018]);
      for (let k = 0; k < 5; k++) {
        const t = (k / 5) * PI * 2;
        a.add(G.ball(0.015, 0), P.main, [Math.cos(t) * 0.019, 0.18, Math.sin(t) * 0.019]);
      }
      a.add(G.ball(0.011, 0), "#ffe08a", [0, 0.183, 0], [0, 0, 0], 1, true);
    },
  },
  {
    id: "coins", name: "돈", icon: "🪙",
    pattern: /(?:^|[^가-힣])돈(?!가스|까스)|용돈|월급|알바|저축|적금|월세|통장/g,
    build: (a) => {
      const gold = col(EMO_HEX.joy);
      for (let i = 0; i < 4; i++) {
        a.add(G.disc(0.042, 0.011, 12), shade(gold, i % 2 ? -0.05 : 0.02), [a.rng.range(-0.005, 0.005), 0.0055 + i * 0.0115, a.rng.range(-0.005, 0.005)]);
      }
      a.add(G.disc(0.04, 0.01, 12), gold, [0.07, 0.04, 0.01], [PI / 2, 0, 0.3]);
      a.add(G.tetra(0.012), "#fff3b0", [0.02, 0.085, 0.02], [0.5, 0.3, 0.1], 1, true);
    },
  },
  {
    id: "bus", name: "이동", icon: "🚏",
    pattern: /버스|지하철|출근길|퇴근길|통학|정류장/g,
    build: (a, P) => {
      a.add(G.disc(0.03, 0.01, 8), P.dark, [0, 0.005, 0]);
      a.segment([0, 0, 0], [0, 0.27, 0], 0.007, 0.006, "#b7b2c6", 5);
      a.add(G.disc(0.05, 0.01, 12), P.main, [0, 0.27, 0], [PI / 2, 0, 0]);
      a.add(G.disc(0.034, 0.012, 12), P.cream, [0, 0.27, 0], [PI / 2, 0, 0]);
      a.add(G.box(0.03, 0.016, 0.014), P.dark, [0, 0.27, 0]);
    },
  },
  {
    id: "friends", name: "친구", icon: "🧑‍🤝‍🧑",
    pattern: /친구|선배|후배|만났|수다|모임|동기(?:들|랑|와|한테|이랑)/g,
    build: (a, P) => {
      a.add(G.disc(0.03, 0.006, 8), P.dark, [0, 0.003, 0]);
      a.segment([0, 0, 0], [0, 0.08, 0], 0.006, 0.006, P.dark, 5);
      a.add(G.disc(0.065, 0.01, 10), P.cream, [0, 0.085, 0]);
      for (const s of [-1, 1]) {
        a.segment([s * 0.1, 0, 0], [s * 0.1, 0.045, 0], 0.005, 0.005, P.dark, 4);
        a.add(G.disc(0.028, 0.012, 8), s < 0 ? P.main : P.accent, [s * 0.1, 0.05, 0]);
      }
      a.add(G.cyl(0.012, 0.011, 0.022, 8), P.main, [-0.022, 0.101, 0.01]);
      a.add(G.cyl(0.012, 0.011, 0.022, 8), P.accent, [0.024, 0.101, -0.008]);
      heart(a, [0, 0.145, 0], 0.014, EMO_HEX.love, true);
    },
  },
  {
    id: "balloon", name: "풍선", icon: "🎈",
    pattern: /파티|축제|놀이공원|풍선/g,
    build: (a, P) => {
      const cols = [P.main, P.accent, shade(P.main, 0.15)];
      a.add(G.box(0.02, 0.015, 0.02), P.dark, [0, 0.0075, 0]);
      for (let k = 0; k < 3; k++) {
        const top = [(k - 1) * 0.045, 0.26 + (k === 1 ? 0.04 : 0), (k % 2) * 0.02] as const;
        a.segment([0, 0.015, 0], [top[0], top[1] - 0.05, top[2]], 0.0015, 0.0015, P.cream, 3);
        a.add(G.ball(1, 1), cols[k], top, [0, 0, 0], [0.04, 0.05, 0.04]);
        a.add(G.cone(0.008, 0.012, 4), cols[k], [top[0], top[1] - 0.052, top[2]], [PI, 0, 0]);
      }
    },
  },
  {
    id: "alarm", name: "시간", icon: "⏰",
    pattern: /늦잠|지각|마감|데드라인|알람|시간에 쫓/g,
    build: (a, P) => {
      a.within([0, 0.072, 0], [0, 0, 0], 1, () => {
        a.add(G.cyl(0.055, 0.055, 0.035, 12), P.main, [0, 0, 0], [PI / 2, 0, 0]);
        a.add(G.disc(0.045, 0.037, 12), P.cream, [0, 0, 0], [PI / 2, 0, 0], 1, true);
        a.add(G.box(0.004, 0.03, 0.004), P.dark, [0, 0.012, 0.0205]);
        a.add(G.box(0.022, 0.004, 0.004), P.dark, [0.009, 0, 0.0205]);
        a.add(G.ball(0.02, 0), shade(P.main, -0.1), [-0.036, 0.05, 0], [0, 0, 0.5], [1, 0.6, 1]);
        a.add(G.ball(0.02, 0), shade(P.main, -0.1), [0.036, 0.05, 0], [0, 0, -0.5], [1, 0.6, 1]);
        a.segment([-0.03, -0.042, 0], [-0.045, -0.072, 0], 0.004, 0.004, P.dark, 4);
        a.segment([0.03, -0.042, 0], [0.045, -0.072, 0], 0.004, 0.004, P.dark, 4);
      });
    },
  },
  {
    id: "voice", name: "목소리", icon: "🎙️",
    build: (a, P) => {
      a.segment([-0.04, 0, 0], [-0.04, 0.085, 0], 0.005, 0.005, P.dark, 4);
      a.add(G.ball(0.022, 1), P.metal, [-0.04, 0.105, 0]);
      for (let k = 0; k < 3; k++) {
        a.add(G.torus(0.035 + k * 0.03, 0.004, 3, 16, PI * 0.6), P.glow, [-0.04, 0.105, 0], [0, 0, -PI * 0.3], 1, true);
      }
    },
  },
];

export const MOTIF_BY_ID: Record<MotifId, MotifDef> = Object.fromEntries(MOTIFS.map((m) => [m.id, m])) as Record<MotifId, MotifDef>;

/** 일기 문장에서 소품을 찾는다. 많이·먼저 나온 순. */
export function detectMotifs(text: string): MotifHit[] {
  const hits: MotifHit[] = [];
  if (!text) return hits;
  for (const m of MOTIFS) {
    if (!m.pattern) continue;
    m.pattern.lastIndex = 0;
    let count = 0;
    let index = -1;
    let trigger = "";
    for (const match of text.matchAll(m.pattern)) {
      count += 1;
      if (index < 0) {
        index = match.index ?? 0;
        trigger = match[0].replace(/^[^가-힣A-Za-z0-9]+/, "").trim();
      }
    }
    if (count) hits.push({ id: m.id, trigger, count, index });
  }
  hits.sort((x, y) => y.count - x.count || x.index - y.index);
  return hits;
}
