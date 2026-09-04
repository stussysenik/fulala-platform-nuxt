<script setup lang="ts">
/**
 * Text node — renders a role-styled string through the typography engine.
 * Faithful port of the reference TextNodeView.svelte.
 */
import { computed } from 'vue'
import type { TextNode } from '~/utils/canvas/document.ts'
import { scaleStyleToFrame, styleToInline } from '~/utils/canvas/typography.ts'

const props = defineProps<{ node: TextNode; frameWidth?: number }>()
const scaled = computed(() => scaleStyleToFrame(props.node.style, props.frameWidth ?? 1080))
const _inline = computed(
  () => styleToInline(scaled.value) + (props.node.color ? `;color:${props.node.color}` : ''),
)
const _showLocal = computed(
  () => !!props.node.textLocal && props.node.textLocal !== props.node.text,
)
</script>

<template>
  <div class="text-node" :style="inline.value">
    <span>{{ node.textLocal || node.text }}</span>
    <span v-if="showLocal" class="text-secondary">{{ node.text }}</span>
  </div>
</template>

<style scoped>
.text-node { white-space: pre-wrap; word-break: break-word; }
.text-secondary { display: block; opacity: 0.6; font-weight: 400; }
</style>
