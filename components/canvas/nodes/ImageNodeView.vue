<script setup lang="ts">
/**
 * Image node — a placed picture. Faithful port of the reference
 * ImageNodeView.svelte.
 */
import type { ImageNode } from "~/utils/canvas/document.ts";
defineProps<{ node: ImageNode }>();
</script>

<template>
  <div class="image-node" :style="{ 'border-radius': `${node.radius}px` }">
    <img v-if="node.url" :src="node.url" alt="" :style="{ 'object-fit': node.fit }" />
    <div v-else class="image-empty">no image</div>
  </div>
</template>

<style scoped>
.image-node { width: 100%; height: 100%; overflow: hidden; background: #f1efe9; }
img { width: 100%; height: 100%; display: block; }
.image-empty { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; font: 500 14px "DM Mono", monospace; color: #b6b1a6; letter-spacing: 0.06em; }
</style>
