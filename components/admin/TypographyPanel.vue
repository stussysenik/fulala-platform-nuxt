<script setup lang="ts">
// ============================================================================
// TypographyPanel — font family + size + line-spacing controls for the theme
// editor. Faithful port of the reference admin/TypographyPanel.
// ============================================================================
import { useLocale } from '~/composables/useLocale.ts'
import type { ThemeConfig } from '~/utils/theme/defaults.ts'

const _props = defineProps<{ typography: ThemeConfig['typography']; fonts: ThemeConfig['fonts'] }>()
const emit = defineEmits<{
  changeTypography: [key: keyof ThemeConfig['typography'], value: string | number]
  changeFonts: [key: keyof ThemeConfig['fonts'], value: string]
}>()
const locale = useLocale()

const _fontOptions = [
  { label: locale.t('admin.atTypSystemDefault'), value: 'Helvetica Neue, Arial, sans-serif' },
  { label: 'Georgia (Serif)', value: 'Georgia, serif' },
  { label: 'Inter', value: 'Inter, sans-serif' },
  { label: 'Playfair Display', value: 'Playfair Display, serif' },
  { label: 'Lato', value: 'Lato, sans-serif' },
  { label: 'Roboto', value: 'Roboto, sans-serif' },
  { label: 'Open Sans', value: 'Open Sans, sans-serif' },
  { label: 'Merriweather', value: 'Merriweather, serif' },
  { label: 'Montserrat', value: 'Montserrat, sans-serif' },
  { label: 'Source Sans Pro', value: 'Source Sans Pro, sans-serif' },
]
const _sizeOptions = [
  { label: locale.t('admin.atTypXS'), value: '0.75rem' },
  { label: locale.t('admin.atTypS'), value: '0.875rem' },
  { label: locale.t('admin.atTypBase'), value: '1rem' },
  { label: locale.t('admin.atTypL'), value: '1.125rem' },
  { label: locale.t('admin.atTypXL'), value: '1.25rem' },
  { label: '2XL', value: '1.5rem' },
  { label: '3XL', value: '1.875rem' },
  { label: '4XL', value: '2.25rem' },
]

function _onFont(key: keyof ThemeConfig['fonts'], e: Event) {
  emit('changeFonts', key, (e.target as HTMLSelectElement).value)
}
function _onSize(key: keyof ThemeConfig['typography'], e: Event) {
  emit('changeTypography', key, (e.target as HTMLSelectElement).value)
}
function _onLine(e: Event) {
  emit('changeTypography', 'lineSpacing', parseFloat((e.target as HTMLInputElement).value))
}
</script>

<template>
  <div class="typography-panel">
    <h3 class="panel-title">{{ locale.t("admin.atTypTitle") }}</h3>

    <div class="section">
      <h4 class="section-title">{{ locale.t("admin.atTypFontFamilies") }}</h4>
      <div class="fields">
        <label class="field">
          <span class="field-label">{{ locale.t("admin.atTypHeadlineFont") }}</span>
          <select :value="fonts.headline" @change="onFont('headline', $event)">
            <option v-for="o in fontOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
          <span class="preview" :style="{ fontFamily: fonts.headline }">Aa Bb Cc</span>
        </label>
        <label class="field">
          <span class="field-label">{{ locale.t("admin.atTypBodyFont") }}</span>
          <select :value="fonts.body" @change="onFont('body', $event)">
            <option v-for="o in fontOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
          <span class="preview" :style="{ fontFamily: fonts.body }">Aa Bb Cc</span>
        </label>
        <label class="field">
          <span class="field-label">{{ locale.t("admin.atTypPriceFont") }}</span>
          <select :value="fonts.price" @change="onFont('price', $event)">
            <option v-for="o in fontOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
          <span class="preview" :style="{ fontFamily: fonts.price }">12.50</span>
        </label>
      </div>
    </div>

    <div class="section">
      <h4 class="section-title">{{ locale.t("admin.atTypFontSizes") }}</h4>
      <div class="fields">
        <label v-for="key in (['headlineSize','subheadlineSize','bodySize','priceSize'] as const)" :key="key" class="field">
          <span class="field-label">{{ locale.t(`admin.atTyp${key.charAt(0).toUpperCase()}${key.slice(1)}` as any) }}</span>
          <select :value="typography[key]" @change="onSize(key, $event)">
            <option v-for="o in sizeOptions" :key="o.value" :value="o.value">{{ o.label }} ({{ o.value }})</option>
          </select>
        </label>
        <label class="field">
          <span class="field-label">{{ locale.t("admin.atTypAllergenSize") }}</span>
          <select :value="typography.allergenSize" @change="onSize('allergenSize', $event)">
            <option v-for="o in sizeOptions.slice(0,4)" :key="o.value" :value="o.value">{{ o.label }} ({{ o.value }})</option>
          </select>
        </label>
      </div>
    </div>

    <div class="section">
      <h4 class="section-title">{{ locale.t("admin.atTypLineSpacing") }}</h4>
      <label class="field">
        <span class="field-label">{{ locale.t("admin.atTypLineHeight") }} {{ typography.lineSpacing }}</span>
        <input type="range" min="1" max="2" step="0.1" :value="typography.lineSpacing" @input="onLine($event)" />
        <div class="range-labels">
          <span>{{ locale.t("admin.atTypTight") }}</span>
          <span>{{ locale.t("admin.atTypOptimal") }}</span>
          <span>{{ locale.t("admin.atTypLoose") }}</span>
        </div>
      </label>
    </div>
  </div>
</template>

<style scoped>
.typography-panel { display: flex; flex-direction: column; gap: 1rem; }
.panel-title { font-size: 1.125rem; font-weight: 600; color: #2c2c2c; margin: 0; }
.section { display: flex; flex-direction: column; gap: 0.75rem; }
.section-title { font-size: 0.875rem; font-weight: 600; color: #6B6B6B; text-transform: uppercase; letter-spacing: 0.05em; margin: 0; }
.fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.75rem; }
.field { display: flex; flex-direction: column; gap: 0.25rem; }
.field-label { font-size: 0.875rem; font-weight: 500; color: #2c2c2c; }
select { padding: 0.5rem 0.75rem; border: 1px solid #E8E8E4; border-radius: 8px; font-size: 0.875rem; color: #2c2c2c; background: #fff; cursor: pointer; }
select:focus { outline: none; border-color: var(--color-fulala-red); }
.preview { font-size: 1.125rem; color: #6B6B6B; padding: 0.25rem 0; }
input[type="range"] { width: 100%; max-width: 300px; height: 8px; border-radius: 4px; background: #E8E8E4; appearance: none; cursor: pointer; }
input[type="range"]::-webkit-slider-thumb { appearance: none; width: 20px; height: 20px; border-radius: 50%; background: var(--color-fulala-red); cursor: pointer; }
.range-labels { display: flex; justify-content: space-between; font-size: 0.75rem; color: #6B6B6B; margin-top: 0.25rem; }
</style>
