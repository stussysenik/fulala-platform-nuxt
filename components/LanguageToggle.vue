<script setup lang="ts">
// LanguageToggle — CZ/EN/ZH/DE pill switch. Clean, accessible.
import { useLocale } from "~/composables/useLocale.ts";
import type { Locale } from "~/utils/types.ts";

const locale = useLocale();

const LANGS: { code: Locale; label: string }[] = [
  { code: "cs", label: "CZ" },
  { code: "en", label: "EN" },
  { code: "zh", label: "中" },
];
</script>

<template>
  <div class="lang-toggle" role="group" aria-label="Language">
    <button
      v-for="l in LANGS"
      :key="l.code"
      class="lang-btn"
      :class="{ active: locale.locale.value === l.code }"
      :aria-label="`Switch to ${l.label}`"
      @click="locale.setLocale(l.code)"
    >
      {{ l.label }}
    </button>
  </div>
</template>

<style scoped>
.lang-toggle {
  display: inline-flex;
  background: rgba(0, 0, 0, 0.04);
  border-radius: 999px;
  padding: 0.15rem;
  gap: 0.1rem;
}
.lang-btn {
  padding: 0.3rem 0.6rem;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--color-text-muted);
  font-size: 0.7rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
  letter-spacing: 0.03em;
}
.lang-btn:hover {
  color: var(--color-text);
}
.lang-btn.active {
  background: var(--color-surface);
  color: var(--color-accent);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}
</style>
