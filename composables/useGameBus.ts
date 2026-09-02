// ============================================================================
// useGameBus — the actor interaction event bus.
// ============================================================================
// Every action an actor takes flows through here. The bus:
//   1. Records the interaction (who did what to whom)
//   2. Evaluates XP / achievements
//   3. Emits toasts for level-ups and unlocks
//   4. Tracks the interaction chain (for analytics + game narrative)
//
// This is how "humans and all actors in the game mechanics act together" —
// every actor's action is a visible event that ripples through the system.
// ============================================================================

import type { ActorRole, Interaction, InteractionAction, InteractionOutcome } from "~/utils/actor.ts";

interface GameToast {
  id: number;
  kind: "xp" | "level_up" | "achievement" | "interaction";
  title: string;
  message: string;
  icon: string;
}

// Singleton state (module-level, shared across all composable callers)
const toasts = ref<GameToast[]>([]);
const interactions = ref<Interaction[]>([]);
const xp = ref(0);
const level = ref(1);
let toastSeq = 0;
let listeners: Array<(i: Interaction) => void> = [];

// XP curve: each level needs progressively more XP
function xpForLevel(lvl: number): number {
  return Math.floor(100 * Math.pow(1.5, lvl - 1));
}

export function useGameBus() {
  function emit(
    actorId: string,
    actorRole: ActorRole,
    action: InteractionAction,
    targetId: string,
    storeId: string,
    outcome?: Partial<InteractionOutcome>,
  ): Interaction {
    const interaction: Interaction = {
      id: `ix-${crypto.randomUUID().slice(0, 8)}`,
      actorId,
      actorRole,
      action,
      targetId,
      storeId,
      at: Date.now(),
      outcome: { success: true, ...outcome },
    };

    interactions.value.push(interaction);

    // Evaluate XP
    if (outcome?.xpDelta) {
      xp.value += outcome.xpDelta;
      const newLevel = Math.floor(xp.value / 100) + 1;
      if (newLevel > level.value) {
        level.value = newLevel;
        pushToast("level_up", "Level up!", `You reached level ${newLevel}`, "⚡");
      } else {
        pushToast("xp", `+${outcome.xpDelta} XP`, action.replace(/_/g, " "), "✨");
      }
    }

    // Notify listeners (for real-time UI updates)
    listeners.forEach((fn) => fn(interaction));

    return interaction;
  }

  function pushToast(kind: GameToast["kind"], title: string, message: string, icon: string) {
    const id = ++toastSeq;
    toasts.value.push({ id, kind, title, message, icon });
    setTimeout(() => dismissToast(id), 3500);
  }

  function dismissToast(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  function onInteraction(fn: (i: Interaction) => void) {
    listeners.push(fn);
    return () => { listeners = listeners.filter((l) => l !== fn); };
  }

  return {
    toasts: computed(() => toasts.value),
    interactions: computed(() => interactions.value),
    xp: computed(() => xp.value),
    level: computed(() => level.value),
    xpForLevel: computed(() => xpForLevel(level.value)),
    emit,
    pushToast,
    dismissToast,
    onInteraction,
  };
}
