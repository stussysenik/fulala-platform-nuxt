<script setup lang="ts">
// Game toasts — floating level-up / achievement notifications.
import { useGame } from "~/composables/useGame.ts";

const game = useGame();
</script>

<template>
  <div class="fixed top-20 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
    <div
      v-for="toast in game.toasts.value"
      :key="toast.id"
      class="animate-pop pointer-events-auto rounded-xl px-4 py-3 flex items-center gap-3 shadow-lg"
      style="background: var(--color-surface); border: 1px solid var(--color-accent); box-shadow: var(--shadow-glow); color: var(--color-text);"
    >
      <span class="text-2xl">{{ toast.icon }}</span>
      <div>
        <div class="text-xs font-semibold" style="color: var(--color-accent);">
          {{ toast.kind === "level_up" ? "LEVEL UP!" : "Achievement!" }}
        </div>
        <div class="text-sm font-semibold">{{ toast.title }}</div>
      </div>
    </div>
  </div>
</template>
