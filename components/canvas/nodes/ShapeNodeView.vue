<script setup lang="ts">
/**
 * Shape node — rect / ellipse / line. Faithful port of the reference
 * ShapeNodeView.svelte.
 */
import type { ShapeNode } from "~/utils/canvas/document.ts";
defineProps<{ node: ShapeNode }>();
</script>

<template>
  <div
    v-if="node.shape === 'line'"
    class="shape-line"
    :style="{ background: node.stroke ?? node.fill ?? '#2c2c2c', height: `${Math.max(1, node.strokeWidth || 2)}px` }"
  ></div>
  <div
    v-else
    class="shape-box"
    :style="{
      width: '100%', height: '100%', background: node.fill ?? 'transparent',
      border: node.strokeWidth ? `${node.strokeWidth}px solid ${node.stroke ?? '#2c2c2c'}` : 'none',
      'border-radius': node.shape === 'ellipse' ? '50%' : `${node.radius}px`,
    }"
  ></div>
</template>

<style scoped>
.shape-line { width: 100%; align-self: center; border-radius: 999px; }
.shape-box { box-sizing: border-box; }
</style>
