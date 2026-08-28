<script setup lang="ts">
// Root shell — header, locale switch, game badge, routes.
import { useGame } from "~/composables/useGame.ts";
import { useLocale } from "~/composables/useLocale.ts";

const game = useGame();
const locale = useLocale();

// Initialize guest profile on client
onMounted(() => game.initProfile());

const localeLabels: Record<string, string> = { en: "EN", cs: "CS", zh: "中文" };
</script>

<template>
  <div class="min-h-screen flex flex-col" style="background: var(--color-bg); color: var(--color-text);">
    <!-- Top bar -->
    <header class="sticky top-0 z-40 backdrop-blur-md border-b" style="border-color: var(--color-border); background: color-mix(in srgb, var(--color-bg) 80%, transparent);">
      <div class="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
        <NuxtLink to="/" class="flex items-center gap-2 no-underline" style="color: var(--color-text);">
          <span class="text-2xl">🍜</span>
          <span class="font-serif text-xl font-bold tracking-tight">Fulala</span>
        </NuxtLink>
        <nav class="flex items-center gap-3">
          <NuxtLink to="/admin" class="text-sm px-3 py-1.5 rounded-full border" style="border-color: var(--color-border); color: var(--color-text-muted);">Admin</NuxtLink>
          <!-- Locale switch -->
          <div class="flex rounded-full overflow-hidden border" style="border-color: var(--color-border);">
            <button
              v-for="l in ['en', 'cs', 'zh'] as const"
              :key="l"
              class="px-2 py-1 text-xs border-none cursor-pointer"
              :style="{ background: locale.locale.value === l ? 'var(--color-accent)' : 'transparent', color: locale.locale.value === l ? '#000' : 'var(--color-text-muted)' }"
              @click="locale.setLocale(l)"
            >
              {{ localeLabels[l] }}
            </button>
          </div>
          <!-- Game badge -->
          <div v-if="game.profile.value" class="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono" style="background: var(--color-surface); color: var(--color-accent);">
            <span>⚡</span>
            <span>Lv{{ game.profile.value.level }}</span>
            <span style="color: var(--color-text-muted);">·</span>
            <span>{{ game.profile.value.xp % 100 }}/100</span>
          </div>
        </nav>
      </div>
    </header>

    <!-- Routes -->
    <main class="flex-1">
      <NuxtPage />
    </main>
  </div>
</template>
