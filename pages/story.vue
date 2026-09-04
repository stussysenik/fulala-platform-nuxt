<script setup lang="ts">
// ============================================================================
// Our Story (fulala.cz/story) — scannable 2x2 card grid + CTA, one viewport.
// Faithful port of apps/web-site/src/routes/story/+page.svelte.
// ============================================================================
import { useLocale } from '~/composables/useLocale.ts'

const _locale = useLocale()

const _sections = [
  { emoji: '🥟', titleKey: 'story.introTitle' as const, contentKey: 'story.introContent' as const },
  {
    emoji: '🏠',
    titleKey: 'story.originTitle' as const,
    contentKey: 'story.originContent' as const,
  },
  {
    emoji: '🐯',
    titleKey: 'story.mascotTitle' as const,
    contentKey: 'story.mascotContent' as const,
  },
  {
    emoji: '❤️',
    titleKey: 'story.valuesTitle' as const,
    contentKey: 'story.valuesContent' as const,
  },
]
</script>

<template>
  <div class="max-w-5xl mx-auto px-6 py-8 md:py-12">
    <!-- Header -->
    <header class="text-center mb-8">
      <h1 class="text-4xl md:text-5xl mb-2 text-fulala-red">
        {{ locale.t("story.title") }}
      </h1>
      <p class="text-sm text-soy-brown/70">
        {{ locale.t("story.subtitle") }}
      </p>
    </header>

    <!-- Story cards: 2x2 grid -->
    <div class="grid md:grid-cols-2 gap-4 mb-8">
      <div
        v-for="s in sections"
        :key="s.titleKey"
        class="p-5 rounded-xl bg-tiger-orange/15 border border-tiger-orange/30"
      >
        <div class="flex items-center gap-2 mb-2">
          <span class="text-xl">{{ s.emoji }}</span>
          <h2 class="text-lg font-semibold text-ink-black">
            {{ locale.t(s.titleKey) }}
          </h2>
        </div>
        <p class="text-sm leading-relaxed text-soy-brown/80">
          {{ locale.t(s.contentKey) }}
        </p>
      </div>
    </div>

    <!-- CTA -->
    <div class="text-center p-5 rounded-xl bg-tiger-orange/20 border border-tiger-orange/40">
      <h3 class="text-xl mb-1 text-ink-black">{{ locale.t("story.ctaTitle") }}</h3>
      <p class="text-sm mb-4 text-soy-brown/70">{{ locale.t("story.ctaContent") }}</p>
      <div class="flex flex-wrap justify-center gap-3">
        <NuxtLink to="/menu" class="btn-primary px-6 py-2.5 no-underline">{{ locale.t("home.viewMenu") }}</NuxtLink>
        <NuxtLink to="/contact" class="btn-secondary px-6 py-2.5 no-underline">{{ locale.t("contact.title") }}</NuxtLink>
      </div>
    </div>
  </div>
</template>
