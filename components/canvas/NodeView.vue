<script setup lang="ts">
/**
 * NodeView — positions one node for the active layout mode and renders its
 * content. Pure deliverable: no selection, no drag (the editor overlays that
 * separately, keeping the artist tooling off the rendered artwork).
 *
 *   canvas   → absolute x/y/w/h + rotation (free placement)
 *   flow/doc → in-flow block, full width, natural height (auto-stack)
 *
 * Faithful port of the reference NodeView.svelte.
 */
import { computed } from "vue";
import type { CanvasNode, LayoutMode } from "~/utils/canvas/document.ts";
import type { MenuDataSource } from "~/utils/canvas/data.ts";
import TextNodeView from "./nodes/TextNodeView.vue";
import BannerNodeView from "./nodes/BannerNodeView.vue";
import ShapeNodeView from "./nodes/ShapeNodeView.vue";
import ImageNodeView from "./nodes/ImageNodeView.vue";
import FoodItemNodeView from "./nodes/FoodItemNodeView.vue";
import FoodGridNodeView from "./nodes/FoodGridNodeView.vue";
import SectionNodeView from "./nodes/SectionNodeView.vue";

const props = defineProps<{
  node: CanvasNode;
  mode: LayoutMode;
  data: MenuDataSource;
  frameWidth?: number;
}>();

const positioned = computed(() => props.mode === "canvas");
const style = computed(() =>
  positioned.value
    ? {
        position: "absolute",
        left: `${props.node.x}px`,
        top: `${props.node.y}px`,
        width: `${props.node.w}px`,
        height: `${props.node.h}px`,
        zIndex: props.node.z,
        transform: `rotate(${props.node.rotation}deg)`,
        transformOrigin: "center",
      }
    : { position: "relative", width: "100%" },
);
</script>

<template>
  <div v-if="node.visible" class="node" :data-node-id="node.id" :style="style">
    <TextNodeView v-if="node.type === 'text'" :node="node" :frame-width="frameWidth" />
    <BannerNodeView v-else-if="node.type === 'banner'" :node="node" />
    <ShapeNodeView v-else-if="node.type === 'shape'" :node="node" />
    <ImageNodeView v-else-if="node.type === 'image'" :node="node" />
    <FoodItemNodeView v-else-if="node.type === 'foodItem'" :node="node" :data="data" />
    <FoodGridNodeView v-else-if="node.type === 'foodGrid'" :node="node" :data="data" />
    <SectionNodeView v-else-if="node.type === 'section'" :node="node" />
  </div>
</template>

<style scoped>
.node { box-sizing: border-box; }
</style>
