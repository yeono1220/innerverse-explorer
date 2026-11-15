import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { EMO7 } from "@/glass-momo/constants";
import { analyzeLocal } from "@/lib/diaryAnalyze";
import { buildSpecimen, getSpecimen } from "./build";
import { extractFeatures } from "./features";
import { MOTIFS, detectMotifs } from "./motifs";
import { normalizeRecipe, recipeFromEntry, recipeKey } from "./recipe";
import { SAMPLE_DIARIES, randomDiary } from "./samples";
import { MOTIF_IDS, type DiaryLike, type SpecimenRecipe } from "./types";

/** 지오메트리 지문: 정점 수 + 좌표 합 (모양이 같으면 같다) */
function signature(r: SpecimenRecipe): string {
  const b = buildSpecimen(r);
  const pos = b.solid.getAttribute("position");
  let s = 0;
  for (let i = 0; i < pos.count * 3; i += 7) s += (pos.array as Float32Array)[i];
  return `${pos.count}:${s.toFixed(3)}:${b.glow?.getAttribute("position").count ?? 0}`;
}

function seeded(n: number) {
  let x = n;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

describe("일기 → 설계도", () => {
  it("같은 일기는 항상 같은 설계도·같은 모양", () => {
    const d = SAMPLE_DIARIES[0];
    expect(recipeFromEntry(d)).toEqual(recipeFromEntry(d));
    expect(signature(recipeFromEntry(d))).toBe(signature(recipeFromEntry(d)));
  });

  it("variant 를 바꾸면 같은 일기의 다른 버전이 나온다", () => {
    const d = SAMPLE_DIARIES[2];
    const a = recipeFromEntry(d, { variant: 0 });
    const b = recipeFromEntry(d, { variant: 1 });
    expect(a.archetype).toBe(b.archetype); // 감정 언어(형태 계열)는 유지
    expect(signature(a)).not.toBe(signature(b));
  });

  it("대표 감정이 형태 계열을, 두 번째 감정이 보조 장식을 정한다", () => {
    for (const d of SAMPLE_DIARIES) {
      const r = recipeFromEntry(d);
      const f = extractFeatures(d);
      expect(r.archetype).toBe(f.primary);
      expect(r.accent).toBe(f.secondary);
    }
    const archetypes = new Set(SAMPLE_DIARIES.map((d) => recipeFromEntry(d).archetype));
    expect(archetypes.size).toBe(EMO7.length); // 예시만으로 7계열 전부
  });

  it("감정 비율이 다르면 같은 계열이어도 치수가 달라진다", () => {
    const calmish: DiaryLike = { id: "x", emotions: [{ label: "기쁨", pct: 51 }, { label: "차분", pct: 49 }] };
    const sadish: DiaryLike = { id: "x", emotions: [{ label: "기쁨", pct: 51 }, { label: "슬픔", pct: 49 }] };
    const a = recipeFromEntry(calmish);
    const b = recipeFromEntry(sadish);
    expect(a.archetype).toBe("joy");
    expect(b.archetype).toBe("joy");
    expect(b.params.droop).toBeGreaterThan(a.params.droop); // 슬픔이 섞이면 가지가 처진다
    expect(a.params.spread).toBeGreaterThan(b.params.spread); // 차분이 섞이면 넓게 안정적
  });

  it("다양성: 무작위 일기 60편 → 거의 전부 다른 모양", () => {
    const rand = seeded(42);
    const sigs = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const body = randomDiary(rand);
      const a = analyzeLocal(body);
      sigs.add(signature(recipeFromEntry({ id: `r${i}`, body, emotions: a.emotions, keywords: a.keywords, primary: a.primary })));
    }
    expect(sigs.size).toBeGreaterThanOrEqual(58);
  });

  it("크기는 행성 배치에 안전한 범위 (높이 ≤ 1.6, 반경 ≤ 0.95), NaN 없음", () => {
    const rand = seeded(7);
    const diaries: DiaryLike[] = [...SAMPLE_DIARIES];
    for (let i = 0; i < 40; i++) {
      const body = randomDiary(rand);
      const a = analyzeLocal(body);
      diaries.push({ id: `b${i}`, body, emotions: a.emotions, keywords: a.keywords, primary: a.primary, audioSec: i % 5 === 0 ? 30 : 0 });
    }
    for (const d of diaries) {
      for (const base of [true, false]) {
        const b = buildSpecimen(recipeFromEntry(d, { base }));
        const box = new THREE.Box3();
        box.union(b.solid.boundingBox!);
        if (b.glow) box.union(b.glow.boundingBox!);
        expect(Number.isFinite(box.max.y)).toBe(true);
        expect(box.max.y).toBeLessThanOrEqual(1.6);
        expect(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z)).toBeLessThanOrEqual(0.95);
        expect(box.min.y).toBeGreaterThanOrEqual(base ? -0.16 : -0.08);
        const pos = b.solid.getAttribute("position").array as Float32Array;
        expect(pos.every((v) => Number.isFinite(v))).toBe(true);
      }
    }
  });

  it("모든 소품이 단독으로도 만들어진다", () => {
    for (const id of MOTIF_IDS) {
      const r = normalizeRecipe({ v: 1, seed: 3, archetype: "calm", accent: null, params: {}, palette: {}, motifs: [id], base: false })!;
      const b = buildSpecimen(r);
      expect(b.primitives).toBeGreaterThan(5);
    }
    expect(new Set(MOTIFS.map((m) => m.id))).toEqual(new Set(MOTIF_IDS));
  });

  it("캐시: 같은 설계도는 같은 지오메트리 객체", () => {
    const r = recipeFromEntry(SAMPLE_DIARIES[5]);
    expect(getSpecimen(r)).toBe(getSpecimen(JSON.parse(JSON.stringify(r))));
  });
});

