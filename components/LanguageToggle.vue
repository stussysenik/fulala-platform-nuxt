<script setup lang="ts">
// ============================================================================
// LanguageToggle — CZ/EN switch. Faithful port of the reference
// LanguageToggle.svelte. The port supports a third locale (zh) via the
// layout; this in-page toggle mirrors the reference's two-language behavior.
// ============================================================================
import { useLocale } from "~/composables/useLocale.ts";

const locale = useLocale();
const other = locale.locale.value === "cs" ? "English" : "Czech";
</script>

<template>
  <button
    class="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full border cursor-pointer text-xs font-semibold tracking-wide transition-colors"
    style="border-color: var(--color-border); background: var(--color-surface); font-family: var(--font-body);"
    :aria-label="`Switch language to ${other}`"
    :title="locale.locale.value === 'cs' ? 'Switch to English' : 'Přepnout do češtiny'"
    @click="locale.setLocale(locale.locale.value === 'cs' ? 'en' : 'cs')"
  >
    <span :style="{ color: locale.locale.value === 'cs' ? 'var(--color-accent)' : 'var(--color-text-muted)' }">CZ</span>
    <span style="color: var(--color-border); font-weight: 400;">/</span>
    <span :style="{ color: locale.locale.value === 'en' ? 'var(--color-accent)' : 'var(--color-text-muted)' }">EN</span>
  </button>
</template>
