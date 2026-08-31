<script setup lang="ts">
/**
 * Food-item node — one dish, bound by id and resolved through the data port.
 * Faithful port of the reference FoodItemNodeView.svelte.
 */
import { computed } from "vue";
import type { FoodItemNode } from "~/utils/canvas/document.ts";
import type { MenuDataSource } from "~/utils/canvas/data.ts";
import FoodCard from "./FoodCard.vue";

const props = defineProps<{ node: FoodItemNode; data: MenuDataSource }>();
const item = computed(() => (props.node.menuItemId ? props.data.item(props.node.menuItemId) : undefined));
</script>

<template>
  <FoodCard
    v-if="item"
    :item="item"
    :show-photo="node.showPhoto"
    :show-price="node.showPrice"
    :show-chinese="node.showChinese"
  />
  <div v-else class="unbound">Pick a dish</div>
</template>

<style scoped>
.unbound { display: flex; align-items: center; justify-content: center; height: 100%; min-height: 80px; border: 1px dashed #d9d5ca; border-radius: 12px; color: #b6b1a6; font: 500 14px "DM Mono", monospace; }
</style>