describe("소품 찾기", () => {
  it("문장 속 단어로 소품을 찾는다", () => {
    const ids = detectMotifs("비가 와서 우산을 쓰고 카페에 갔다").map((h) => h.id);
    expect(ids).toContain("umbrella");
    expect(ids).toContain("coffee");
  });

  it("헷갈리는 단어는 걸리지 않는다", () => {
    const ids = detectMotifs("집중이 안 됐다. 특별한 일은 없었고 별로였다. 책임감이 무겁다.").map((h) => h.id);
    expect(ids).not.toContain("house"); // 집중 ≠ 집
    expect(ids).not.toContain("star"); // 특별·별로 ≠ 별
    expect(ids).not.toContain("books"); // 책임 ≠ 책
    const ids2 = detectMotifs("우산을 들고 산책을 했다. 이별이 아프다. 점심은 돈가스, 몸무게가 2킬로 늘었다.").map((h) => h.id);
    expect(ids2).toContain("umbrella");
    expect(ids2).toContain("bench");
    expect(ids2).not.toContain("mountain"); // 우산을 ≠ 산을
    expect(ids2).not.toContain("books"); // 산책을 ≠ 책을
    expect(ids2).not.toContain("star"); // 이별이 ≠ 별이
    expect(ids2).not.toContain("coins"); // 돈가스 ≠ 돈
    expect(ids2).not.toContain("flag"); // 2킬로(그램) ≠ 달리기
    expect(detectMotifs("등산하고 산에 올랐다").map((h) => h.id)).toContain("mountain");
  });

  it("땅 소품 2 + 하늘 소품 1 까지, 음성 기록이면 마이크", () => {
    const r = recipeFromEntry({ id: "m", body: "새벽에 카페에서 친구랑 통화하며 케이크를 먹었다", emotions: [{ label: "기쁨", pct: 80 }] });
    expect(r.motifs.length).toBeLessThanOrEqual(3);
    expect(r.motifs).toContain("moon");
    const v = recipeFromEntry({ id: "v", body: "", audioSec: 20, emotions: [{ label: "차분", pct: 100 }] });
    expect(v.motifs).toContain("voice");
  });
});

