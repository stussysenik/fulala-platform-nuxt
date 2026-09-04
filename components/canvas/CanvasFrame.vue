<script setup lang="ts">
/**
 * CanvasFrame — the locked page at native design-px size, with optional safe-area
 * and bleed guides. This is the actual export surface. Faithful port of the
 * reference $lib/canvas/components/CanvasFrame.svelte.
 */
import type { PageFormat } from '~/utils/canvas/formats.ts'

const _props = withDefaults(
  defineProps<{
    format: PageFormat
    background?: string
    guides?: boolean
  }>(),
  { background: '#ffffff', guides: false },
)
</script>

<template>
  <div
    class="canvas-frame"
    data-export-frame
    :style="{ width: `${format.px.width}px`, height: `${format.px.height}px`, background }"
  >
    <slot />
    <div v-if="guides" class="guide safe" :style="{ inset: `${format.safe}px` }"></div>
    <div v-if="guides && format.bleedMm > 0" class="guide bleed-label">bleed {{ format.bleedMm }}mm</div>
  </div>
</template>

<style scoped>
.canvas-frame { position: relative; overflow: hidden; box-sizing: border-box; }
.guide { position: absolute; pointer-events: none; }
.safe { border: 1px dashed color-mix(in srgb, #2563eb 50%, transparent); border-radius: 2px; }
.bleed-label {
  top: 6px; right: 8px; font: 500 11px/1 "DM Mono", monospace; letter-spacing: 0.05em;
  color: #b45309; background: #fffbeb; padding: 2px 6px; border-radius: 6px;
}
</style>
