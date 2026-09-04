// ============================================================================
// Locale + currency formatting — trilingual (en/cs/zh).
// ============================================================================

import { t, formatMoney } from "~/utils/i18n.ts";
import type { Locale } from "~/utils/types.ts";

const locale = ref<Locale>("cs");

export function useLocale() {
  function setLocale(l: Locale) {
    locale.value = l;
  }

  return {
    locale: computed(() => locale.value),
    setLocale,
    t: (key: string, fallback?: string) => t(locale.value, key, fallback),
    money: (czk: number) => formatMoney(locale.value, czk),
  };
}
