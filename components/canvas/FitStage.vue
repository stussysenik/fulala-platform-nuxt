<script setup lang="ts">
/**
 * FitStage — scales a fixed design-px box to fit the available area, never
 * clipping, never upscaling past 1:1. Faithful port of the reference
 * FitStage.svelte (Svelte bind:clientWidth → Vue ResizeObserver).
 * Exposes `scale` so the editor can convert pointer px → design px.
 */
import { ref, onMounted, onUnmounted } from "vue";

const props = withDefaults(defineProps<{
  width: number;
  height: number;
  maxScale?: number;
}>(), { maxScale: 1 });

const emit = defineEmits<{ (e: "update:scale", value: number): void }>();

const stageW = ref(0);
const stageH = ref(0);

const scale = ref(0);
const offsetX = ref(0);
const offsetY = ref(0);

let ro: ResizeObserver | null = null;

function measure() {
  const el = stageEl.value;
  if (!el) return;
  stageW.value = el.clientWidth;
  stageH.value = el.clientHeight;
  const s = stageW.value && stageH.value && props.width && props.height
    ? Math.min(stageW.value / props.width, stageH.value / props.height, props.maxScale)
    : 0;
  scale.value = s;
  offsetX.value = Math.max(0, (stageW.value - props.width * s) / 2);
  offsetY.value = Math.max(0, (stageH.value - props.height * s) / 2);
  emit("update:scale", s);
}

const stageEl = ref<HTMLDivElement | null>(null);
onMounted(() => {
  measure();
  ro = new ResizeObserver(measure);
  if (stageEl.value) ro.observe(stageEl.value);
});
onUnmounted(() => ro?.disconnect());
</script>

<template>
  <div ref="stageEl" class="fit-stage">
    <div
      class="fit-box"
      :style="{
        width: `${width}px`, height: `${height}px`,
        transform: `translate(${offsetX}px, ${offsetY}px) scale(${scale})`,
      }"
    >
      <slot />
    </div>
  </div>
</template>

<style scoped>
.fit-stage { position: relative; width: 100%; height: 100%; overflow: hidden; }
.fit-box { position: absolute; top: 0; left: 0; transform-origin: top left; }
</style>