describe("설계도 검증 (LLM·저장본 대비)", () => {
  it("형식이 틀리면 null", () => {
    expect(normalizeRecipe(null)).toBeNull();
    expect(normalizeRecipe({ v: 2, archetype: "joy" })).toBeNull();
    expect(normalizeRecipe({ v: 1, archetype: "unicorn" })).toBeNull();
  });

  it("범위 밖 값은 자르고 모르는 소품·잘못된 색은 버린다", () => {
    const r = normalizeRecipe({
      v: 1, seed: -5, archetype: "love", accent: "sad",
      params: { size: 9, height: -3, bloom: 2 },
      palette: { main: "red", accent: "#ABCDEF" },
      motifs: ["cat", "dragon", "cat", "pond", "moon", "sun"],
    })!;
    expect(r.params.size).toBe(1.4);
    expect(r.params.height).toBe(0);
    expect(r.params.bloom).toBe(1);
    expect(r.palette.main).toMatch(/^#[0-9a-f]{6}$/);
    expect(r.palette.accent).toBe("#abcdef");
    expect(r.motifs).toEqual(["cat", "pond", "moon"]);
    expect(r.seed).toBe(5);
    expect(recipeKey(r)).toBe(recipeKey(normalizeRecipe(JSON.parse(JSON.stringify(r)))!));
  });
});

describe("검토에서 나온 오인식 회귀 방지", () => {
  const ids = (t: string) => detectMotifs(t).map((h) => h.id);

  it("다른 단어 속에 낀 경우는 소품이 아니다", () => {
    const cases: Array<[string, string]> = [
      ["고민할 필요가 없었다", "dumbbell"],
      ["발표 PPT를 만들었다", "dumbbell"],
      ["발표 준비가 덜 됐다", "umbrella"],
      ["교통비가 올랐다", "umbrella"],
      ["부산에 갔다", "mountain"],
      ["계산을 했다", "mountain"],
      ["용산에서 만났다", "mountain"],
      ["친구에게 전화를 걸었다", "bench"],
      ["먼저 말을 걸었다", "bench"],
      ["마음먹었다", "bowl"],
      ["가슴이 뛰었다", "flag"],
      ["딥러닝 공부를 했다", "flag"],
      ["보리차를 마셨다", "cat"],
      ["첫눈에 반했다", "snowman"],
      ["작별을 했다", "star"],
      ["차별을 느꼈다", "star"],
      ["대책이 없다", "books"],
      ["자책을 했다", "books"],
      ["모집에 지원했다", "house"],
      ["정리정돈을 했다", "coins"],
      ["동기가 안 생긴다", "friends"],
    ];
    for (const [text, id] of cases) expect(ids(text), `${text} → ${id}`).not.toContain(id);
  });

  it("제대로 된 쓰임은 여전히 잡는다", () => {
    const cases: Array<[string, string]> = [
      ["한강을 따라 걸었다", "bench"],
      ["아침에 요가를 했다", "dumbbell"],
      ["PT 받고 왔다", "dumbbell"],
      ["비가 와서 우산을 썼다", "umbrella"],
      ["산에 올랐다", "mountain"],
      ["용돈을 받았다", "coins"],
      ["동기들이랑 밥을 먹었다", "friends"],
      ["보리가 무릎에 앉았다", "cat"],
      ["첫눈이 왔다", "snowman"],
      ["별이 쏟아졌다", "star"],
      ["책을 읽었다", "books"],
      ["오늘 5km 달렸다", "flag"],
    ];
    for (const [text, id] of cases) expect(ids(text), `${text} → ${id}`).toContain(id);
  });

  it("트리거에는 앞 공백·문장부호가 붙지 않는다", () => {
    expect(detectMotifs("(산에 갔다)")[0].trigger).toBe("산에");
  });

  it("lookbehind 정규식 금지 (Safari 16.4 미만에서 앱이 안 뜸)", () => {
    for (const m of MOTIFS) if (m.pattern) expect(m.pattern.source, m.id).not.toMatch(/\(\?<[=!]/);
  });

  it("잘못된 설계도는 빈 모형, 정규화가 같으면 같은 모형", () => {
    expect(getSpecimen({ v: 9 } as unknown as SpecimenRecipe).primitives).toBe(0);
    const r = recipeFromEntry(SAMPLE_DIARIES[1]);
    expect(getSpecimen({ ...r, seed: -r.seed })).toBe(getSpecimen(r));
  });
});
