<script setup lang="ts">
// PreviewStage — the web viewer for a locked, fixed-size deliverable. The design
// is print-like: it does not reflow, it scales. Two modes, both with the zoom
// level always shown so you can trust what you're looking at:
//   • Fit  — scale the WxH frame down to fit the available area (letterboxed,
//            never upscaled past 1:1). Badge reads "Fit NN%".
//   • 100% — render at true 1:1 pixels, scrollable on both axes so the full
//            export is reachable at all costs. Badge reads "100%".
// Faithful port of the reference PreviewStage. The locked content goes in the
// default slot; the host passes the design size (width/height).
import { computed, onMounted, onUnmounted, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    width: number
    height: number
    mode?: 'fit' | 'actual'
    controls?: boolean
  }>(),
  { mode: 'fit', controls: true },
)

const emit = defineEmits<(e: 'mode', value: 'fit' | 'actual') => void>()

const PAD = 16
const stageW = ref(0)
const stageH = ref(0)
const mode = ref<'fit' | 'actual'>(props.mode)

const availW = computed(() => Math.max(0, stageW.value - PAD * 2))
const availH = computed(() => Math.max(0, stageH.value - PAD * 2))
const fitScale = computed(() =>
  availW.value && availH.value && props.width && props.height
    ? Math.min(availW.value / props.width, availH.value / props.height, 1)
    : 0,
)
const scale = computed(() => (mode.value === 'actual' ? 1 : fitScale.value))
const _zoomPct = computed(() => Math.round(scale.value * 100))

let ro: ResizeObserver | null = null
onMounted(() => {
  const el = stageEl.value
  if (!el) return
  const measure = () => {
    stageW.value = el.clientWidth
    stageH.value = el.clientHeight
  }
  measure()
  ro = new ResizeObserver(measure)
  ro.observe(el)
})
onUnmounted(() => ro?.disconnect())

const stageEl = ref<HTMLDivElement | null>(null)
function _setMode(m: 'fit' | 'actual') {
  mode.value = m
  emit('mode', m)
}
</script>

<template>
  <div class="preview-stage" :class="{ actual: mode === 'actual' }">
    <div v-if="controls" class="preview-toolbar">
      <div class="seg" role="group" aria-label="Zoom mode">
        <button :class="{ on: mode === 'fit' }" @click="setMode('fit')">Fit</button>
        <button :class="{ on: mode === 'actual' }" @click="setMode('actual')">100%</button>
      </div>
      <span class="zoom-badge">{{ mode === "actual" ? "100%" : `Fit ${zoomPct}%` }}</span>
    </div>

    <div ref="stageEl" class="preview-scroll">
      <div class="preview-sizer" :style="{ width: `${width * scale}px`, height: `${height * scale}px` }">
        <div class="preview-frame" :style="{ width: `${width}px`, height: `${height}px`, transform: `scale(${scale})` }">
          <slot />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.preview-stage { position: fixed; inset: 0; display: flex; flex-direction: column; background: #1c1b19; }
.preview-toolbar {
  display: flex; align-items: center; justify-content: space-between;
  padding: 8px 12px; background: #2a2824; color: #cfcac0; flex: none;
}
.seg { display: flex; border: 1px solid #444; border-radius: 6px; overflow: hidden; }
.seg button { background: none; border: none; color: #cfcac0; padding: 4px 12px; cursor: pointer; font-size: 13px; }
.seg button.on { background: var(--color-accent, #c45a3b); color: #fff; }
.zoom-badge { font-size: 12px; font-variant-numeric: tabular-nums; opacity: 0.8; }
.preview-scroll { flex: 1; min-height: 0; overflow: auto; display: flex; }
.preview-sizer { flex: none; margin: auto; }
.preview-frame { transform-origin: top left; }
.preview-stage.actual .preview-sizer { margin: 0; }
</style>
