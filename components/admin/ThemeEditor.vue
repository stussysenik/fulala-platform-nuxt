<script setup lang="ts">
// ============================================================================
// ThemeEditor — 4-tab theme editor (colors / typography / display / currency).
// Faithful port of the reference admin/ThemeEditor. Mutates the theme prop in
// place and emits :change on every edit (v-model style via defineModel).
// ============================================================================
import { useLocale } from "~/composables/useLocale.ts";
import type { ThemeConfig, CurrencyCode } from "~/utils/theme/defaults.ts";
import ColorPicker from "./ColorPicker.vue";
import TypographyPanel from "./TypographyPanel.vue";

const props = defineProps<{ theme: ThemeConfig }>();
const emit = defineEmits<{ change: [theme: ThemeConfig] }>();
const locale = useLocale();

type Tab = "colors" | "typography" | "display" | "currency";
const activeTab = ref<Tab>("colors");

function update(updates: Partial<ThemeConfig>) {
  Object.assign(props.theme, updates);
  emit("change", props.theme);
}
function updateColors(key: keyof ThemeConfig["colors"], value: string) {
  update({ colors: { ...props.theme.colors, [key]: value } });
}
function updateTypography(key: keyof ThemeConfig["typography"], value: string | number) {
  update({ typography: { ...props.theme.typography, [key]: value } });
}
function updateFonts(key: keyof ThemeConfig["fonts"], value: string) {
  update({ fonts: { ...props.theme.fonts, [key]: value } });
}
function updateDisplay(key: keyof ThemeConfig["display"], value: boolean | string) {
  update({ display: { ...props.theme.display, [key]: value } });
}
function updateSpacing(key: "itemGap" | "categoryGap", value: string) {
  update({ spacing: { ...props.theme.spacing, [key]: value } });
}
function updateTv(key: "scaleFactor" | "columnCount", value: number) {
  update({ tv: { ...props.theme.tv, [key]: value } });
}
function updateCurrency<K extends keyof ThemeConfig["currency"]>(key: K, value: ThemeConfig["currency"][K]) {
  update({ currency: { ...props.theme.currency, [key]: value } });
}
function updateRate(currency: CurrencyCode, value: number) {
  update({ currency: { ...props.theme.currency, rates: { ...props.theme.currency.rates, [currency]: value } } });
}
function toggleDisplayCurrency(currency: CurrencyCode, enabled: boolean) {
  const current = props.theme.currency.displayCurrencies;
  const updated = enabled ? [...current, currency] : current.filter((c) => c !== currency);
  if (!updated.length) return;
  updateCurrency("displayCurrencies", updated.length ? updated : [props.theme.currency.baseCurrency]);
}
const allCurrencies: CurrencyCode[] = ["CZK", "EUR", "USD", "CNY"];
</script>

