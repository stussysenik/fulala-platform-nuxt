<script setup lang="ts">
/**
 * CanvasRenderer — THE deliverable. Turns a CanvasDoc + a MenuDataSource into
 * the framed page. One render path serves three surfaces:
 *   - the editor preview (wrapped in FitStage)
 *   - the live TV page
 *   - the PNG/PDF export (rasterised from the frame element)
 * so "looks exactly like the PDF" is structural, not aspirational.
 *
 * Backend-agnostic: it reads menu content only through the injected data port,
 * and theme only through the doc.
 *
 * Faithful port of the reference CanvasRenderer.svelte.
 */
import { computed, ref, onMounted, onBeforeUnmount } from "vue";
import { getFormatOrDefault } from "~/utils/canvas/formats.ts";
import { SPACING } from "~/utils/canvas/typography.ts";
import { autofit } from "~/utils/canvas/autofit.ts";
import type { CanvasDoc } from "~/utils/canvas/document.ts";
import type { MenuDataSource } from "~/utils/canvas/data.ts";
import CanvasFrame from "./CanvasFrame.vue";
import NodeView from "./NodeView.vue";

const props = withDefaults(defineProps<{
  doc: CanvasDoc;
  data: MenuDataSource;
  /** Editor chrome (safe-area/bleed guides). Off for TV/export. */
  guides?: boolean;
}>(), { guides: false });

const format = computed(() => getFormatOrDefault(props.doc.formatId));
const theme = computed(() => props.doc.theme ?? {});
const flowGap = computed(() => (props.doc.mode === "canvas" ? 0 : SPACING.lg));
const ordered = computed(() =>
  props.doc.mode === "canvas" ? props.doc.nodes : [...props.doc.nodes].sort((a, b) => a.z - b.z),
);
const themeVars = computed(() =>
  (theme.value.accent ? `--color-accent:${theme.value.accent};` : "") +
  (theme.value.ink ? `--color-text:${theme.value.ink};` : "") +
  (theme.value.paper ? `--page-paper:${theme.value.paper};` : ""),
);

const flowEl = ref<HTMLElement | null>(null);
let autofitHandle: ReturnType<typeof autofit> | null = null;

onMounted(() => {
  if (flowEl.value) autofitHandle = autofit(flowEl.value, { enabled: props.doc.mode !== "canvas" });
});
onBeforeUnmount(() => { autofitHandle?.destroy(); });
</script>

<template>
  <CanvasFrame :format="format" :guides="guides" :background="theme.paper ?? '#ffffff'">
    <div
      ref="flowEl"
      class="canvas-flow"
      :class="{ 'is-canvas': doc.mode === 'canvas' }"
      :style="{ ...themeVars, gap: `${flowGap}px`, padding: doc.mode === 'canvas' ? '0' : `${SPACING.xl}px` }"
    >
      <NodeView
        v-for="node in ordered"
        :key="node.id"
        :node="node"
        :mode="doc.mode"
        :data="data"
        :frame-width="format.px.width"
      />
    </div>
  </CanvasFrame>
</template>

<style scoped>
.canvas-flow {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}
/* Free-placement mode: children position themselves absolutely. */
.is-canvas {
  display: block;
  position: absolute;
  inset: 0;
}
</style>
