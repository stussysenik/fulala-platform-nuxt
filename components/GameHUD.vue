<script setup lang="ts">
// Game HUD — level, XP bar, streak, achievement badges.
import { useGame } from "~/composables/useGame.ts";
import { useLocale } from "~/composables/useLocale.ts";

const game = useGame();
const locale = useLocale();
</script>

<template>
  <div
    v-if="game.profile.value"
    class="rounded-2xl p-4 flex items-center gap-4 overflow-hidden relative"
    style="background: linear-gradient(135deg, var(--color-surface) 0%, color-mix(in srgb, var(--color-accent) 8%, var(--color-surface)) 100%); border: 1px solid var(--color-border);"
  >
    <!-- Level badge -->
    <div class="w-14 h-14 rounded-full flex items-center justify-center font-bold text-xl shrink-0" style="background: var(--color-accent); color: #000;">
      {{ game.profile.value.level }}
    </div>

    <div class="flex-1 min-w-0">
      <div class="flex items-center gap-2 mb-1">
        <span class="text-sm font-semibold" style="color: var(--color-text);">
          {{ locale.t("game.level") }} {{ game.profile.value.level }}
        </span>
        <span v-if="game.profile.value.streak > 0" class="text-xs px-2 py-0.5 rounded-full" style="background: var(--color-accent-2); color: #fff;">
          🔥 {{ game.profile.value.streak }} {{ locale.t("game.streak") }}
        </span>
      </div>
      <!-- XP bar -->
      <div class="h-2 rounded-full overflow-hidden" style="background: color-mix(in srgb, var(--color-accent) 20%, transparent);">
        <div class="h-full rounded-full transition-all duration-500" :style="{ width: `${game.profile.value.xp % 100}%`, background: 'var(--color-accent)' }" />
      </div>
      <span class="text-[10px] mt-0.5 block" style="color: var(--color-text-muted);">
        {{ locale.t("game.xp") }}: {{ game.profile.value.xp % 100 }}/100
      </span>
    </div>

    <!-- Achievement badges -->
    <div class="flex gap-1">
      <div
        v-for="a in game.ACHIEVEMENTS.filter((a) => game.profile.value!.achievements.includes(a.id))"
        :key="a.id"
        class="w-9 h-9 rounded-full flex items-center justify-center text-lg"
        style="background: var(--color-surface); border: 1px solid var(--color-accent);"
        :title="a.name"
      >
        {{ a.icon }}
      </div>
    </div>
  </div>
</template>
