// Supabase 세션 ↔ userStore/diaryStore 브리지.
// 로그인/세션 복원 시 프로필을 userStore에 채우고 DB 일기를 불러온다.
// 세션이 없으면 익명 로그인을 걸어 "숨은 로그인" 상태로 만들고(데모/심사용),
// 익명 방문자의 첫 진입에는 템플릿 우주(일기·기억)를 시드한다.
// Supabase 미설정이면 아무것도 안 함(목업 모드 유지).
import { useEffect } from "react";
import { ensureAnonymousSession, getSession, onAuthChange } from "@/services/auth";
import { seedDemoUniverseIfNeeded } from "@/services/demoSeed";
import { getProfile, saveProgress } from "@/services/profileApi";
import { hydrateFromCloud, watchCloudSync } from "@/services/cloudSync";
import { useUserStore } from "@/store/userStore";
import { useDiaryStore } from "@/store/diaryStore";
import { isSupabaseConfigured } from "@/lib/supabase";
import { START_LEVEL } from "@/lib/level";
import { clearLocalUserData, getLastUid, setLastUid } from "@/store/session";
import type { User } from "@supabase/supabase-js";

/** 계정·서버 없이 혼자 도는 페이지 — 처음 이 주소로 들어오면 익명 로그인도 걸지 않는다
 *  (관계 마을: 대화는 기기 밖으로 안 나가고, 바이럴 방문자마다 익명 계정이 쌓이지 않게) */
const STANDALONE = ["/village"];

/** 라우터처럼 %인코딩을 풀어서 본다 (/vill%61ge 로도 마을이 열리므로) */
function decodedPath(): string {
  try {
    return decodeURIComponent(window.location.pathname);
  } catch {
    return window.location.pathname;
  }
}

export function AuthBootstrap() {
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const path = decodedPath();
    if (STANDALONE.some((p) => path.startsWith(p))) return;
    let active = true;
    let unsubProgress: (() => void) | null = null;
    let unsubCloud: (() => void) | null = null;
    let timer: number | null = null;

    // 성장 상태가 바뀌면 DB에 반영 (연타 방지를 위해 짧게 디바운스).
    const watchProgress = () => {
      unsubProgress?.();
      unsubProgress = useUserStore.subscribe((s) => {
        if (!s.loggedIn) return;
        if (timer) window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          void saveProgress({
            level: s.level,
            level_exp: s.levelExp,
            streak: s.streak,
            last_check_in: s.lastCheckIn,
            stardust: s.stardust,
            mileage_earned: s.mileageEarned,
            discount_won: s.discountWon,
            mileage_use: s.mileageUse,
            plan: s.plan,
          }).catch(() => {
            /* 0009 마이그레이션 전이면 컬럼이 없어 실패 — 조용히 무시 */
          });
        }, 800);
      });
    };

    // 이 세션에서 이미 하이드레이트한 사용자. Supabase 는 탭 포커스/토큰 갱신 때마다
    // SIGNED_IN 을 다시 쏘는데, 그때마다 DB 값으로 스토어를 덮어쓰면 아직 DB 에
    // 안 밀린 변경(출석·레벨 등, 디바운스 대기 중)이 되돌아간다. 같은 uid 면 건너뛴다.
    let hydratedUid: string | null = null;

    const hydrate = async (user: User) => {
      if (hydratedUid === user.id) return;
      hydratedUid = user.id;
      // 계정이 바뀌었으면 이전 사용자의 로컬 흔적(일기·레벨·행성·퀘스트)부터 지운다.
      if (getLastUid() !== user.id) clearLocalUserData();
      setLastUid(user.id);

      // 익명(데모) 방문자의 첫 진입: 프로필·일기·기억 시드. 프로필을 읽기 전에 끝나야 한다.
      if (user.is_anonymous) {
        await seedDemoUniverseIfNeeded().catch(() => false);
        if (!active) return;
      }

      try {
        const p = await getProfile();
        if (!active || !p) return;
        // level_exp 컬럼이 있어야 0009 이후 스키마. 그 전 행의 level/stardust는
        // 목업 기본값(7/132)이라 신뢰하지 않고 로컬 상태를 유지한다.
        const migrated = p.level_exp !== undefined && p.level_exp !== null;
        useUserStore.getState().hydrate({
          loggedIn: true,
          name: p.nickname ?? "user",
          email: p.email ?? "",
          planetColor: p.planet_color,
          planetName: p.planet_name ?? `${p.nickname ?? "나"}의 행성`,
          ...(migrated
            ? {
                level: p.level ?? START_LEVEL,
                levelExp: p.level_exp ?? 0,
                streak: p.streak ?? 0,
                // 0015 이전 DB엔 컬럼이 없어 undefined → 로컬 값 유지
                ...(p.last_check_in !== undefined ? { lastCheckIn: p.last_check_in } : {}),
                stardust: p.stardust ?? 0,
                mileageEarned: p.mileage_earned ?? 0,
                discountWon: p.discount_won ?? 0,
                mileageUse: p.mileage_use ?? "level",
                plan: p.plan ?? "free",
              }
            : {}),
        });
        watchProgress(); // 하이드레이트 이후부터 write-back 시작
      } catch {
        /* 프로필 조회 실패 — 일기 로딩은 아래에서 계속 진행 */
      }
      // 앱 상태 전반(아이템·행성·퀘스트·사용량·친구·알림·설정) 복원 후 write-back 시작.
      // 실패해도(0013/0014 미적용, 오프라인) 로컬 상태로 계속 동작한다.
      if (active) {
        await hydrateFromCloud().catch(() => undefined);
        if (active) {
          unsubCloud?.();
          unsubCloud = watchCloudSync();
        }
      }

      // 프로필 조회 성공 여부와 무관하게 "내 일기"로 교체한다.
      // (여기서 건너뛰면 화면에 이전 사용자 목록이 남는다)
      if (active) await useDiaryStore.getState().loadFromDb();
    };

    getSession().then((s) => {
      if (s?.user) {
        hydrate(s.user);
        return;
      }
      // 세션이 없으면 익명 로그인 → onAuthChange(SIGNED_IN) 이 hydrate 를 이어받는다.
      ensureAnonymousSession().catch((e) => {
        console.warn("[auth] 익명 로그인 실패 — 목업 모드로 계속:", (e as Error)?.message);
      });
    });

    const unsub = onAuthChange((user) => {
      if (user) hydrate(user);
      else {
        hydratedUid = null;
        unsubProgress?.();
        unsubProgress = null;
        unsubCloud?.();
        unsubCloud = null;
        useUserStore.getState().logout();
        // 세션이 끊긴 순간 화면에 남은 개인 데이터도 함께 정리.
        // (로그인 이력이 있을 때만 — 최초 방문의 INITIAL_SESSION(null)까지 지우지 않도록)
        if (getLastUid()) {
          clearLocalUserData();
          setLastUid(null);
        }
      }
    });

    return () => {
      active = false;
      if (timer) window.clearTimeout(timer);
      unsubProgress?.();
      unsubCloud?.();
      unsub();
    };
  }, []);

  return null;
}