<template>
  <div class="theme-editor">
    <div class="tabs">
      <button v-for="t in (['colors','typography','display','currency'] as Tab[])" :key="t" class="tab" :class="{ active: activeTab === t }" @click="activeTab = t">
        {{ locale.t(`admin.atThemeTab${t.charAt(0).toUpperCase()}${t.slice(1)}` as any) }}
      </button>
    </div>

    <div class="tab-content">
      <!-- ============ COLORS ============ -->
      <div v-if="activeTab === 'colors'" class="colors-panel">
        <div class="color-section">
          <h4 class="section-title">{{ locale.t("admin.atThemeTextColors") }}</h4>
          <div class="color-grid">
            <ColorPicker :value="theme.colors.text" :label="locale.t('admin.atThemeColPrimaryText')" :contrast-with="theme.colors.background" @change="updateColors('text', $event)" />
            <ColorPicker :value="theme.colors.textMuted" :label="locale.t('admin.atThemeColMutedText')" :contrast-with="theme.colors.background" @change="updateColors('textMuted', $event)" />
            <ColorPicker :value="theme.colors.price" :label="locale.t('admin.atThemeColPrice')" :contrast-with="theme.colors.background" @change="updateColors('price', $event)" />
          </div>
        </div>
        <div class="color-section">
          <h4 class="section-title">{{ locale.t("admin.atThemeBgColors") }}</h4>
          <div class="color-grid">
            <ColorPicker :value="theme.colors.background" :label="locale.t('admin.atThemeColBackground')" @change="updateColors('background', $event)" />
            <ColorPicker :value="theme.colors.surface" :label="locale.t('admin.atThemeColSurface')" @change="updateColors('surface', $event)" />
            <ColorPicker :value="theme.colors.border" :label="locale.t('admin.atThemeColBorder')" @change="updateColors('border', $event)" />
          </div>
        </div>
        <div class="color-section">
          <h4 class="section-title">{{ locale.t("admin.atThemeAccentColors") }}</h4>
          <div class="color-grid">
            <ColorPicker :value="theme.colors.accent" :label="locale.t('admin.atThemeColAccent')" :contrast-with="theme.colors.background" @change="updateColors('accent', $event)" />
            <ColorPicker :value="theme.colors.available" :label="locale.t('admin.atThemeColAvailable')" @change="updateColors('available', $event)" />
            <ColorPicker :value="theme.colors.unavailable" :label="locale.t('admin.atThemeColUnavailable')" @change="updateColors('unavailable', $event)" />
          </div>
        </div>
      </div>

      <!-- ============ TYPOGRAPHY ============ -->
      <TypographyPanel v-else-if="activeTab === 'typography'" :typography="theme.typography" :fonts="theme.fonts" @change-typography="updateTypography($event[0], $event[1])" @change-fonts="updateFonts($event[0], $event[1])" />

      <!-- ============ DISPLAY ============ -->
      <div v-else-if="activeTab === 'display'" class="display-panel">
        <div class="display-section">
          <h4 class="section-title">{{ locale.t("admin.atThemePriceDisplay") }}</h4>
          <div class="fields">
            <label class="checkbox-field">
              <input type="checkbox" :checked="theme.display.showCurrencySymbol" @change="updateDisplay('showCurrencySymbol', ($event.target as HTMLInputElement).checked)" />
              <span>{{ locale.t("admin.atThemeShowSymbol") }}</span>
              <span class="hint">{{ locale.t("admin.atThemeShowSymbolHint") }}</span>
            </label>
            <label class="field">
              <span class="field-label">{{ locale.t("admin.atThemePriceAlign") }}</span>
              <select :value="theme.display.priceAlignment" @change="updateDisplay('priceAlignment', ($event.target as HTMLSelectElement).value)">
                <option value="left">{{ locale.t("admin.atThemeAlignLeft") }}</option>
                <option value="right">{{ locale.t("admin.atThemeAlignRight") }}</option>
                <option value="dots">{{ locale.t("admin.atThemeAlignDots") }}</option>
              </select>
            </label>
          </div>
        </div>
        <div class="display-section">
          <h4 class="section-title">{{ locale.t("admin.atThemeImages") }}</h4>
          <div class="fields">
            <label class="checkbox-field">
              <input type="checkbox" :checked="theme.display.showImages" @change="updateDisplay('showImages', ($event.target as HTMLInputElement).checked)" />
              <span>{{ locale.t("admin.atThemeShowImages") }}</span>
            </label>
            <label class="field">
              <span class="field-label">{{ locale.t("admin.atThemeImageSize") }}</span>
              <select :value="theme.display.imageSize" :disabled="!theme.display.showImages" @change="updateDisplay('imageSize', ($event.target as HTMLSelectElement).value)">
                <option value="small">{{ locale.t("admin.atThemeImgSmall") }}</option>
                <option value="medium">{{ locale.t("admin.atThemeImgMedium") }}</option>
                <option value="large">{{ locale.t("admin.atThemeImgLarge") }}</option>
              </select>
            </label>
          </div>
        </div>
        <div class="display-section">
          <h4 class="section-title">{{ locale.t("admin.atThemeSpacing") }}</h4>
          <div class="fields">
            <label class="field">
              <span class="field-label">{{ locale.t("admin.atThemeItemGap") }}</span>
              <select :value="theme.spacing.itemGap" @change="updateSpacing('itemGap', ($event.target as HTMLSelectElement).value)">
                <option value="0.5rem">{{ locale.t("admin.atThemeCompact") }}</option>
                <option value="1rem">{{ locale.t("admin.atThemeNormal") }}</option>
                <option value="1.5rem">{{ locale.t("admin.atThemeRelaxed") }}</option>
                <option value="2rem">{{ locale.t("admin.atThemeSpacious") }}</option>
              </select>
            </label>
            <label class="field">
              <span class="field-label">{{ locale.t("admin.atThemeCategoryGap") }}</span>
              <select :value="theme.spacing.categoryGap" @change="updateSpacing('categoryGap', ($event.target as HTMLSelectElement).value)">
                <option value="1rem">{{ locale.t("admin.atThemeCompact") }}</option>
                <option value="2rem">{{ locale.t("admin.atThemeNormal") }}</option>
                <option value="3rem">{{ locale.t("admin.atThemeRelaxed") }}</option>
                <option value="4rem">{{ locale.t("admin.atThemeSpacious") }}</option>
              </select>
            </label>
          </div>
        </div>
        <div class="display-section">
          <h4 class="section-title">{{ locale.t("admin.atThemeTvDisplay") }}</h4>
          <div class="fields">
            <label class="field">
              <span class="field-label">{{ locale.t("admin.atThemeScaleFactor") }} {{ theme.tv.scaleFactor }}x</span>
              <input type="range" min="1" max="2" step="0.1" :value="theme.tv.scaleFactor" @input="updateTv('scaleFactor', parseFloat(($event.target as HTMLInputElement).value))" />
            </label>
            <label class="field">
              <span class="field-label">{{ locale.t("admin.atThemeColumnCount") }}</span>
              <select :value="theme.tv.columnCount" @change="updateTv('columnCount', parseInt(($event.target as HTMLSelectElement).value))">
                <option :value="2">{{ locale.t("admin.atTheme2Col") }}</option>
                <option :value="3">{{ locale.t("admin.atTheme3Col") }}</option>
                <option :value="4">{{ locale.t("admin.atTheme4Col") }}</option>
              </select>
            </label>
          </div>
        </div>
      </div>

      <!-- ============ CURRENCY ============ -->
      <div v-else class="currency-panel">
        <div class="display-section">
          <h4 class="section-title">{{ locale.t("admin.atThemeBaseCurrency") }}</h4>
          <div class="fields">
            <label class="field">
              <span class="field-label">{{ locale.t("admin.atThemePricesStoredIn") }}</span>
              <select :value="theme.currency.baseCurrency" @change="updateCurrency('baseCurrency', ($event.target as HTMLSelectElement).value)">
                <option v-for="c in allCurrencies" :key="c" :value="c">{{ c }}</option>
              </select>
              <span class="hint">{{ locale.t("admin.atThemeBaseCurrencyHint") }}</span>
            </label>
          </div>
        </div>
        <div class="display-section">
          <h4 class="section-title">{{ locale.t("admin.atThemeDisplayCurrencies") }}</h4>
          <p class="section-hint">{{ locale.t("admin.atThemeDisplayCurrenciesHint") }}</p>
          <div class="currency-checkboxes">
            <label v-for="c in allCurrencies" :key="c" class="checkbox-field currency-checkbox">
              <input type="checkbox" :checked="theme.currency.displayCurrencies.includes(c)" @change="toggleDisplayCurrency(c, ($event.target as HTMLInputElement).checked)" />
              <span class="currency-label"><strong>{{ c }}</strong></span>
            </label>
          </div>
        </div>
        <div class="display-section">
          <h4 class="section-title">{{ locale.t("admin.atThemeDisplayModeTitle") }}</h4>
          <div class="radio-group">
            <label v-for="m in (['multi','single','toggle'] as const)" :key="m" class="radio-field">
              <input type="radio" name="displayMode" :value="m" :checked="theme.currency.displayMode === m" @change="updateCurrency('displayMode', m)" />
              <span class="radio-content">
                <strong>{{ locale.t(`admin.atThemeMode${m.charAt(0).toUpperCase()}${m.slice(1)}` as any) }}</strong>
                <span class="radio-hint">{{ locale.t(`admin.atThemeMode${m.charAt(0).toUpperCase()}${m.slice(1)}Hint` as any) }}</span>
              </span>
            </label>
          </div>
        </div>
        <div class="display-section">
          <h4 class="section-title">{{ locale.t("admin.atThemeExchangeRates") }}</h4>
          <p class="section-hint">{{ locale.t("admin.atThemeSetRatesFrom") }} {{ theme.currency.baseCurrency }}</p>
          <div class="rates-grid">
            <label v-for="c in allCurrencies.filter(x => x !== theme.currency.baseCurrency)" :key="c" class="field rate-field">
              <span class="field-label">1 {{ theme.currency.baseCurrency }} =</span>
              <div class="rate-input-group">
                <input type="number" step="0.0001" min="0.0001" :value="theme.currency.rates[c]" @input="updateRate(c, parseFloat(($event.target as HTMLInputElement).value))" />
                <span class="rate-currency">{{ c }}</span>
              </div>
            </label>
          </div>
        </div>
        <div class="display-section">
          <h4 class="section-title">{{ locale.t("admin.atThemeFormattingOptions") }}</h4>
          <div class="fields">
            <label class="checkbox-field">
              <input type="checkbox" :checked="theme.currency.showSymbols" @change="updateCurrency('showSymbols', ($event.target as HTMLInputElement).checked)" />
              <span>{{ locale.t("admin.atThemeShowSymbolsMulti") }}</span>
            </label>
            <label class="checkbox-field">
              <input type="checkbox" :checked="theme.currency.compactMode" @change="updateCurrency('compactMode', ($event.target as HTMLInputElement).checked)" />
              <span>{{ locale.t("admin.atThemeCompactMode") }}</span>
              <span class="hint">{{ locale.t("admin.atThemeCompactHint") }}</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.theme-editor { display: flex; flex-direction: column; gap: 1rem; }
