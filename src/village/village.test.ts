// @vitest-environment node
// 관계 마을: 카톡 파서 · 관계 분석 · 배치 · 생명체 · 공유 암호화.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { REL_KINDS, ROLE_IDS, analyzeChat, nameVariants } from "./analyze";
import { analyticsUrl, scrubEvent } from "./analytics";
import { RELATION, jo, maskName, relationLine } from "./copy";
import { buildVillageGround } from "./ground";
import { HOUSE_GAP, choosePaths, villageLayout, villageRadius } from "./layout";
import { decodeChatBytes, parseCsv, parseKakao, unzipTexts, type ChatMsg } from "./parse";
import { sampleChatText } from "./sample";
import { WrongPassword, fromWire, makePassphrase, packPublic, packSecret, passStrength, shareTokenFromHash, shareUrl, toWire, unpackShare } from "./share";
import { HOUSE_OF, buildCreature, buildHouse } from "./species";
import { WORDS } from "./words";
import * as THREE from "three";

// 예시 단톡방(수천 개)을 여러 번 분석한다 — 3D 화면·개발 서버가 같이 돌면 느려질 수 있어 넉넉히
vi.setConfig({ testTimeout: 30_000 });

const WIN = `토요일 브런치 클럽 9 님과 카카오톡 대화
저장한 날짜 : 2026-10-29 23:10:00

--------------- 2026년 11월 3일 화요일 ---------------
[민지] [오전 12:05] 아직 안 자?
[준호] [오전 12:06] ㅋㅋㅋ 안 잠
둘째 줄도 있어

[민지] [오후 1:15] 사진
수아님을 초대하였습니다.
[수아] [오후 12:30] 이모티콘
[준호] [오후 12:31] 삭제된 메시지입니다.
테스트님이 나갔습니다.
[하루] [오후 3:00] https://example.com/menu 여기 어때?`;

const ANDROID = `홍길동, 김철수 님과 카카오톡 대화
저장한 날짜 : 2026년 4월 24일 오후 9:30

2026년 4월 24일 오후 8:56
2026년 4월 24일 오후 8:56, 지민 : 스크린샷용 데모
2026년 4월 24일 오후 8:57, 나 : Day 1 : https://example.com/one
2026년 4월 24일 오후 8:58,  : 시스템 알림
2026년 4월 24일 오후 8:59, merry님이 들어왔습니다.
2026년 4월 24일 오후 9:00, 지민 : 여러 줄
메시지도 붙어요`;

const IOS = `홍길동 님과 카카오톡 대화
저장한 날짜 : 2024. 3. 17. 오후 11:30

2024년 3월 14일 목요일
2024. 3. 14. 오후 7:12, 홍길동 : 내일 뭐 할 거야?
2024. 3. 14. 오전 12:13, 김철수 : 아 맞다
오후 8:36, 테스트 : 옛 형식`;

const IOS_EN = `Date Saved : Apr 25, 2026 at 10:38

Wednesday, December 31, 2014
Dec 31, 2014 at 19:12, 테스트 : hello
Feb 17, 2015 at 21:01: iPad left this chatroom.
Feb 17, 2015 at 21:02, Kim : bye : see you`;

const WIN_EN = `--------------- Saturday, July 22, 2023 ---------------
[테스트] [23:34] hi
[John] [11:35 PM] hello there`;

const CSV = `Date,User,Message
2021-12-29 20:36:00,"테스트","ㅎㅇ
""인용"" 포함"
2021-12-29 20:37:00,"나","반가워"
2021-12-29 20:38:00,"","X joined this chatroom."`;

const date = (t: number) => {
  const d = new Date(t);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()];
};

describe("카톡 파서", () => {
  it("윈도우 PC: 날짜선·여러 줄·시스템 줄·미디어 종류·오전 12시", () => {
    const p = parseKakao(WIN);
    expect(p.format).toBe("windows");
    expect(p.title).toBe("토요일 브런치 클럽");
    expect(p.memberHint).toBe(9);
    expect(p.systemLines).toBe(2);
    expect(p.messages.map((m) => m.who)).toEqual(["민지", "준호", "수아", "준호", "민지", "하루"]);
    expect(date(p.messages[0].t)).toEqual([2026, 11, 3, 0, 5]);
    expect(p.messages[1].text).toBe("ㅋㅋㅋ 안 잠\n둘째 줄도 있어");
    const kinds = Object.fromEntries(p.messages.map((m) => [m.text, m.kind]));
    expect(kinds["사진"]).toBe("photo");
    expect(kinds["이모티콘"]).toBe("emoticon");
    expect(kinds["삭제된 메시지입니다."]).toBe("deleted");
    expect(kinds["https://example.com/menu 여기 어때?"]).toBe("link");
  });

  it("안드로이드: 시각 있는 날짜선, 빈 이름·입장 줄은 시스템, 본문 속 ' : ' 유지", () => {
    const p = parseKakao(ANDROID);
    expect(p.format).toBe("mobile");
    expect(p.title).toBeNull();
    expect(p.messages.map((m) => m.who)).toEqual(["지민", "나", "지민"]);
    expect(p.messages[1].text).toBe("Day 1 : https://example.com/one");
    expect(p.messages[2].text).toBe("여러 줄\n메시지도 붙어요");
    expect(p.systemLines).toBe(2);
    expect(date(p.messages[0].t)).toEqual([2026, 4, 24, 20, 56]);
  });

  it("아이폰: 점 날짜, 오전 12시 → 0시, 옛 '시각만' 형식은 날짜선을 따른다", () => {
    const p = parseKakao(IOS);
    expect(p.title).toBe("홍길동");
    expect(p.messages.map((m) => m.who)).toEqual(["김철수", "홍길동", "테스트"]);
    expect(date(p.messages[0].t)).toEqual([2024, 3, 14, 0, 13]);
    expect(date(p.messages[2].t)).toEqual([2024, 3, 14, 20, 36]);
  });

  it("영어 설정 (아이폰·윈도우)", () => {
    const a = parseKakao(IOS_EN);
    expect(a.messages.map((m) => [m.who, m.text])).toEqual([
      ["테스트", "hello"],
      ["Kim", "bye : see you"],
    ]);
    expect(a.systemLines).toBe(1);
    const b = parseKakao(WIN_EN);
    expect(b.messages.map((m) => date(m.t)[3])).toEqual([23, 23]);
    expect(date(b.messages[0].t).slice(0, 3)).toEqual([2023, 7, 22]);
  });

  it("맥 CSV: 따옴표 안 줄바꿈·\"\" 처리, 이름 없는 줄은 시스템", () => {
    expect(parseCsv('a,"b,c","d""e"\n1,2,3')).toEqual([
      ["a", "b,c", 'd"e'],
      ["1", "2", "3"],
    ]);
    const p = parseKakao(CSV);
    expect(p.format).toBe("csv");
    expect(p.messages.map((m) => m.text)).toEqual(['ㅎㅇ\n"인용" 포함', "반가워"]);
    expect(p.systemLines).toBe(1);
  });

  it("카톡 파일이 아니면 unknown", () => {
    expect(parseKakao("그냥 메모\n두 번째 줄").format).toBe("unknown");
  });

  it("인코딩: UTF-8 BOM, 옛 EUC-KR", () => {
    const bom = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode("[민지] [오후 1:00] 안녕")]);
    expect(decodeChatBytes(bom).startsWith("[민지]")).toBe(true);
    const euc: number[] = [];
    for (let i = 0; i < 20; i++) euc.push(0xbe, 0xc8, 0xb3, 0xe7, 0x20); // "안녕 " × 20 (EUC-KR)
    expect(decodeChatBytes(new Uint8Array(euc)).startsWith("안녕 안녕")).toBe(true);
  });

  it("zip 안의 txt 만 꺼낸다 (저장·deflate 모두)", async () => {
    const enc = new TextEncoder();
    const deflate = async (b: Uint8Array) => new Uint8Array(await new Response(new Blob([b as BlobPart]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
    const files = [
      { name: "Talk_2025-1.txt", data: enc.encode("첫 파일"), method: 0 },
      { name: "Talk_2025-2.txt", data: enc.encode("둘째 파일 ".repeat(30)), method: 8 },
      { name: "photo.jpg", data: new Uint8Array([1, 2, 3]), method: 0 },
    ];
    const local: number[] = [];
    const central: number[] = [];
    const u16 = (n: number) => [n & 255, (n >> 8) & 255];
    const u32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
    for (const f of files) {
      const body = f.method === 8 ? await deflate(f.data) : f.data;
      const name = enc.encode(f.name);
      const off = local.length;
      local.push(...u32(0x04034b50), ...u16(20), ...u16(0x800), ...u16(f.method), 0, 0, 0, 0, ...u32(0), ...u32(body.length), ...u32(f.data.length), ...u16(name.length), ...u16(0), ...name, ...body);
      central.push(...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x800), ...u16(f.method), 0, 0, 0, 0, ...u32(0), ...u32(body.length), ...u32(f.data.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off), ...name);
    }
    const eocd = [...u32(0x06054b50), 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(central.length), ...u32(local.length), ...u16(0)];
    const out = await unzipTexts(new Uint8Array([...local, ...central, ...eocd]));
    expect(out.map((o) => o.name)).toEqual(["Talk_2025-1.txt", "Talk_2025-2.txt"]);
    expect(new TextDecoder().decode(out[1].bytes)).toBe("둘째 파일 ".repeat(30));
  });
});

