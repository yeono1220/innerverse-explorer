// 대화 → 마을 한 벌 (모델 + 집 자리 + 길). 페이지·광고 시안·테스트가 같이 쓴다.
import { analyzeChat, type VillageModel } from "./analyze";
import { choosePaths, villageLayout, type P2, type PathSpec } from "./layout";
import { parseKakao, type ChatMsg } from "./parse";
import { buildQuotes, type QuoteBank } from "./quotes";
import { sampleChatText } from "./sample";
import type { SharedVillage } from "./share";

export interface BuiltVillage {
  model: VillageModel;
  positions: P2[];
  paths: PathSpec[];
  realNames: string[];
  /** 실제로 한 말 (이 기기에서 만든 마을만, 공유 링크로 받은 마을엔 없음) */
  quotes?: QuoteBank;
}

export function buildVillage(messages: ChatMsg[], title: string | null): BuiltVillage {
  const model = analyzeChat(messages, { title });
  const positions = villageLayout(model.residents.length, model.bonds, model.seed);
  return { model, positions, paths: choosePaths(model.residents.length, model.bonds, positions), realNames: model.residents.map((r) => r.name), quotes: buildQuotes(messages, model) };
}

export function fromShared(s: SharedVillage): BuiltVillage {
  return { model: s.model, positions: s.positions, paths: choosePaths(s.model.residents.length, s.model.bonds, s.positions), realNames: s.model.residents.map((r) => r.name) };
}

let sampleCache: BuiltVillage | null = null;
/** 가상의 예시 단톡방으로 지은 마을 (한 번만 계산) */
export function sampleVillage(): BuiltVillage {
  if (!sampleCache) {
    const p = parseKakao(sampleChatText());
    sampleCache = buildVillage(p.messages, p.title);
  }
  return sampleCache;
}
