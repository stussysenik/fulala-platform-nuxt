<script setup lang="ts">
// ============================================================================
// ColorPicker — native color input + hex text field, with live WCAG contrast
// ratio against an optional comparison color. Faithful port of the reference
// admin/ColorPicker.
// ============================================================================
import { useLocale } from "~/composables/useLocale.ts";

const props = defineProps<{ value: string; label: string; contrastWith?: string }>();
const emit = defineEmits<{ change: [value: string] }>();
const locale = useLocale();

function hexToRgb(hex: string) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return m ? { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) } : null;
}
function luminance(hex: number) {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const c = [rgb.r, rgb.g, rgb.b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrastRatio = computed(() => {
  if (!props.contrastWith) return null;
  const l1 = luminance(props.value), l2 = luminance(props.contrastWith);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
});
const contrastLevel = computed(() => {
  const r = contrastRatio.value;
  if (r == null) return null;
  if (r >= 7) return { label: "AAA", cls: "excellent", pass: true };
  if (r >= 4.5) return { label: "AA", cls: "good", pass: true };
  if (r >= 3) return { label: "AA Large", cls: "fair", pass: true };
  return { label: locale.t("admin.atColorFail"), cls: "poor", pass: false };
});

function onInput(e: Event) { emit("change", (e.target as HTMLInputElement).value); }
</script>

<template>
  <div class="color-picker">
    <label class="label">
      <span class="label-text">{{ label }}</span>
      <div class="input-group">
        <input type="color" :value="value" class="color-input" @input="onInput" />
        <input type="text" :value="value" class="text-input" pattern="^#[0-9A-Fa-f]{6}$" maxlength="7" @input="onInput" />
      </div>
    </label>
    <div v-if="contrastLevel" class="contrast-info" :class="{ pass: contrastLevel.pass }">
      <span class="contrast-ratio">{{ contrastRatio?.toFixed(2) }}:1</span>
      <span class="contrast-level" :class="contrastLevel.cls">{{ contrastLevel.pass ? contrastLevel.label : locale.t("admin.atColorFail") }}</span>
    </div>
  </div>
</template>

<style scoped>
.color-picker { display: flex; flex-direction: column; gap: 0.5rem; }
.label { display: flex; flex-direction: column; gap: 0.25rem; }
.label-text { font-size: 0.875rem; font-weight: 500; color: #2c2c2c; }
.input-group { display: flex; gap: 0.5rem; align-items: center; }
.color-input { width: 40px; height: 40px; border: 2px solid #E8E8E4; border-radius: 8px; padding: 2px; cursor: pointer; background: transparent; }
.color-input::-webkit-color-swatch-wrapper { padding: 0; }
.color-input::-webkit-color-swatch { border: none; border-radius: 4px; }
.text-input { flex: 1; padding: 0.5rem 0.75rem; border: 1px solid #E8E8E4; border-radius: 8px; font-family: monospace; font-size: 0.875rem; color: #2c2c2c; background: #fff; text-transform: uppercase; }
.text-input:focus { outline: none; border-color: var(--color-fulala-red); }
.contrast-info { display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem; background: rgba(220,38,38,0.1); border-radius: 6px; }
.contrast-info.pass { background: rgba(22,163,74,0.1); }
.contrast-ratio { font-size: 0.75rem; font-family: monospace; color: #6B6B6B; }
.contrast-level { font-size: 0.75rem; font-weight: 600; padding: 2px 6px; border-radius: 6px; }
.contrast-level.excellent { background: rgba(22,163,74,0.2); color: #16a34a; }
.contrast-level.good { background: rgba(22,163,74,0.15); color: #16a34a; }
.contrast-level.fair { background: rgba(234,179,8,0.2); color: #a16207; }
.contrast-level.poor { background: rgba(220,38,38,0.2); color: #dc2626; }
</style>