describe("관계 분석 (예시 단톡방)", () => {
  const parsed = parseKakao(sampleChatText());
  const model = analyzeChat(parsed.messages, { title: parsed.title });
  const byName = Object.fromEntries(model.residents.map((r, i) => [r.name, { ...r, i }]));

  it("예시 대화를 읽는다 (9명, 수천 개)", () => {
    expect(parsed.format).toBe("windows");
    expect(parsed.title).toBe("토요일 브런치 클럽");
    expect(model.residents).toHaveLength(9);
    expect(model.stats.messages).toBeGreaterThan(2000);
    expect(model.stats.exchanges).toBeGreaterThan(500);
  });

  it("버릇대로 생명체 종이 정해진다", () => {
    expect(byName["민지"].role).toBe("chatter");
    expect(byName["준호"].role).toBe("laugher");
    expect(byName["서연"].role).toBe("starter");
    expect(byName["도윤"].role).toBe("nightowl");
    expect(byName["지아"].role).toBe("replier");
    expect(byName["태오"].role).toBe("asker");
    expect(byName["수아"].role).toBe("sharer");
    expect(byName["하루"].role).toBe("writer");
    expect(byName["은우"].role).toBe("listener");
  });

  it("심어 둔 사이가 관계 라벨로 나온다", () => {
    const pair = (k: string) => model.relations.find((r) => r.kind === k);
    const names = (r?: { a: number; b: number }) => (r ? [model.residents[r.a].name, model.residents[r.b].name].sort().join("") : "");
    expect(names(pair("bestie"))).toBe(["민지", "준호"].sort().join(""));
    expect(names(pair("night"))).toBe(["도윤", "태오"].sort().join(""));
    expect(pair("name") && model.residents[pair("name")!.a].name).toBe("하루");
    for (const r of model.relations) expect(relationLine(r, model.residents.map((x) => x.name))).not.toMatch(/undefined|NaN/);
  });

  it("가까움은 0..1, 가장 가까운 쌍이 1", () => {
    expect(model.bonds[0].w).toBe(1);
    for (const b of model.bonds) {
      expect(b.w).toBeGreaterThanOrEqual(0);
      expect(b.w).toBeLessThanOrEqual(1);
      expect(b.a).not.toBe(b.b);
    }
  });

  it("결과에는 대화 원문이 없다", () => {
    const json = JSON.stringify(model);
    for (const m of parsed.messages.slice(0, 400)) if (m.text.length >= 6) expect(json.includes(m.text)).toBe(false);
  });

  it("1:1 대화도 두 사람 사이의 결을 본다", () => {
    const msgs: ChatMsg[] = [];
    let t = new Date(2026, 0, 1, 9).getTime();
    for (let d = 0; d < 30; d++) {
      t = new Date(2026, 0, 1 + d, 9).getTime();
      for (let k = 0; k < 12; k++) {
        const who = k % 2 === 0 ? "가람" : "나래";
        msgs.push({ t, who, text: who === "나래" && k % 4 === 1 ? "ㅋㅋㅋ 웃겨" : "오늘 뭐 해?", kind: "text" });
        t += who === "가람" ? 20_000 : 150_000;
      }
    }
    const m = analyzeChat(msgs);
    expect(m.residents).toHaveLength(2);
    const kinds = m.relations.map((r) => r.kind);
    expect(kinds).toContain("bestie");
    expect(kinds).toContain("first");
    expect(kinds).toContain("fast");
    // 나래는 20초 만에, 가람은 2분 반 뒤에 답한다
    const fast = m.relations.find((r) => r.kind === "fast")!;
    expect(m.residents[fast.a].name).toBe("나래");
    const first = m.relations.find((r) => r.kind === "first")!;
    expect(m.residents[first.a].name).toBe("가람");
  });

  it("게임 봇은 주민에서 빼고(오락기), 봇에게 보낸 명령어는 관계 계산에서 뺀다", () => {
    const msgs: ChatMsg[] = [];
    let t = new Date(2026, 2, 1, 20).getTime();
    const people = ["가온", "나린", "다솜"];
    for (let k = 0; k < 600; k++) {
      const who = people[k % 3];
      if (k % 5 === 0) {
        msgs.push({ t, who, text: "/강화", kind: "text" });
        t += 20_000;
        msgs.push({ t, who: "강화봇", text: `『[+${k % 9}] 낡은 검』의 레벨이 유지되었습니다.\n💰 남은 골드: ${k * 10}G`, kind: "text" });
      } else msgs.push({ t, who, text: k % 4 ? "오늘 뭐 먹지" : "ㅋㅋㅋ 그거 웃기다", kind: "text" });
      t += 95_000;
    }
    const m = analyzeChat(msgs);
    expect(m.bots).toEqual(["강화봇"]);
    expect(m.residents.map((r) => r.name).sort()).toEqual([...people].sort());
    expect(m.stats.messages).toBe(600 - 120); // 명령어 120개 제외
    expect(m.stats.people).toBe(3);
  });

  it("짧은 말을 빨리 되풀이하는 사람은 봇이 아니다", () => {
    const msgs: ChatMsg[] = [];
    let t = new Date(2026, 2, 1, 9).getTime();
    for (let k = 0; k < 200; k++) {
      msgs.push({ t, who: k % 2 ? "빠름이" : "보통이", text: k % 2 ? "ㅋㅋㅋㅋ" : "뭐 해?", kind: "text" });
      t += k % 2 ? 90_000 : 10_000;
    }
    expect(analyzeChat(msgs).bots).toEqual([]);
  });

  it("이름 조각: 성 뗀 이름, 흔한 낱말은 뺀다", () => {
    expect(nameVariants("김민지")).toEqual(expect.arrayContaining(["김민지", "민지"]));
    expect(nameVariants("하늘")).toEqual([]);
    expect(nameVariants("Kim Minji 🌸")).toEqual(expect.arrayContaining(["minji"]));
  });
});

describe("마을 배치", () => {
  const parsed = parseKakao(sampleChatText());
  const model = analyzeChat(parsed.messages);
  const n = model.residents.length;
  const pos = villageLayout(n, model.bonds, model.seed);

  it("집끼리 겹치지 않고 섬 안, 광장 밖", () => {
    const R = villageRadius(n);
    for (let i = 0; i < n; i++) {
      const r = Math.hypot(pos[i].x, pos[i].z);
      expect(r).toBeLessThanOrEqual(R - 0.7);
      expect(r).toBeGreaterThan(1.4);
      for (let j = i + 1; j < n; j++) expect(Math.hypot(pos[i].x - pos[j].x, pos[i].z - pos[j].z)).toBeGreaterThan(HOUSE_GAP - 0.02);
    }
  });

  it("같은 입력 → 같은 배치, 단짝 집은 가깝다", () => {
    expect(villageLayout(n, model.bonds, model.seed)).toEqual(pos);
    const b = model.bonds[0];
    const d = Math.hypot(pos[b.a].x - pos[b.b].x, pos[b.a].z - pos[b.b].z);
    const all: number[] = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) all.push(Math.hypot(pos[i].x - pos[j].x, pos[i].z - pos[j].z));
    all.sort((x, y) => x - y);
    expect(d).toBeLessThanOrEqual(all[Math.floor(all.length / 2)]);
  });

  it("모든 주민 집에 길이 하나 이상 닿는다", () => {
    const paths = choosePaths(n, model.bonds, pos);
    for (let i = 0; i < n; i++) expect(paths.some((p) => p.a === i || p.b === i)).toBe(true);
    const ground = buildVillageGround({ R: villageRadius(n), seed: model.seed, houses: pos, paths, vibe: model.vibe });
    expect(ground.solid.getAttribute("position").count).toBeGreaterThan(1000);
  });
});

describe("생명체·집", () => {
  it("12종 × 소품이 모두 만들어지고 크기가 고르다", () => {
    for (const role of ROLE_IDS) {
      for (const second of [null, ...ROLE_IDS.filter((r) => r !== role)]) {
        const c = buildCreature({ role, second, hue: 200 });
        const box = new THREE.Box3().setFromBufferAttribute(c.solid.getAttribute("position") as THREE.BufferAttribute);
        const size = box.getSize(new THREE.Vector3());
        expect(size.y, `${role}+${second}`).toBeGreaterThan(0.2);
        expect(size.y, `${role}+${second}`).toBeLessThan(0.95);
        expect(size.x, `${role}+${second}`).toBeLessThan(0.8);
        expect(box.min.y, `${role}+${second}`).toBeGreaterThan(-0.05);
        expect(c.parts).toBeLessThan(140);
        c.solid.dispose();
        c.glow?.dispose();
      }
    }
  }, 30_000); // 144벌을 짓는 무거운 검사 — 다른 검사와 같이 돌 때 느려질 수 있다

  it("집 4종", () => {
    const seen = new Set<string>();
    for (const role of ROLE_IDS) {
      if (seen.has(HOUSE_OF[role])) continue;
      seen.add(HOUSE_OF[role]);
      const h = buildHouse(role, 120, 3);
      expect(h.solid.getAttribute("position").count).toBeGreaterThan(100);
    }
    expect(seen.size).toBe(4);
  });
});

