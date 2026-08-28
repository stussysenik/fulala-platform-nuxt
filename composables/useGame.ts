// ============================================================================
// Game store — XP, levels, streaks, achievements.
// ============================================================================

import type { GameProfile } from "~/utils/types.ts";
import { ACHIEVEMENTS, levelForXp, xpForOrder, evaluateAchievements } from "~/utils/game.ts";

interface Toast { id: number; kind: "level_up" | "achievement"; title: string; icon: string }

const profile = ref<GameProfile | null>(null);
const toasts = ref<Toast[]>([]);
let toastId = 0;

export function useGame() {
  function initProfile() {
    const now = Date.now();
    profile.value = { id: "guest_anon", kind: "guest", xp: 0, level: 1, streak: 0, ordersPlaced: 0, achievements: [], createdAt: now, updatedAt: now };
  }

  function pushToast(t: Omit<Toast, "id">) {
    const id = ++toastId;
    toasts.value.push({ ...t, id });
    setTimeout(() => dismissToast(id), 3500);
  }

  function dismissToast(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  function awardOrder(lineCount: number, spendTotal: number, categoriesTried: number) {
    if (!profile.value) initProfile();
    const prev = profile.value!;
    const xpDelta = xpForOrder(lineCount);
    const xp = prev.xp + xpDelta;
    const level = levelForXp(xp);
    const next: GameProfile = {
      ...prev, xp, level, streak: prev.streak + 1, ordersPlaced: prev.ordersPlaced + 1, updatedAt: Date.now(),
    };
    profile.value = next;

    if (level > prev.level) pushToast({ kind: "level_up", title: `Level ${level}!`, icon: "⚡" });

    const unlocked = evaluateAchievements(next, {
      type: "order_placed", profileId: next.id, xpDelta, at: Date.now(), spendTotal, categoriesTried,
    });
    for (const a of unlocked) {
      next.achievements = [...next.achievements, a.id];
      pushToast({ kind: "achievement", title: a.name, icon: a.icon });
    }
    profile.value = { ...next };
  }

  return {
    profile: computed(() => profile.value),
    toasts: computed(() => toasts.value),
    initProfile, awardOrder, dismissToast,
    ACHIEVEMENTS,
  };
}