.tabs { display: flex; gap: 0.5rem; border-bottom: 1px solid #E8E8E4; padding-bottom: 0.5rem; }
.tab { padding: 0.5rem 1rem; border: none; background: transparent; font-size: 0.875rem; font-weight: 500; color: #6B6B6B; cursor: pointer; border-radius: 8px; transition: all 0.15s ease; }
.tab:hover { background: rgba(0,0,0,0.05); color: #2c2c2c; }
.tab.active { background: var(--color-fulala-red); color: #fff; }
.tab-content { padding: 1rem 0; }
.section-title { font-size: 0.875rem; font-weight: 600; color: #6B6B6B; text-transform: uppercase; letter-spacing: 0.05em; margin: 0 0 0.75rem; }
.color-section, .display-section { margin-bottom: 1.25rem; }
.color-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; }
.fields { display: flex; flex-direction: column; gap: 0.75rem; }
.field { display: flex; flex-direction: column; gap: 0.25rem; }
.field-label { font-size: 0.875rem; font-weight: 500; color: #2c2c2c; }
select { padding: 0.5rem 0.75rem; border: 1px solid #E8E8E4; border-radius: 8px; font-size: 0.875rem; color: #2c2c2c; background: #fff; cursor: pointer; max-width: 300px; }
select:disabled { opacity: 0.5; cursor: not-allowed; }
select:focus { outline: none; border-color: var(--color-fulala-red); }
.checkbox-field { display: flex; flex-direction: column; gap: 0.25rem; cursor: pointer; }
.checkbox-field > span:first-of-type { display: flex; align-items: center; gap: 0.5rem; font-size: 0.875rem; color: #2c2c2c; }
.checkbox-field input[type="checkbox"] { width: 18px; height: 18px; cursor: pointer; }
.hint { font-size: 0.75rem; color: #6B6B6B; margin-left: 26px; }
input[type="range"] { width: 100%; max-width: 300px; height: 8px; border-radius: 4px; background: #E8E8E4; appearance: none; cursor: pointer; }
input[type="range"]::-webkit-slider-thumb { appearance: none; width: 20px; height: 20px; border-radius: 50%; background: var(--color-fulala-red); cursor: pointer; }
.section-hint { font-size: 0.875rem; color: #6B6B6B; margin-bottom: 0.75rem; }
.currency-checkboxes { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 0.5rem; }
.currency-checkbox { flex-direction: row !important; align-items: center; gap: 0.5rem; padding: 0.5rem 0.75rem; background: #FAFAF8; border: 1px solid #E8E8E4; border-radius: 8px; }
.currency-label { display: flex; flex-direction: column; gap: 2px; }
.radio-group { display: flex; flex-direction: column; gap: 0.5rem; }
.radio-field { display: flex; align-items: flex-start; gap: 0.5rem; padding: 0.5rem 0.75rem; background: #FAFAF8; border: 1px solid #E8E8E4; border-radius: 8px; cursor: pointer; }
.radio-field input[type="radio"] { width: 18px; height: 18px; margin-top: 2px; cursor: pointer; }
.radio-content { display: flex; flex-direction: column; gap: 2px; }
.radio-hint { font-size: 0.75rem; color: #6B6B6B; }
.rates-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.75rem; }
.rate-field { padding: 0.5rem 0.75rem; background: #FAFAF8; border: 1px solid #E8E8E4; border-radius: 8px; }
.rate-input-group { display: flex; align-items: center; gap: 0.5rem; margin-top: 0.25rem; }
.rate-input-group input[type="number"] { flex: 1; padding: 0.5rem; border: 1px solid #E8E8E4; border-radius: 6px; font-size: 0.875rem; max-width: 120px; }
.rate-input-group input[type="number"]:focus { outline: none; border-color: var(--color-fulala-red); }
.rate-currency { font-weight: 600; color: #2c2c2c; min-width: 36px; }
</style>