describe("공유·암호화", () => {
  const parsed = parseKakao(sampleChatText());
  const model = analyzeChat(parsed.messages, { title: parsed.title });
  const pos = villageLayout(model.residents.length, model.bonds, model.seed);
  const names = model.residents.map((r) => r.name);

  it("공개 링크(기본): 이름·방 이름이 보인 채 왕복", async () => {
    const token = await packPublic(toWire(model, pos, names, false));
    const back = fromWire(await unpackShare(token));
    expect(back.model.title).toBe("토요일 브런치 클럽");
    expect(back.model.residents.map((r) => r.name)).toEqual(names);
    expect(token.length).toBeLessThan(4000);
  });

  it("공개 링크(가리기 켬): 이름·방 이름을 가린 채 왕복", async () => {
    const token = await packPublic(toWire(model, pos, names.map(maskName), true));
    expect(token.startsWith("p1.")).toBe(true);
    const back = fromWire(await unpackShare(token));
    expect(back.model.title).toBeNull();
    expect(back.model.residents.map((r) => r.name)).toEqual(names.map(maskName));
    expect(back.model.residents.map((r) => r.role)).toEqual(model.residents.map((r) => r.role));
    expect(back.model.relations.map((r) => r.kind)).toEqual(model.relations.map((r) => r.kind));
    expect(back.model.bonds).toHaveLength(model.bonds.length);
    expect(back.positions[0].x).toBeCloseTo(pos[0].x, 1);
    expect(token.length).toBeLessThan(4000);
  });

  it("비밀 링크: 맞는 암호만 연다", async () => {
    const pass = makePassphrase();
    const token = await packSecret(toWire(model, pos, names, false), pass, 2000);
    expect(token).toMatch(/^s1\.[\w-]{22}\.[\w-]{16}\.[\w-]+$/);
    const w = await unpackShare(token, pass, 2000);
    expect(fromWire(w).model.residents.map((r) => r.name)).toEqual(names);
    await expect(unpackShare(token, `${pass}x`, 2000)).rejects.toBeInstanceOf(WrongPassword);
    await expect(unpackShare(token, undefined, 2000)).rejects.toBeInstanceOf(WrongPassword);
    // 같은 내용·같은 암호라도 매번 다른 암호문 (무작위 salt·IV)
    expect(await packSecret(toWire(model, pos, names, false), pass, 2000)).not.toBe(token);
  });

  it("링크 데이터에 대화 원문이 없다", () => {
    const json = JSON.stringify(toWire(model, pos, names, false));
    for (const m of parsed.messages.slice(0, 500)) if (m.text.length >= 4 && !names.includes(m.text)) expect(json.includes(m.text)).toBe(false);
  });

  it("남이 만든 이상한 링크는 거절", () => {
    expect(() => fromWire({ v: 1, n: Array(40).fill("a") })).toThrow();
    expect(() => fromWire({ ...toWire(model, pos, names, false), r: [1] })).toThrow();
    expect(() => fromWire(null)).toThrow();
    expect(shareTokenFromHash("#v=s1.abc.def.ghi")?.kind).toBe("secret");
    expect(shareTokenFromHash("#v=p1.abc")?.kind).toBe("public");
    expect(shareTokenFromHash("#other")).toBeNull();
  });

  it("자동 암호: 256낱말 × 4 + 숫자 2자리", () => {
    expect(WORDS).toHaveLength(256);
    expect(new Set(WORDS).size).toBe(256);
    const p = makePassphrase();
    expect(p).toMatch(/^([가-힣]+-){4}\d{2}$/);
    expect(passStrength("123456")).toBe("weak");
    expect(passStrength(p)).toBe("strong");
  });

  it("이름 가리기·조사", () => {
    expect(maskName("김민지")).toBe("김**");
    expect(maskName("민지")).toBe("민*");
    expect(jo("서연", "과", "와")).toBe("서연과");
    expect(jo("민지", "과", "와")).toBe("민지와");
    expect(Object.keys(RELATION)).toHaveLength(12);
  });
});

