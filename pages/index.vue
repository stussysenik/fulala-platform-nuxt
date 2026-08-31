<script setup lang="ts">
// ============================================================================
// Home — the fulala.cz marketing surface. Single-viewport poster: logo,
// tagline, CTAs, and three proof points compose one frame (no scroll chase).
// Faithful port of apps/web-site/src/routes/+page.svelte.
// ============================================================================
import { useLocale } from "~/composables/useLocale.ts";

const locale = useLocale();

// Reference shows icon + title only — no description line in the proof cards.
const features = [
  { icon: "🥟", titleKey: "home.featureHandmadeTitle" as const },
  { icon: "🔥", titleKey: "home.featureFreshTitle" as const },
  { icon: "❤️", titleKey: "home.featureLoveTitle" as const },
];
</script>

<template>
  <section class="min-h-[calc(100vh-72px)] grid grid-rows-[1fr_auto] gap-6 px-6 py-8 md:py-12">
    <!-- Main composition: centered identity + action -->
    <div class="flex flex-col items-center justify-center text-center">
      <img
        src="/logo-horizontal.jpg"
        alt="FULALA - Fresh Noodles & Dumplings & Snacks"
        class="w-full max-w-xs md:max-w-md lg:max-w-lg mx-auto mb-6"
      />

      <h1 class="text-3xl md:text-5xl lg:text-6xl text-fulala-red text-shadow leading-[0.95] mb-3">
        {{ locale.t("home.heroTagline1") }}<br />
        <span class="text-ink-black">{{ locale.t("home.heroTagline2") }}</span>
      </h1>

      <p class="text-sm md:text-base text-soy-brown/70 max-w-sm mx-auto leading-relaxed mb-6">
        {{ locale.t("home.heroDescription") }}
      </p>

      <div class="flex flex-wrap gap-3 justify-center">
        <NuxtLink to="/menu" class="btn-primary text-base px-6 py-2.5">
          {{ locale.t("home.viewMenu") }}
        </NuxtLink>
        <NuxtLink to="/story" class="btn-secondary px-6 py-2.5">
          {{ locale.t("home.ourStory") }}
        </NuxtLink>
      </div>
    </div>

    <!-- Proof points: three features in a compact row, always visible -->
    <div class="grid grid-cols-3 gap-3 md:gap-4 max-w-2xl mx-auto w-full">
      <div
        v-for="f in features"
        :key="f.titleKey"
        class="text-center p-3 md:p-4 rounded-xl bg-tiger-orange/20 border border-tiger-orange/40"
      >
        <div class="text-2xl md:text-3xl mb-1">{{ f.icon }}</div>
        <h3 class="text-xs md:text-sm font-medium text-ink-black">
          {{ locale.t(f.titleKey) }}
        </h3>
      </div>
    </div>
  </section>
</template>
