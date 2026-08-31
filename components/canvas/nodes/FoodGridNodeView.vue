<script setup lang="ts">
/**
 * Food-grid node — a category rendered as a grid/list of dishes. Faithful port
 * of the reference FoodGridNodeView.svelte.
 */
import { computed } from "vue";
import type { FoodGridNode } from "~/utils/canvas/document.ts";
import type { MenuDataSource, MenuItemView } from "~/utils/canvas/data.ts";
import FoodCard from "./FoodCard.vue";

const props = defineProps<{ node: FoodGridNode; data: MenuDataSource }>();

function ordered(items: MenuItemView[], order: string[]): MenuItemView[] {
  if (order.length === 0) return items;
  const byId = new Map(items.map((i) => [i.id, i]));
  const picked = order.map((id) => byId.get(id)).filter((i): i is MenuItemView => Boolean(i));
  const rest = items.filter((i) => !order.includes(i.id));
  return [...picked, ...rest];
}

const all = computed(() => (props.node.categoryName ? props.data.itemsInCategory(props.node.categoryName).filter((i) => i.available) : []));
const items = computed(() => {
  const o = ordered(all.value, props.node.itemOrder);
  return props.node.maxItems > 0 ? o.slice(0, props.node.maxItems) : o;
});
const columns = computed(() => (props.node.columns > 0 ? props.node.columns : 1));
</script>

<template>
  <div class="food-grid" :style="{ 'grid-template-columns': `repeat(${columns}, 1fr)`, gap: `${node.gap}px` }">
    <FoodCard
      v-for="it in items"
      :key="it.id"
      :item="it"
      :show-photo="node.showPhotos"
      :photos-only="node.photosOnly"
      :photo-size="node.photoSize"
      :show-price="node.showPrices"
      :show-chinese="node.showChinese"
      :leader="node.leader"
    />
    <div v-if="items.length === 0" class="grid-empty">No dishes in “{{ node.categoryName || 'category' }}”.</div>
  </div>
</template>

<style scoped>
.food-grid { display: grid; width: 100%; }
.grid-empty { grid-column: 1 / -1; padding: 24px; text-align: center; color: #b6b1a6; font: 500 14px "DM Mono", monospace; }
</style>
