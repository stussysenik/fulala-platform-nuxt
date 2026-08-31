<script setup lang="ts">
// ============================================================================
// AllergenLegend — EU 14 allergen key. Faithful port of the reference
// AllergenLegend.svelte. Static data; primary + secondary (CZ/EN) names,
// numbered badges in the accent color, indented sub-types.
// ============================================================================
import { useLocale } from "~/composables/useLocale.ts";
import { EU_ALLERGENS } from "~/utils/allergens.ts";

const locale = useLocale();
</script>

<template>
  <section class="pt-0" :aria-label="locale.t('menu.allergenLegendLabel')">
    <h3 class="text-lg font-semibold mb-4" style="font-family: var(--font-headline); color: var(--color-text);">
      {{ locale.t("menu.allergens") }}
    </h3>
    <div class="grid grid-cols-2 gap-x-8 gap-y-2">
      <template v-for="allergen in EU_ALLERGENS" :key="allergen.number">
        <div class="flex items-start gap-2 py-1">
          <span
            class="inline-flex items-center justify-center shrink-0 rounded-full border-[1.5px] font-semibold"
            style="min-width: 2em; height: 2em; padding: 0 0.2em; font-size: 0.75rem; font-family: var(--price-font, var(--font-body)); border-color: var(--color-accent); color: var(--color-accent);"
          >{{ allergen.number }}</span>
          <div class="flex flex-col gap-0.5">
            <span class="text-sm font-medium" style="color: var(--color-text);">{{ locale.locale.value === 'cs' ? allergen.nameCZ : allergen.name }}</span>
            <span class="text-xs" style="color: var(--color-text-muted);">{{ locale.locale.value === 'cs' ? allergen.name : allergen.nameCZ }}</span>
          </div>
        </div>
        <template v-if="allergen.subTypes">
          <div
            v-for="sub in allergen.subTypes"
            :key="sub.code"
            class="flex items-start gap-2 py-1 pl-4"
          >
            <span
              class="inline-flex items-center justify-center shrink-0 rounded-full border-[1.5px] font-semibold"
              style="min-width: 1.75em; height: 1.75em; padding: 0 0.2em; font-size: 0.625rem; font-family: var(--price-font, var(--font-body)); border-color: var(--color-accent); color: var(--color-accent);"
            >{{ sub.code }}</span>
            <div class="flex flex-col gap-0.5">
              <span class="text-sm font-normal" style="color: var(--color-text);">{{ locale.locale.value === 'cs' ? sub.nameCZ : sub.name }}</span>
              <span class="text-xs" style="color: var(--color-text-muted);">{{ locale.locale.value === 'cs' ? sub.name : sub.nameCZ }}</span>
            </div>
          </div>
        </template>
      </template>
    </div>
  </section>
</template>
