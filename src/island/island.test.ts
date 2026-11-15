import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { PLAZA_RADIUS, growthStageFromDays, islandLayout, islandRadius, localDate, plotAt, recordedDays } from "./layout";
import { buildIsland } from "./terrain";

describe("섬 배치 (해바라기 나선)", () => {
  it("표본끼리 겹치지 않고, 가운데 광장은 비우고, 섬 안에 들어간다", () => {
    for (const n of [1, 5, 16, 60, 150]) {
      const plots = islandLayout(n);
      const R = islandRadius(n);
      let minGap = Infinity;
      for (let i = 0; i < n; i++) {
        expect(plots[i].r).toBeGreaterThanOrEqual(PLAZA_RADIUS - 1e-9);
        expect(plots[i].r).toBeLessThanOrEqual(R - 0.8);
        for (let j = i + 1; j < n; j++) minGap = Math.min(minGap, Math.hypot(plots[i].x - plots[j].x, plots[i].z - plots[j].z));
      }
      if (n > 1) expect(minGap).toBeGreaterThanOrEqual(0.9);
    }
  });

  it("새 일기가 생겨도 기존 자리는 움직이지 않는다 (새 표본은 가장자리에)", () => {
    const a = islandLayout(10);
    const b = islandLayout(11);
    expect(b.slice(0, 10)).toEqual(a);
    expect(plotAt(10).r).toBeGreaterThan(Math.max(...a.map((p) => p.r)));
  });

  it("기록이 쌓일수록 섬이 넓어진다", () => {
    let prev = 0;
    for (const n of [1, 10, 30, 100]) {
      const R = islandRadius(n);
      expect(R).toBeGreaterThanOrEqual(prev);
      prev = R;
    }
    expect(islandRadius(100)).toBeGreaterThan(islandRadius(10));
  });
});

describe("모모 성장 (누적 기록일, 하락 없음)", () => {
  it("1·2·3·5·7·10·14일에 한 단계씩", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 13, 14, 99].map(growthStageFromDays)).toEqual([1, 1, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7]);
  });

  it("같은 날 여러 편은 하루로 센다", () => {
    expect(recordedDays(["2026-11-01", "2026-11-01", "2026-11-02T09:00:00", ""])).toBe(2);
  });

  it("로컬 날짜", () => {
    expect(localDate(0, new Date(2026, 10, 10, 0, 30))).toBe("2026-11-10");
    expect(localDate(-1, new Date(2026, 10, 1, 8))).toBe("2026-10-31");
  });
});

describe("섬 지형", () => {
  it("윗면은 y=0, 반지름 안, 밑동은 아래로, NaN 없음", () => {
    const n = 16;
    const plots = islandLayout(n).map((p, i) => ({ x: p.x, z: p.z, ground: "#7aa865", fresh: i === n - 1 }));
    const R = islandRadius(n);
    const built = buildIsland(R, 7, plots);
    const box = new THREE.Box3().union(built.solid.boundingBox!);
    expect(box.max.x).toBeLessThanOrEqual(R * 1.1);
    expect(box.min.y).toBeLessThan(-1);
    expect(box.max.y).toBeLessThan(1.2); // 관측소 깃발 꼭대기
    const pos = built.solid.getAttribute("position").array as Float32Array;
    expect(pos.every((v) => Number.isFinite(v))).toBe(true);
    expect(built.glow).not.toBeNull();
  });
});
