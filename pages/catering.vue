<script setup lang="ts">
// ============================================================================
// Catering / B2B — enterprise-grade catering page for corporate events,
// private functions, and group dining.
// ============================================================================
import { useLocale } from '~/composables/useLocale.ts'

const _locale = useLocale()

const _tiers = [
  {
    emoji: '🏢',
    titleKey: 'catering.tierCorporateTitle' as const,
    descKey: 'catering.tierCorporateDesc' as const,
    featuresKey: 'catering.tierCorporateFeatures' as const,
  },
  {
    emoji: '🎉',
    titleKey: 'catering.tierEventTitle' as const,
    descKey: 'catering.tierEventDesc' as const,
    featuresKey: 'catering.tierEventFeatures' as const,
  },
  {
    emoji: '🍱',
    titleKey: 'catering.tierOfficeTitle' as const,
    descKey: 'catering.tierOfficeDesc' as const,
    featuresKey: 'catering.tierOfficeFeatures' as const,
  },
]

const _steps = [
  { num: '1', titleKey: 'catering.step1Title' as const, descKey: 'catering.step1Desc' as const },
  { num: '2', titleKey: 'catering.step2Title' as const, descKey: 'catering.step2Desc' as const },
  { num: '3', titleKey: 'catering.step3Title' as const, descKey: 'catering.step3Desc' as const },
  { num: '4', titleKey: 'catering.step4Title' as const, descKey: 'catering.step4Desc' as const },
]
</script>

<template>
  <div class="max-w-5xl mx-auto px-6 py-8 md:py-12">
    <!-- Hero -->
    <header class="text-center mb-10">
      <p class="text-xs uppercase tracking-widest text-fulala-red mb-2">{{ locale.t("catering.eyebrow") }}</p>
      <h1 class="text-4xl md:text-5xl mb-3 text-ink-black">
        {{ locale.t("catering.title") }}
      </h1>
      <p class="text-base md:text-lg text-soy-brown/70 max-w-2xl mx-auto">
        {{ locale.t("catering.subtitle") }}
      </p>
    </header>

    <!-- Service tiers -->
    <div class="grid md:grid-cols-3 gap-5 mb-12">
      <div
        v-for="tier in tiers"
        :key="tier.titleKey"
        class="p-6 rounded-xl border border-border bg-white flex flex-col"
      >
        <span class="text-3xl mb-3">{{ tier.emoji }}</span>
        <h3 class="text-lg font-semibold text-ink-black mb-1">{{ locale.t(tier.titleKey) }}</h3>
        <p class="text-sm text-soy-brown/70 mb-4">{{ locale.t(tier.descKey) }}</p>
        <p class="text-xs text-soy-brown/50 leading-relaxed">{{ locale.t(tier.featuresKey) }}</p>
      </div>
    </div>

    <!-- How it works -->
    <div class="mb-12">
      <h2 class="text-2xl md:text-3xl text-center mb-6 text-ink-black">{{ locale.t("catering.howTitle") }}</h2>
      <div class="grid sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div
          v-for="step in steps"
          :key="step.num"
          class="p-4 rounded-xl bg-tiger-orange/10 border border-tiger-orange/20 text-center"
        >
          <div class="w-8 h-8 rounded-full bg-fulala-red text-white text-sm font-bold flex items-center justify-center mx-auto mb-2">
            {{ step.num }}
          </div>
          <h4 class="text-sm font-semibold text-ink-black mb-1">{{ locale.t(step.titleKey) }}</h4>
          <p class="text-xs text-soy-brown/60">{{ locale.t(step.descKey) }}</p>
        </div>
      </div>
    </div>

    <!-- CTA -->
    <div class="text-center p-8 rounded-xl bg-fulala-red/5 border border-fulala-red/20">
      <h3 class="text-2xl mb-2 text-ink-black">{{ locale.t("catering.ctaTitle") }}</h3>
      <p class="text-sm text-soy-brown/70 mb-5 max-w-xl mx-auto">{{ locale.t("catering.ctaDesc") }}</p>
      <div class="flex flex-wrap justify-center gap-3">
        <a href="mailto:hello@fulala.cz?subject=Catering%20Enquiry" class="btn-primary px-6 py-2.5 no-underline">{{ locale.t("catering.ctaEmail") }}</a>
        <NuxtLink to="/contact" class="btn-secondary px-6 py-2.5 no-underline">{{ locale.t("catering.ctaContact") }}</NuxtLink>
      </div>
    </div>
  </div>
</template>