describe("옛 사파리", () => {
  it("관계 마을 코드에 lookbehind 정규식이 없다", () => {
    const files = import.meta.glob("./*.{ts,tsx}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    expect(Object.keys(files).length).toBeGreaterThan(8);
    for (const [name, src] of Object.entries(files)) {
      if (name.includes(".test.")) continue;
      expect(src, name).not.toMatch(/\(\?<[=!]/);
    }
  });
});

describe("AI 이야기(선택 기능) 보낼 내용", () => {
  it("원문·이름 없이 자리표시자만 보내고, 답은 기기 안에서 이름으로 되돌린다", async () => {
    const { storyPayload, fillNames } = await import("./llmPayload");
    const parsed = parseKakao(sampleChatText());
    const model = analyzeChat(parsed.messages, { title: parsed.title });
    const { user } = storyPayload(model);
    for (const r of model.residents) expect(user.includes(r.name)).toBe(false);
    for (const m of parsed.messages.slice(0, 500)) if (m.text.length >= 4) expect(user.includes(m.text)).toBe(false);
    expect(user).toContain("주민1");
    expect(fillNames("{주민1}와 {주민2}", ["민지", "준호"])).toBe("민지와 준호");
  });
});

describe("AI 이야기 통로 검사", () => {
  it("숫자 통계 모양만 통과시키고, 원문 같은 긴 글이나 다른 모양은 거절한다", async () => {
    const { storyPayload, validateStoryRequest } = await import("./llmPayload");
    const parsed = parseKakao(sampleChatText());
    const model = analyzeChat(parsed.messages, { title: parsed.title });
    const { user } = storyPayload(model);
    expect(validateStoryRequest({ user })).toBe(user);
    const d = JSON.parse(user);
    d.residents[0].species = "오늘 점심에 민지랑 같이 간 그 식당 진짜 맛있었다";
    expect(validateStoryRequest({ user: JSON.stringify(d) })).toBeNull();
    expect(validateStoryRequest({ user: JSON.stringify({ prompt: "아무 말" }) })).toBeNull();
    expect(validateStoryRequest({ user: "not json" })).toBeNull();
    expect(validateStoryRequest(null)).toBeNull();
  });

  it("모델 답을 읽고, 개수를 입력에 맞춰 자른다", async () => {
    const { parseStory, storyCostKrw } = await import("./storyShared");
    const s = parseStory('설명 {"intro": "{주민1}의 마을", "relations": ["a", "b", "c"], "residents": ["x"]} 끝', { relations: 2, residents: 3 });
    expect(s).toEqual({ intro: "{주민1}의 마을", relations: ["a", "b"], residents: ["x"] });
    expect(parseStory("JSON 아님")).toBeNull();
    expect(parseStory('{"relations": []}')).toBeNull();
    expect(storyCostKrw("claude-opus-5-5", 1000, 1000)).toBeCloseTo(((1000 * 4 + 1000 * 20) / 1e6) * 1400, 6);
    expect(storyCostKrw("모르는-모델", 1, 1)).toBeNull();
  });
});

describe("AI 이야기 이름 채우기", () => {
  it("조사를 진짜 이름 받침에 맞추고, 큰 숫자엔 쉼표를 넣는다", async () => {
    const { fillNames } = await import("./llmPayload");
    const names = ["민지", "서연", "하늘"];
    expect(fillNames("{주민1}과 {주민2}는 {주민3}을 좋아해", names)).toBe("민지와 서연은 하늘을 좋아해");
    expect(fillNames("{주민2}이랑 {주민1}이 단짝이야", names)).toBe("서연이랑 민지가 단짝이야");
    expect(fillNames("{주민3}으로 시작해", names)).toBe("하늘로 시작해"); // ㄹ 받침 뒤 '로'
    expect(fillNames("{주민1}의 마을, {주민9}도", names)).toBe("민지의 마을, {주민9}도");
    expect(fillNames("{주민1}은", ["김**"])).toBe("김**는"); // 가린 이름은 받침 없는 쪽
    expect(fillNames("817일 동안 203387개, 2026년, 248.9개, 10074번", names)).toBe("817일 동안 203,387개, 2026년, 248.9개, 10,074번");
  });
});

describe("티격태격·맞장구 + 성격대로 행동", () => {
  it("예시 단톡방에 심어 둔 티격태격(민지↔도윤)·맞장구(서연 말에 지아)를 찾는다", () => {
    const parsed = parseKakao(sampleChatText());
    const m = analyzeChat(parsed.messages, { title: parsed.title });
    const nm = (i: number) => m.residents[i].name;
    const banter = m.relations.find((r) => r.kind === "banter");
    const agree = m.relations.find((r) => r.kind === "agree");
    expect(banter && [nm(banter.a), nm(banter.b)].sort()).toEqual(["도윤", "민지"].sort());
    expect(agree && [nm(agree.a), nm(agree.b)]).toEqual(["서연", "지아"]);
    for (const r of m.relations) expect(relationLine(r, m.residents.map((x) => x.name))).not.toMatch(/undefined|NaN/);
  });

  it("짧은 대화에서도 막말 받아치기·맞장구를 센다 (감탄 '미쳤다'는 막말이 아님)", () => {
    const msgs: ChatMsg[] = [];
    let t = new Date(2026, 4, 1, 21).getTime();
    const push = (who: string, text: string) => {
      msgs.push({ t, who, text, kind: "text" });
      t += 40_000;
    };
    for (let k = 0; k < 30; k++) {
      push("가온", "오늘 진짜 피곤하다");
      push("나린", k % 2 ? "닥쳐 ㅋㅋ 나도 피곤해" : "야 이 바보야 ㅋㅋ");
      push("가온", "이거 맛있다 미쳤다");
      push("다솜", k % 2 ? "ㄹㅇ 인정" : "그니까!!");
      t += 3 * 3600e3;
    }
    const m = analyzeChat(msgs);
    const nm = (i: number) => m.residents[i].name;
    const banter = m.relations.find((r) => r.kind === "banter");
    const agree = m.relations.find((r) => r.kind === "agree");
    expect(banter && [nm(banter.a), nm(banter.b)].sort()).toEqual(["가온", "나린"]);
    expect(agree && [nm(agree.a), nm(agree.b)]).toEqual(["가온", "다솜"]);
  });

  it("12종 모두 성격표·혼잣말·특기가 있고, 화면 대사에 진짜 비속어가 없다", async () => {
    const { TEMPER, idleLine, pairScript, soloAct, PROFANITY_RE } = await import("./behavior");
    const parsed = parseKakao(sampleChatText());
    const m = analyzeChat(parsed.messages);
    const seq = (xs: readonly unknown[]) => xs[0];
    for (const role of ROLE_IDS) {
      expect(TEMPER[role].speed).toBeGreaterThan(0);
      const r = { ...m.residents[0], role };
      for (const hour of [3, 14]) {
        for (let k = 0; k < 6; k++) {
          const pick = <T,>(xs: readonly T[]) => xs[k % xs.length];
          const line = idleLine({ r, friend: "민지", hour, pick });
          expect(line.length).toBeGreaterThan(0);
          expect(line).not.toMatch(PROFANITY_RE);
          for (const l of soloAct({ r, friend: "민지", hour, pick }).lines) expect(l.text).not.toMatch(PROFANITY_RE);
        }
      }
    }
    for (const kind of [...REL_KINDS, null]) {
      for (let k = 0; k < 4; k++) {
        const pick = <T,>(xs: readonly T[]) => xs[k % xs.length];
        const sc = pairScript(kind, "민지", "준호", pick);
        expect(sc.beats.length).toBeGreaterThan(0);
        expect(sc.length).toBeGreaterThan(Math.max(...sc.beats.map((b) => b.at)));
        for (const b of sc.beats) expect(b.text).not.toMatch(PROFANITY_RE);
        for (const mv of sc.moves) expect(mv.to).toBeGreaterThan(mv.from);
      }
    }
    expect(seq([1])).toBe(1);
  });
});

describe("시작 화면: 내 이름 → 주민 찾기", () => {
  it("똑같은 이름 먼저, 없으면 겹치는 이름이 하나일 때만", async () => {
    const { findResident } = await import("./analyze");
    const names = ["김민지", "도윤", "Kim Taeo", "서연이"];
    expect(findResident(names, "김민지")).toBe(0);
    expect(findResident(names, " 민지 ")).toBe(0);
    expect(findResident(names, "도윤")).toBe(1);
    expect(findResident(names, "taeo")).toBe(2);
    expect(findResident(names, "하루")).toBe(-1);
    expect(findResident(names, "")).toBe(-1);
    expect(findResident(["김민지", "이민지"], "민지")).toBe(-1); // 둘 다 겹치면 고르지 않는다
  });
});

describe("실제로 한 말 인용 (가드레일)", () => {
  it("개인정보·민감한 말·자리표시·명령어·여러 줄·긴 말은 통째로 빼고, 센 욕은 (삐-)로 가린다", async () => {
    const { cleanQuote } = await import("./quotes");
    const drop = [
      "내 번호 010-1234-5678",
      "01012345678 로 전화해",
      "02-123-4567 여기로",
      "메일 abc.def@gmail.com 으로 보내",
      "이거 봐 https://example.com/x",
      "www.naver.com 들어가봐",
      "계좌 알려줘",
      "3333121234567 여기로 보내",
      "인증번호 482913",
      "482913",
      "1234",
      "현관 1234#",
      "2024 12 이거",
      "900101-1234567",
      "101동 1203호로 와",
      "테헤란로 123 앞에서 봐",
      "나 요즘 너무 힘들다",
      "병원 다녀왔어",
      "그냥 죽고 싶다",
      "월급 들어왔다",
      "사진",
      "이모티콘",
      "!날씨 서울",
      "첫 줄\n둘째 줄",
      "가".repeat(41),
      "   ",
    ];
    for (const t of drop) expect(cleanQuote(t), t).toBeNull();
    expect(cleanQuote("아 시발 ㅋㅋ 개웃기네")).toBe("아 (삐-) ㅋㅋ 개웃기네");
    expect(cleanQuote("존나 맛있다 ㅈㄴ")).toBe("(삐-) 맛있다 (삐-)");
    expect(cleanQuote("  오늘 날씨 좋다  ")).toBe("오늘 날씨 좋다");
    expect(cleanQuote("2026년 12월 25일 3시에 강남역")).toBe("2026년 12월 25일 3시에 강남역");
    expect(cleanQuote("야 이 바보야 ㅋㅋ")).toBe("야 이 바보야 ㅋㅋ");
    expect(cleanQuote("치킨 23,000원 나왔다")).toBe("치킨 23,000원 나왔다");
    expect(cleanQuote("15000원이면 싸다")).toBe("15000원이면 싸다");
  });

  it("말투 복제용(toneOnly): 욕·거친 막말·선정적인 말은 통째로 빼고, 말투만 남은 말은 그대로", async () => {
    const { cleanQuote, toneOnly } = await import("./quotes");
    for (const t of ["아 시발 ㅋㅋ 개웃기네", "존나 맛있다", "닥쳐 ㅋㅋ", "미친놈아", "꼴린다 ㅋㅋ", "19금 드립 ㄴㄴ", "섹시하다", "옷 벗고 자"]) expect(toneOnly(t), t).toBeNull();
    for (const t of ["꼴린다 ㅋㅋ", "19금 드립 ㄴㄴ", "섹시하다"]) expect(cleanQuote(t), t).toBeNull(); // 화면 인용에서도 뺀다
    for (const t of ["ㄹㅇ 개웃기네 ㅋㅋㅋㅋ", "아 배고프다잉", "야 이 바보야 ㅋㅋ", "오늘 날씨 좋다", "신발 벗어놓고 와", "javascript 어렵노"]) expect(toneOnly(t), t).toBe(t);
  });

  it("예시 단톡방: 도윤이 혼잣말 장인 · 티격태격/맞장구는 실제 주고받기 · 혼자 대사엔 묻는 말·남의 이름 없음 · 모든 인용이 가드레일 통과", async () => {
    const { buildQuotes, cleanQuote, pairKey } = await import("./quotes");
    const parsed = parseKakao(sampleChatText());
    const m = analyzeChat(parsed.messages, { title: parsed.title });
    const q = buildQuotes(parsed.messages, m);
    const nm = (i: number) => m.residents[i].name;
    expect(q.loner !== null && nm(q.loner)).toBe("도윤");
    const d = m.residents.findIndex((r) => r.name === "도윤");
    expect(q.aloneCount[d]).toBeGreaterThanOrEqual(5);
    expect(q.alone[d].length).toBeGreaterThan(0);
    for (const ep of q.alone[d]) expect(ep.length).toBeGreaterThanOrEqual(2);
    // 수다 묶음 속 사람들은 혼잣말 장인이 아니다 (서로 바로 답하니까)
    expect(q.aloneCount.filter((c, i) => i !== d && c >= 3)).toHaveLength(0);

    const banter = m.relations.find((r) => r.kind === "banter")!;
    const agree = m.relations.find((r) => r.kind === "agree")!;
    const bx = q.pairs[pairKey("banter", banter.a, banter.b)] ?? [];
    const ax = q.pairs[pairKey("agree", agree.a, agree.b)] ?? [];
    expect(bx.length).toBeGreaterThan(0);
    expect(ax.length).toBeGreaterThan(0);
    for (const x of [...bx, ...ax]) expect(x.lines.length).toBeGreaterThanOrEqual(2);
    // 맞장구: 서연이 말하고 지아가 받는다
    for (const x of ax) expect(nm(x.first)).toBe("서연");

    // 입버릇을 심어 둔 사람들은 '그 사람다운 말'이 잡힌다
    expect(q.idle.filter((lines) => lines.length > 0).length).toBeGreaterThanOrEqual(7);
    q.idle.forEach((lines, i) => {
      for (const l of lines) {
        expect(l.text).not.toMatch(/[?？]/);
        expect(["funny", "spicy", "catch", "sig"]).toContain(l.kind);
        for (let j = 0; j < m.residents.length; j++) if (j !== i) expect(l.text.includes(nm(j)), `${nm(i)}: ${l.text}`).toBe(false);
      }
    });
    // 아무 말이나가 아니다: ㅇㅇ·약속 잡기·모두가 하는 예시 공용 대사(SAY)는 혼잣말로 뽑히지 않는다
    const idleTexts = q.idle.flat().map((l) => l.text);
    for (const dull of ["ㅇㅇ", "고마워", "지금 출발!", "거의 다 왔어", "집 가는 중", "배고파"]) expect(idleTexts).not.toContain(dull);
    expect(idleTexts).toEqual(expect.arrayContaining(["긴급회의 소집합니다", "새벽 세 시 라면은 국룰이다"]));
    // 물음달팽이(태오)의 엉뚱한 질문
    const tae = m.residents.findIndex((r) => r.name === "태오");
    expect(q.asks[tae].map((l) => l.text).some((t) => /왜|뭐가|알아/.test(t))).toBe(true);
    const all = [...q.idle.flat().map((l) => l.text), ...q.asks.flat().map((l) => l.text), ...q.laughs.flat(), ...q.alone.flat(2), ...q.openers.flat(), ...q.closers.flat(), ...Object.values(q.pairs).flatMap((xs) => xs.flatMap((x) => x.lines))];
    expect(all.length).toBeGreaterThan(40);
    for (const l of all) {
      expect(cleanQuote(l, 40)).toBe(l);
      expect(l).not.toMatch(/https?:|example\.com|^사진|^이모티콘/);
    }
  });

  it("실제 대사는 공유 링크·AI 요청에 들어가지 않는다 (마을 모델과 따로 보관)", async () => {
    const { buildVillage } = await import("./build");
    const { storyPayload } = await import("./llmPayload");
    const parsed = parseKakao(sampleChatText());
    const v = buildVillage(parsed.messages, parsed.title);
    const q = v.quotes!;
    const lines = [...q.idle.flat().map((l) => l.text), ...q.best.flat().map((l) => l.text), ...q.alone.flat(2), ...Object.values(q.pairs).flatMap((xs) => xs.flatMap((x) => x.lines))].filter((l) => l.length >= 4);
    expect(lines.length).toBeGreaterThan(10);
    const wire = JSON.stringify(toWire(v.model, v.positions, v.realNames, false));
    const ai = storyPayload(v.model).user;
    const model = JSON.stringify(v.model);
    for (const l of lines) {
      expect(wire.includes(l), l).toBe(false);
      expect(ai.includes(l), l).toBe(false);
      expect(model.includes(l), l).toBe(false);
    }
    const back = fromWire(await unpackShare(await packPublic(toWire(v.model, v.positions, v.realNames, false))));
    expect(JSON.stringify(back).includes(lines[0])).toBe(false);
  });

  it("아무 말이나가 아니라: 다들 빵 터진 말·매운 말·입버릇이 위로, ㅇㅇ·약속 잡기·모두가 하는 말은 빠진다", async () => {
    const { buildQuotes } = await import("./quotes");
    const msgs: ChatMsg[] = [];
    let t = new Date(2026, 4, 1, 20).getTime();
    const push = (who: string, text: string) => {
      msgs.push({ t, who, text, kind: "text" });
      t += 20_000;
    };
    for (let d = 0; d < 20; d++) {
      push("가온", "오늘 회사에서 부장님 앞에서 방귀 뀜");
      push("나린", "ㅋㅋㅋㅋㅋㅋㅋㅋ 미쳤냐고");
      push("다솜", "ㅋㅋㅋㅋㅋ 레전드");
      push("라온", "아 ㅋㅋㅋㅋㅋ 천재");
      push("가온", "ㅇㅇ");
      push("나린", "몇 시에 도착해");
      push("가온", "7시 도착 예정");
      push("다솜", "나도 7시 도착");
      push("라온", "오늘 날씨 좋다");
      push("나린", "오늘 날씨 좋다");
      push("다솜", "오늘 날씨 좋다");
      push("가온", "월요일 실화임 킹받네");
      t += 3 * 3600e3;
    }
    const m = analyzeChat(msgs);
    const q = buildQuotes(msgs, m);
    const g = m.residents.findIndex((r) => r.name === "가온");
    const texts = q.idle[g].map((l) => l.text);
    expect(texts[0]).toBe("오늘 회사에서 부장님 앞에서 방귀 뀜"); // 셋이 빵 터진 말이 맨 앞
    expect(q.idle[g][0]).toMatchObject({ kind: "funny", n: 3 });
    expect(texts).toContain("월요일 실화임 킹받네"); // 매운 말
    expect(texts).not.toContain("ㅇㅇ");
    expect(texts).not.toContain("7시 도착 예정");
    expect(q.idle.flat().map((l) => l.text)).not.toContain("오늘 날씨 좋다"); // 셋이 똑같이 한 흔한 말
    expect(q.best[g][0]).toMatchObject({ text: "오늘 회사에서 부장님 앞에서 방귀 뀜", kind: "funny", n: 3 });
    const { qlineTag } = await import("./quotes");
    expect(qlineTag(q.best[g][0])).toContain("3명 빵 터짐");
  });

  it("케미 점수: 바로 받아치고 남들이 빵 터진 주고받기가 늦고 밋밋한 주고받기보다 앞", async () => {
    const { buildQuotes, pairKey } = await import("./quotes");
    const msgs: ChatMsg[] = [];
    let t = new Date(2026, 4, 1, 21).getTime();
    const push = (who: string, text: string, gap = 10_000) => {
      msgs.push({ t, who, text, kind: "text" });
      t += gap;
    };
    for (let d = 0; d < 25; d++) {
      // 밋밋: 늦게 받고 아무도 안 웃음
      push("가온", "내일 비 온대", 8 * 60e3);
      push("나린", "우산 챙겨야겠다", 30_000);
      t += 3 * 3600e3;
      // 케미: 바로 받아치고 → 되받아치고 → 둘이 빵 터짐
      push("가온", "나 오늘 헬스장 등록함");
      push("나린", "헬스장 기부 천사 또 오셨네");
      push("가온", "이번엔 진짜임 두고 봐라");
      push("다솜", "ㅋㅋㅋㅋㅋㅋ 기부 천사");
      push("라온", "ㅋㅋㅋㅋㅋ 아 미쳤다");
      t += 3 * 3600e3;
    }
    const m = analyzeChat(msgs);
    const nm = (i: number) => m.residents[i].name;
    const rels = m.relations.filter((r) => [nm(r.a), nm(r.b)].sort().join() === ["가온", "나린"].sort().join());
    expect(rels.length).toBeGreaterThan(0);
    const q = buildQuotes(msgs, m);
    const lists = rels.map((r) => q.pairs[pairKey(r.kind, r.a, r.b)] ?? []).filter((xs) => xs.length);
    expect(lists.length).toBeGreaterThan(0);
    for (const xs of lists) {
      expect(xs[0].lines).toEqual(["나 오늘 헬스장 등록함", "헬스장 기부 천사 또 오셨네", "이번엔 진짜임 두고 봐라"]);
      expect(xs[0].laughs).toBe(2);
      const dull = xs.findIndex((x) => x.lines[0] === "내일 비 온대");
      expect(dull === -1 || dull > 0).toBe(true);
    }
  });

  it("실제 주고받기로 짠 콩트: 두 사람이 번갈아 진짜 말을 하고, 관계에 맞는 동작이 붙는다", async () => {
    const { realScript, PROFANITY_RE } = await import("./behavior");
    const sc = realScript("banter", [
      { who: 0, text: "야 이 바보야 ㅋㅋ" },
      { who: 1, text: "(삐-) 너나 잘해" },
      { who: 0, text: "ㅋㅋㅋㅋ" },
    ]);
    expect(sc.beats.map((b) => b.text)).toEqual(expect.arrayContaining(["야 이 바보야 ㅋㅋ", "(삐-) 너나 잘해", "ㅋㅋㅋㅋ"]));
    expect(sc.moves.map((mv) => mv.kind)).toEqual(expect.arrayContaining(["bonk", "chase"]));
    for (const b of sc.beats) expect(b.text).not.toMatch(PROFANITY_RE);
    const ag = realScript("agree", [
      { who: 0, text: "오늘 점심 국밥 어때" },
      { who: 1, text: "ㅇㅈ" },
    ]);
    expect(ag.moves.map((mv) => mv.kind)).toEqual(expect.arrayContaining(["highfive", "hopturn"]));
    // 실제 말은 순서대로, 겹치지 않게
    expect(ag.beats[1].at).toBeGreaterThan(ag.beats[0].at);
  });
});

describe("말투 복제 (선택 기능, 동의 후에만)", () => {
  const parsed = parseKakao(sampleChatText());
  const model = analyzeChat(parsed.messages, { title: parsed.title });
  const names = model.residents.map((r) => r.name);

  it("보낼 내용: 서버 검사를 통과하고, 진짜 이름이 없고, 사람당 짧은 말 20개 이하", async () => {
    const { buildQuotes } = await import("./quotes");
    const { personaPayload, validatePersonaRequest } = await import("./personaPayload");
    const q = buildQuotes(parsed.messages, model);
    const user = personaPayload(model, q);
    expect(validatePersonaRequest({ user })).toBe(user);
    expect(user.length).toBeLessThan(60000);
    const stripped = user.replace(/\{주민\d{1,2}\}/g, "");
    for (const nm of names) expect(stripped.includes(nm), nm).toBe(false);
    const d = JSON.parse(user) as { residents: { id: string; samples: string[]; style: { words: string[]; endings: string[] } }[]; relations: { examples: unknown[][] }[] };
    expect(d.residents).toHaveLength(names.length);
    for (const r of d.residents) {
      expect(r.id).toMatch(/^주민\d{1,2}$/);
      expect(r.samples.length).toBeLessThanOrEqual(20);
      for (const s of r.samples) expect(s.length).toBeLessThanOrEqual(40);
    }
    // 입버릇을 심어 둔 사람은 샘플이 있고, 말투 카드에 말끝·말버릇이 잡힌다
    const doyoon = d.residents[names.indexOf("도윤")];
    expect(doyoon.samples.length).toBeGreaterThan(3);
    expect(doyoon.style.endings.length).toBeGreaterThan(0);
    expect(doyoon.style.words.length).toBeGreaterThan(0);
    expect(d.relations.length).toBeGreaterThan(0);
    for (const r of d.relations) expect(r.examples.length).toBeLessThanOrEqual(2);
  });

  it("서버 검사: 다른 모양·긴 말·링크·전화번호·모르는 주민은 통째로 거절", async () => {
    const { validatePersonaRequest } = await import("./personaShared");
    const ok = { residents: [{ id: "주민1", species: "재잘새", samples: ["아 몰라 일단 먹고 생각함"], style: { endings: ["함 20%"], laugh: "웃음 30%", emojiPct: 2, avgLen: 9, words: ["몰라"] } }], relations: [] as unknown[] };
    const wrap = (d: unknown) => ({ user: JSON.stringify(d) });
    expect(validatePersonaRequest(wrap(ok))).not.toBeNull();
    expect(validatePersonaRequest(wrap({ ...ok, prompt: "아무 말" }))).toBeNull();
    const mut = (f: (r: (typeof ok.residents)[0]) => void) => {
      const d = JSON.parse(JSON.stringify(ok));
      f(d.residents[0]);
      return wrap(d);
    };
    expect(validatePersonaRequest(mut((r) => (r.samples = ["가".repeat(41)])))).toBeNull();
    expect(validatePersonaRequest(mut((r) => (r.samples = ["이거 봐 https://example.com"])))).toBeNull();
    expect(validatePersonaRequest(mut((r) => (r.samples = ["내 번호 010-1234-5678"])))).toBeNull();
    expect(validatePersonaRequest(mut((r) => (r.id = "민지")))).toBeNull();
    expect(validatePersonaRequest(mut((r) => (r.samples = Array(21).fill("ㅋㅋ"))))).toBeNull();
    expect(validatePersonaRequest(wrap({ ...ok, residents: Array.from({ length: 13 }, (_, i) => ({ ...ok.residents[0], id: `주민${i + 1}` })) }))).toBeNull();
    expect(validatePersonaRequest(wrap({ ...ok, relations: [{ i: 0, label: "단짝", a: "주민1", b: "주민9", examples: [] }] }))).toBeNull();
    expect(validatePersonaRequest({ user: "not json" })).toBeNull();
    expect(validatePersonaRequest(null)).toBeNull();
  });

  it("받은 답: JSON 만 읽고, 긴 말·개인정보·민감한 말·관계 밖 화자는 빼고, 이름은 기기 안에서 채운다", async () => {
    const { parsePersona, toPersonaBank } = await import("./personaPayload");
    const { fillNames } = await import("./llmPayload");
    const { pairKey } = await import("./quotes");
    const ids = names.map((_, i) => `주민${i + 1}`);
    const rel = model.relations[0];
    const A = `주민${rel.a + 1}`;
    const B = `주민${rel.b + 1}`;
    const reply = {
      residents: ids.map((id, i) => ({
        id,
        idle: [`아 배고파 ${i}`, "가".repeat(45), "내 번호 010-1234-5678", "병원 다녀옴", `{주민${((i + 1) % ids.length) + 1}}아 뭐함`],
        night: ["새벽 감성 ㅋㅋ"],
        meet: ["왔다 ㅋㅋ"],
        alone: ["아무도 없네"],
        poke: ["왜 찌름 ㅋㅋㅋ", "아 왜!!"],
      })),
      pairs: [{ i: 0, lines: [{ who: A, text: "야 너 또 늦냐" }, { who: B, text: "ㅋㅋ 미안" }, { who: ids.find((x) => x !== A && x !== B)!, text: "끼어들기" }, { who: A, text: "ㅋㅋㅋ 됐다" }] }],
    };
    const text = `여기 있어요!\n${JSON.stringify(reply)}\n끝`;
    const got = parsePersona(text, ids, model.relations.length);
    expect(got).not.toBeNull();
    expect(parsePersona("모르겠어요", ids, 3)).toBeNull();
    expect(parsePersona(JSON.stringify({ residents: [], pairs: [] }), ids, 3)).toBeNull();
    const bank = toPersonaBank(got!, model, { model: "claude-opus-5-5", usage: { input: 1, output: 1 } });
    const idle0 = bank.lines[0].idle;
    expect(idle0).toContain("아 배고파 0");
    expect(idle0.some((t) => t.length > 40 || /010-/.test(t) || /병원/.test(t))).toBe(false);
    // {주민N} 은 받은 그대로 두었다가 띄울 때 이름(받침에 맞는 조사)으로
    const call = idle0.find((t) => t.includes("{주민"))!;
    expect(fillNames(call, names)).not.toContain("{주민");
    expect(bank.lines[0].poke).toEqual(["왜 찌름 ㅋㅋㅋ", "아 왜!!"]);
    const dialog = bank.pairs[pairKey(rel.kind, rel.a, rel.b)][0];
    expect(dialog.map((l) => l.text)).toEqual(["야 너 또 늦냐", "ㅋㅋ 미안", "ㅋㅋㅋ 됐다"]); // 관계 밖 사람 줄은 빠진다
    expect(dialog.every((l) => l.who === rel.a || l.who === rel.b)).toBe(true);
  });

  it("이름 가리기: 낱말 속 글자는 건드리지 않고 주민 이름만 {주민N}", async () => {
    const { maskResidentNames } = await import("./personaPayload");
    const nm = ["민지", "하루", "Alex Kim"];
    expect(maskResidentNames("민지야 밥 먹자", nm)).toBe("{주민1}야 밥 먹자");
    expect(maskResidentNames("오늘하루 길다", nm)).toBe("오늘하루 길다");
    expect(maskResidentNames("하루랑 alex 왔어", nm)).toBe("{주민2}랑 {주민3} 왔어");
  });
});

describe("분석은 Web Worker 에서 (화면이 멈추지 않게)", () => {
  /** 워커 흉내: 요청·답을 실제 워커처럼 structuredClone 으로 건넌다 */
  const fakeWorker = (mode: "ok" | "crash") => {
    const made: { url: string; opts?: WorkerOptions; terminated: boolean }[] = [];
    class FakeWorker {
      onmessage: ((e: { data: unknown }) => void) | null = null;
      onerror: ((e: { preventDefault(): void }) => void) | null = null;
      onmessageerror: (() => void) | null = null;
      rec: (typeof made)[number];
      constructor(url: URL | string, opts?: WorkerOptions) {
        this.rec = { url: String(url), opts, terminated: false };
        made.push(this.rec);
      }
      postMessage(data: unknown) {
        setTimeout(async () => {
          if (mode === "crash") return this.onerror?.({ preventDefault: () => {} });
          const { answerChat } = await import("./pipeline");
          const reply = await answerChat(structuredClone(data) as Parameters<typeof answerChat>[0]);
          this.onmessage?.({ data: structuredClone(reply) });
        }, 0);
      }
      terminate() {
        this.rec.terminated = true;
      }
    }
    return { FakeWorker, made };
  };
  const onePerson = ["--------------- 2026년 11월 3일 화요일 ---------------", ...Array.from({ length: 25 }, (_, i) => `[민지] [오후 1:${String(10 + i)}] 혼자 말 ${i}`)].join("\n");

  it("워커 답 = 화면에서 계산한 마을, 그대로 복제(structuredClone)된다", async () => {
    const { answerChat } = await import("./pipeline");
    const { buildVillage } = await import("./build");
    const text = sampleChatText();
    const reply = await answerChat({ text });
    expect(reply.ok).toBe(true);
    if (!reply.ok) return;
    const p = parseKakao(text);
    expect(reply.count).toBe(p.messages.length);
    expect(reply.built).toEqual(buildVillage(p.messages, p.title));
    expect(reply.built.quotes?.best.length).toBe(reply.built.model.residents.length);
    expect(structuredClone(reply)).toEqual(reply);
  });

  it("카톡 파일이 아니거나 한 사람뿐이면 이유를 답으로 돌려준다", async () => {
    const { answerChat, FORMAT_ERR, PEOPLE_ERR } = await import("./pipeline");
    expect(await answerChat({ text: "그냥 메모\n장보기 목록" })).toEqual({ ok: false, error: FORMAT_ERR });
    expect(await answerChat({ text: onePerson })).toEqual({ ok: false, error: PEOPLE_ERR });
  });

  it("워커로 보내고 답을 받으면 워커를 닫는다 (모듈 워커)", async () => {
    const { chatToVillageOffThread } = await import("./offThread");
    const { chatToVillage } = await import("./pipeline");
    const { FakeWorker, made } = fakeWorker("ok");
    vi.stubGlobal("Worker", FakeWorker);
    try {
      const text = sampleChatText();
      const r = await chatToVillageOffThread({ text });
      expect(made).toHaveLength(1);
      expect(made[0].url).toMatch(/village\.worker\.ts/);
      expect(made[0].opts?.type).toBe("module");
      expect(made[0].terminated).toBe(true);
      expect(r).toEqual(await chatToVillage({ text }));
      await expect(chatToVillageOffThread({ text: onePerson })).rejects.toThrow("2명 이상");
      expect(made[1].terminated).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("워커가 죽거나 없으면 화면에서 직접 계산한다", async () => {
    const { chatToVillageOffThread } = await import("./offThread");
    const { FakeWorker, made } = fakeWorker("crash");
    const text = sampleChatText();
    vi.stubGlobal("Worker", FakeWorker);
    try {
      const r = await chatToVillageOffThread({ text });
      expect(made[0].terminated).toBe(true);
      expect(r.built.model.residents).toHaveLength(9);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(typeof Worker).toBe("undefined");
    expect((await chatToVillageOffThread({ text })).built.model.residents).toHaveLength(9);
  });
});

describe("CSP — 마을 문서와 분석 워커 (vercel.json)", () => {
  const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
  type Rule = { source: string; headers: { key: string; value: string }[] };
  const vercel = JSON.parse(read("../../vercel.json")) as { rewrites: { source: string; destination: string }[]; headers: Rule[] };
  const VILLAGE = "/village/:path*";
  const WORKER = "/assets/village.worker-(.*)";
  const CSP = "Content-Security-Policy";
  const cspOf = (source: string) => vercel.headers.find((h) => h.source === source)?.headers.find((x) => x.key === CSP)?.value ?? "";
  /** 브라우저처럼, 같은 지시어가 두 번 나오면 앞의 것만 쓴다 */
  const directives = (csp: string): Record<string, string[]> => {
    const out: Record<string, string[]> = {};
    for (const [k, ...v] of csp
      .split(";")
      .map((d) => d.trim().split(/\s+/))
      .filter((p) => p[0]))
      if (!(k in out)) out[k] = v;
    return out;
  };
  const directiveNames = (csp: string) => csp.split(";").map((d) => d.trim().split(/\s+/)[0]).filter(Boolean);
  /** Vercel 이 source 를 맞추는 방식(path-to-regexp, strict·대소문자 구분) 가운데 여기서 쓰는 꼴만 흉내:
   *  "/:이름*" = 0개 이상의 "/마디"(끝에 / 만 남은 "/village/" 는 안 맞음), "(.*)" = 아무거나 */
  const matches = (source: string, path: string) => {
    const re = source
      .split("(.*)")
      .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\/:\w+\\\*/g, "(?:/[^/]+)*"))
      .join("(.*)");
    return new RegExp(`^${re}$`).test(path);
  };
  /** 마을 CSP(똑같은 값)를 붙이는 규칙들과, 그 규칙이 덮는 경로 */
  const villageRules = vercel.headers.filter((h) => h.headers.some((x) => x.key === CSP && x.value === cspOf(VILLAGE)));
  const villageCovered = (path: string) => villageRules.some((h) => matches(h.source, path));

  it("/village 문서: 통신은 같은 출처만, 스크립트·워커도 같은 출처만, 외부 주소는 글꼴 CSS·글꼴 파일뿐", () => {
    const names = directiveNames(cspOf(VILLAGE));
    expect(new Set(names).size).toBe(names.length); // 같은 지시어 두 번 금지 (브라우저는 앞의 것만 씀)
    expect(villageRules.map((h) => h.source).sort()).toEqual(["/village.html", "/village/", "/village/:path*"]); // 세 규칙이 같은 값 (/village.html 로 바로 열어도)
    const d = directives(cspOf(VILLAGE));
    expect(d["default-src"]).toEqual(["'self'"]);
    expect(d["connect-src"]).toEqual(["'self'"]);
    expect(d["script-src"]).toEqual(["'self'"]);
    expect(d["worker-src"]).toEqual(["'self'"]);
    expect(d["object-src"]).toEqual(["'none'"]);
    for (const [k, v] of Object.entries(d)) {
      expect(v.join(" "), k).not.toMatch(/unsafe-eval|(?:^|\s)\*(?:\s|$)|https?:(?:\s|$)/);
      expect(v.join(" "), `${k}: 외부 주소 0 (글꼴도 시스템 글꼴)`).not.toMatch(/https?:/);
    }
    expect(vercel.rewrites).toContainEqual({ source: "/(.*)", destination: "/index.html" });
  });

  it("분석 워커 파일엔 따로 default-src 'none' — 파일로 띄운 워커는 페이지 CSP 를 물려받지 않는다", () => {
    expect(cspOf(WORKER)).toBe("default-src 'none'");
    // Vite 는 new URL("./village.worker.ts", …) 를 assets/village.worker-[hash].js 로 내보낸다
    expect(read("./offThread.ts")).toContain('new URL("./village.worker.ts", import.meta.url)');
    expect(matches(WORKER, "/assets/village.worker-1bmgvIzz.js")).toBe(true);
    expect(matches(WORKER, "/assets/villageXworker-1.js")).toBe(false);
    expect(matches(WORKER, "/assets/index-Bx1.js")).toBe(false);
  });

  it("헤더 범위 = 앱이 '마을'로 보는 범위 (끝의 / · 대소문자까지), 경계를 넘으면 문서를 새로 불러온다", async () => {
    const { crossesVillageBoundary, isVillagePath } = await import("./csp");
    for (const p of ["/village", "/village/", "/village/ad", "/village/ad/", "/Village", "/VILLAGE/", "/villagex", "/", "/island", "/home"]) expect(isVillagePath(p), p).toBe(villageCovered(p));
    expect(villageCovered("/village/")).toBe(true); // Vercel 은 끝의 / 를 따로 본다 → 따로 규칙을 둠
    expect(villageCovered("/Village")).toBe(false); // 대소문자를 가린다 → 라우트도 caseSensitive 라 /Village 로는 마을이 안 뜬다
    expect(villageCovered("/village.html")).toBe(true); // 파일 주소로 바로 열어도 CSP (그 뒤 VillagePage 가 /village 로 옮김)
    expect(read("../App.tsx")).toMatch(/path="\/village"\s+caseSensitive\b/);
    // replace(location.href) 는 주소에 # 이 있으면 '같은 문서 안 이동'이라 다시 받지 않는다 → reload()
    expect(read("./VillageBoundary.tsx")).toMatch(/window\.location\.reload\(\)/);
    expect(crossesVillageBoundary("/village", "/island")).toBe(true); // 마을에서 나감 → CSP 가 섬에 남지 않게
    expect(crossesVillageBoundary("/home", "/village")).toBe(true); // 앱 안에서 마을로 → CSP 받으러
    expect(crossesVillageBoundary("/Village", "/village")).toBe(true); // 대문자 주소(NotFound)에서 마을로
    expect(crossesVillageBoundary("/village/", "/village")).toBe(false);
    expect(crossesVillageBoundary("/village", "/village/ad")).toBe(false);
    expect(crossesVillageBoundary("/home", "/island")).toBe(false);
    expect(crossesVillageBoundary(null, "/village")).toBe(false); // 처음 경로를 모르면(테스트 환경) 그대로
  });

  it("라우터는 띄우지만 CSP 규칙이 안 붙는 주소(/village//, %인코딩)는 정식 주소로 다시 연다", async () => {
    const { matchRoutes } = await import("react-router-dom");
    const { canonicalVillageUrl, isVillagePath } = await import("./csp");
    const routed = (p: string) => !!matchRoutes([{ path: "/village", caseSensitive: true }], p);
    expect(routed("/village//")).toBe(true); // 라우터는 끝의 / 여러 개도 받는다
    expect(routed("/vill%61ge")).toBe(true); // %인코딩을 풀고 맞춘다
    expect(routed("/Village")).toBe(false); // caseSensitive
    for (const p of ["/village", "/village/", "/village//", "/vill%61ge"]) {
      // 마을이 뜨는 주소는 CSP 가 붙거나(isVillagePath), 정식 주소로 다시 연다(? · # 유지)
      expect(canonicalVillageUrl({ pathname: p, search: "?s=1", hash: "#v=a" }), p).toBe(isVillagePath(p) ? null : "/village?s=1#v=a");
    }
    expect(isVillagePath("/village//") || isVillagePath("/vill%61ge")).toBe(false);
    expect(read("./VillagePage.tsx")).toMatch(/canonicalVillageUrl\(window\.location\)/);
    expect(read("../app/AuthBootstrap.tsx")).toMatch(/decodeURIComponent\(window\.location\.pathname\)/); // /vill%61ge 에서도 익명 로그인 안 함
  });

  it("페이지에 인라인 스크립트가 없고, 마을 사이트는 외부 CSS·글꼴을 하나도 부르지 않는다 (글자 묶음 웹 글꼴은 이름·대사 글자가 드러나 금지)", () => {
    for (const page of ["../../index.html", "../../village.html"]) for (const tag of read(page).match(/<script\b[^>]*>/g) ?? []) expect(tag, page).toMatch(/\bsrc=/);
    // 마을 사이트 진입점이 가져오는 CSS 만 본다 (일기 앱의 index.css 는 마을 사이트에서 안 쓴다)
    const entry = read("./main.tsx");
    const cssFiles = [...entry.matchAll(/import\s+"(\.\/[^"]+\.css)"/g)].map((m) => m[1]);
    expect(cssFiles).toEqual(["./village.css"]);
    const imports = (entry.match(/^import .*$/gm) ?? []).join("\n");
    expect(imports).toMatch(/from "\.\/VillagePage"/);
    expect(imports).not.toMatch(/index\.css|innerverse\.css|\.\.\/App|supabase|sentry|react-router/i);
    // vitest 는 .css 를 빈 내용으로 바꾸므로 파일을 직접 읽는다
    for (const f of cssFiles) {
      const css = read(f);
      expect(css, f).not.toMatch(/@import\s+url\(\s*['"]?https?:/);
      expect(css, f).not.toMatch(/url\(\s*['"]?https?:/);
    }
    expect(cspOf(VILLAGE)).not.toMatch(/https?:/); // 외부 주소 0 — 넣으려면 이 테스트와 VILLAGE_PRIVACY §5 부터 고친다
  });
});

describe("마을 사이트 진입점 (village.html)", () => {
  const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
  /** JPEG 의 가로·세로 (SOF 표지에서 읽음) */
  const jpegSize = (b: Buffer): [number, number] | null => {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + b.readUInt16BE(i + 2);
    }
    return null;
  };

  it("링크 미리보기: 마을 제목·설명·1200×630 이미지, 빌드 때 사이트 주소가 절대 주소로 들어감, og:url 은 없음(공유 링크의 # 보존)", async () => {
    const { villageSite, DEFAULT_SITE } = await import("../../server/villageSite");
    const html = read("../../village.html");
    const built = (env: Record<string, string | undefined>) => (villageSite(env).transformIndexHtml as (h: string) => string)(html);
    expect(built({})).toContain(`content="${DEFAULT_SITE}/og-village.jpg"`);
    expect(built({ VERCEL_PROJECT_PRODUCTION_URL: "maeul.kr" })).toContain('content="https://maeul.kr/og-village.jpg"'); // Vercel 에 도메인을 달면
    expect(built({ SITE_URL: "https://a.example/", VERCEL_PROJECT_PRODUCTION_URL: "maeul.kr" })).toContain('content="https://a.example/og-village.jpg"');
    expect(built({})).not.toContain("__SITE_URL__");
    const meta = (p: string) => new RegExp(`<meta (?:property|name)="${p}" content="([^"]+)"`).exec(html)?.[1];
    expect(html).toContain('<html lang="ko">');
    expect(meta("og:title")).toContain("마을");
    expect(meta("og:description")).toContain("폰 밖으로 안 나가요");
    expect(meta("og:image")).toBe("__SITE_URL__/og-village.jpg");
    expect(meta("twitter:image")).toBe("__SITE_URL__/og-village.jpg");
    expect(meta("twitter:card")).toBe("summary_large_image");
    expect(html).not.toMatch(/property="og:url"/);
    expect(html).toContain('<script type="module" src="/src/village/main.tsx"></script>');
    const jpg = readFileSync(new URL("../../public/og-village.jpg", import.meta.url));
    expect(jpegSize(jpg)).toEqual([1200, 630]);
    expect(jpg.length).toBeLessThan(300_000);
  });

  it("마을 사이트가 닿는 모듈 전체에 일기 앱 코드(저장소·서비스·Supabase·라우터)가 없다 — 부품 파일 import 하나로 supabase-js 가 딸려 온 적 있음", async () => {
    const { existsSync, statSync } = await import("node:fs");
    const src = new URL("../", import.meta.url);
    const resolve = (from: URL, spec: string): URL | null => {
      const base = spec.startsWith("@/") ? new URL(spec.slice(2), src) : spec.startsWith(".") ? new URL(spec, from) : null;
      if (!base) return null;
      for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
        const u = new URL(base.href + ext);
        if (existsSync(u) && statSync(u).isFile()) return u;
      }
      return null;
    };
    const seen = new Set<string>();
    const packages = new Set<string>();
    const queue = [new URL("./main.tsx", import.meta.url)];
    while (queue.length) {
      const f = queue.shift()!;
      if (seen.has(f.href)) continue;
      seen.add(f.href);
      // import·export … from·import()·new URL(…, import.meta.url)(워커) 를 따라간다. 타입만 가져오는 것은 빌드에서 사라지므로 뺀다
      const code = readFileSync(f, "utf8");
      const specs = [
        ...[...code.matchAll(/^\s*(?:import|export)\s+(?!type\b)[^;]*?from\s+["']([^"']+)["']|^\s*import\s+["']([^"']+)["']/gm)].map((m) => m[1] ?? m[2]),
        ...[...code.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1]),
        ...[...code.matchAll(/new URL\(\s*["']([^"']+)["']\s*,\s*import\.meta\.url\s*\)/g)].map((m) => m[1]),
      ];
      for (const spec of specs) {
        const r = resolve(f, spec);
        if (r) queue.push(r);
        else if (!spec.startsWith(".")) packages.add(spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0]);
      }
    }
    const files = [...seen].map((h) => h.slice(src.href.length));
    expect(files.length).toBeGreaterThan(20);
    expect(files).toContain("village/village.worker.ts"); // 워커 URL 까지 따라갔나
    for (const f of files) expect(f, f).not.toMatch(/^(store|services|app|integrations|pages|components)\/|^lib\/supabase|^App\.tsx/);
    expect([...packages].sort()).toEqual(["@react-three/drei", "@react-three/fiber", "@vercel/analytics", "react", "react-dom", "three"]); // @vercel/analytics: 익명 방문 수(analytics.ts), 같은 출처
  });

  it("/village · /village/ 는 village.html 로 연다 (Vercel 은 일기 앱 규칙보다 먼저, 개발 서버도 같은 규칙), 빌드 입력에 들어간다", async () => {
    const { VILLAGE_PAGE_RE } = await import("../../server/villageSite");
    for (const p of ["/village", "/village/", "/village?s=share", "/village/?s=1"]) expect(VILLAGE_PAGE_RE.test(p), p).toBe(true);
    for (const p of ["/village/ad", "/villagex", "/__village/story", "/island", "/village.html"]) expect(VILLAGE_PAGE_RE.test(p), p).toBe(false);
    const vercel = JSON.parse(read("../../vercel.json")) as { rewrites: { source: string; destination: string }[] };
    const at = (s: string) => vercel.rewrites.findIndex((r) => r.source === s);
    for (const s of ["/village", "/village/"]) {
      expect(vercel.rewrites[at(s)]?.destination, s).toBe("/village.html");
      expect(at(s), s).toBeLessThan(at("/(.*)"));
    }
    const cfg = read("../../vite.config.ts");
    expect(cfg).toMatch(/village:\s*path\.resolve\(__dirname, "village\.html"\)/);
    expect(cfg).toMatch(/plugins:\s*\[[^\]]*villageSite\(\)/);
    // 개발·미리보기 서버: 플러그인을 직접 돌려 본다. configureServer 안에서 바로 use 해야(함수를 돌려주지 않아야) Vite 의 SPA 대체보다 먼저 돈다
    const { villageSite, villagePageRewrite } = await import("../../server/villageSite");
    const used: unknown[] = [];
    const hook = villageSite({}).configureServer as (s: unknown) => unknown;
    expect(hook({ middlewares: { use: (fn: unknown) => used.push(fn) } })).toBeUndefined();
    expect(used).toEqual([villagePageRewrite]);
    const go = (url: string) => {
      const req = { url } as { url: string };
      let nexted = false;
      villagePageRewrite(req as never, {} as never, () => (nexted = true));
      expect(nexted).toBe(true);
      return req.url;
    };
    expect(go("/village")).toBe("/village.html");
    expect(go("/village/?s=share")).toBe("/village.html?s=share");
    expect(go("/village/ad")).toBe("/village/ad"); // 광고 시안은 일기 앱 그대로
    expect(go("/__village/story")).toBe("/__village/story"); // 개발 전용 AI 통로 그대로
  });
});

describe("주민 1명 카드 (스토리 9:16)", () => {
  /** 캔버스 대신 글자만 받아 적는 가짜 ctx */
  const fakeCtx = () => {
    const texts: string[] = [];
    const grad = { addColorStop: () => undefined };
    const ctx = new Proxy({} as Record<string, unknown>, {
      get(t, k) {
        if (k === "fillText") return (s: string) => texts.push(s);
        if (k === "measureText") return (s: string) => ({ width: s.length * 20 });
        if (k === "createLinearGradient" || k === "createRadialGradient") return () => grad;
        if (k in t) return t[k as string];
        return () => undefined;
      },
      set(t, k, v) {
        t[k as string] = v;
        return true;
      },
    });
    return { ctx: ctx as unknown as CanvasRenderingContext2D, texts };
  };
  const shot = { width: 800, height: 600 } as unknown as HTMLCanvasElement;

  it("나는 ○○ — 이 방 ○○ 담당 · 이름은 가린 대로 · 실제 대사는 한 줄도 안 들어간다", async () => {
    const { buildVillage } = await import("./build");
    const { residentCardInput, drawResidentCard } = await import("./residentCard");
    const { DUTY, SPECIES } = await import("./copy");
    const parsed = parseKakao(sampleChatText());
    const v = buildVillage(parsed.messages, parsed.title);
    const q = v.quotes!;
    const lines = [...q.idle.flat().map((l) => l.text), ...q.best.flat().map((l) => l.text), ...q.alone.flat(2), ...Object.values(q.pairs).flatMap((xs) => xs.flatMap((x) => x.lines))].filter((l) => l.length >= 4);
    expect(lines.length).toBeGreaterThan(10);
    const masked = v.realNames.map(maskName);
    for (let i = 0; i < v.model.residents.length; i++) {
      const r = v.model.residents[i];
      const input = residentCardInput(v.model, i, masked, { shot, portrait: i % 2 ? shot : null, hideTitle: true, host: "example.app", loner: q.loner === i });
      expect(input.species).toBe(SPECIES[r.role].name);
      expect(input.duty).toBe(`이 방 ${DUTY[r.role]} 담당`);
      expect(input.who).toBe(`${masked[i]} · 우리 마을`);
      expect(input.stats.length).toBeGreaterThanOrEqual(2);
      const { ctx, texts } = fakeCtx();
      drawResidentCard(ctx, input);
      const drawn = texts.join("\n");
      expect(drawn).toContain("나는");
      expect(drawn).toContain(input.duty);
      expect(drawn).toContain("example.app/village");
      for (const name of v.realNames) if ([...name].length >= 2) expect(drawn.includes(name), name).toBe(false);
      for (const l of lines) expect(drawn.includes(l), l).toBe(false);
    }
  });

  it("이름을 그대로 넣기로 하면 이름·방 이름이 들어간다", async () => {
    const { buildVillage } = await import("./build");
    const { residentCardInput } = await import("./residentCard");
    const parsed = parseKakao(sampleChatText());
    const v = buildVillage(parsed.messages, parsed.title);
    const input = residentCardInput(v.model, 0, v.realNames, { shot, hideTitle: false, host: "x", loner: false });
    expect(input.who).toBe(`${v.realNames[0]} · ${v.model.title ? `${v.model.title} 마을` : "우리 마을"}`);
    expect(input.badge).toBeNull();
  });
});

describe("방문 집계 (Vercel Web Analytics) — 익명 방문 수만, 마을 데이터·대화 내용은 안 간다", () => {
  const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
  it("보내는 주소에서 # 뒤(마을 데이터)를 떼고 ? 뒤는 유입 표시 s 만 남긴다", () => {
    expect(analyticsUrl("https://x.app/village?s=share#v=p1.abc")).toBe("https://x.app/village?s=share");
    expect(analyticsUrl("https://x.app/village#v=s1.a.b.c")).toBe("https://x.app/village");
    expect(analyticsUrl("https://x.app/village/?name=민지&s=ig&v=p1.x")).toBe("https://x.app/village/?s=ig");
    expect(analyticsUrl("not a url#v=1?x=2")).toBe("not a url");
    expect(scrubEvent({ type: "pageview", url: "https://x.app/village#v=p1.abc" })).toEqual({ type: "pageview", url: "https://x.app/village" });
  });
  it("공유 링크는 ?s=share 표시를 달고 마을 데이터는 # 뒤에만 둔다 — 받는 쪽 토큰 읽기는 그대로", () => {
    const url = shareUrl("https://x.app", "p1.abc");
    expect(url).toBe("https://x.app/village?s=share#v=p1.abc");
    expect(shareTokenFromHash(new URL(url).hash)?.token).toBe("p1.abc");
  });
  it("진입점은 배포판에서만 켜고(개발 모드 디버그 스크립트는 외부 주소), 스크립트·전송 주소는 같은 출처라 CSP 를 안 고친다", () => {
    expect(read("./main.tsx")).toContain("startAnalytics()");
    const src = read("./analytics.ts");
    expect(src).toContain("import.meta.env.PROD");
    expect(src).toContain("beforeSend: scrubEvent");
    expect(src).not.toMatch(/https?:\/\//);
    const pkg = JSON.parse(read("../../package.json")) as { dependencies: Record<string, string> };
    expect(pkg.dependencies["@vercel/analytics"]).toBeTruthy();
  });
});
