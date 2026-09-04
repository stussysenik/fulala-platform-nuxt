<script setup lang="ts">
/**
 * FoodCard — presentational dish card shared by the food-item and food-grid
 * nodes. Pure props, so it renders identically in the editor, on the TV, and in
 * an export. Faithful port of the reference FoodCard.svelte.
 */
import type { MenuItemView } from '~/utils/canvas/data.ts'

const _props = withDefaults(
  defineProps<{
    item: MenuItemView
    showPhoto?: boolean
    showPrice?: boolean
    showChinese?: boolean
    photoSize?: 's' | 'm' | 'l'
    leader?: boolean
    photosOnly?: boolean
  }>(),
  {
    showPhoto: true,
    showPrice: true,
    showChinese: true,
    photoSize: 'm',
    leader: false,
    photosOnly: false,
  },
)

const _PHOTO_PX = { s: 120, m: 180, l: 240 } as const
</script>

<template>
  <div v-if="photosOnly" class="photo-tile">
    <img v-if="item.imageUrl" :src="item.imageUrl" alt="" />
    <span v-else class="photo-empty">—</span>
  </div>
  <div v-else class="food-card">
    <div v-if="showPhoto" class="photo" :style="{ width: `${PHOTO_PX[photoSize]}px`, height: `${PHOTO_PX[photoSize]}px` }">
      <img v-if="item.imageUrl" :src="item.imageUrl" alt="" />
      <span v-else class="photo-empty">—</span>
    </div>
    <div class="body">
      <div class="names">
        <span class="name">{{ item.nameLocal || item.name }}</span>
        <span v-if="item.nameLocal && item.nameLocal !== item.name" class="name-en">{{ item.name }}</span>
        <span v-if="showChinese && item.nameChinese" class="name-zh">{{ item.nameChinese }}</span>
      </div>
      <div v-if="item.allergenCodes && item.allergenCodes.length" class="allergens">{{ item.allergenCodes.join(" · ") }}</div>
    </div>
    <div class="spacer" :class="{ 'leader-dots': leader }" aria-hidden="true"></div>
    <div v-if="showPrice" class="price">{{ item.price }}</div>
  </div>
</template>

<style scoped>
.photo-tile { width: 100%; aspect-ratio: 1; border-radius: 12px; overflow: hidden; background: #f1efe9; display: flex; align-items: center; justify-content: center; }
.photo-tile img { width: 100%; height: 100%; object-fit: cover; display: block; }
.food-card { display: flex; align-items: center; gap: 20px; padding: 16px; border-radius: 12px; }
.photo { flex-shrink: 0; border-radius: 12px; overflow: hidden; background: #f1efe9; display: flex; align-items: center; justify-content: center; }
.photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
.photo-empty { color: #c8c3b8; font-size: 32px; }
.body { flex: 0 1 auto; min-width: 0; }
.spacer { flex: 1 1 auto; align-self: stretch; min-width: 16px; }
.leader-dots { align-self: auto; margin-bottom: 12px; border-bottom: 2px dotted color-mix(in srgb, var(--color-text, #2c2c2c) 35%, transparent); }
.names { display: flex; flex-direction: column; gap: 2px; }
.name { font-family: var(--font-display, "Cormorant Garamond", serif); font-size: 40px; font-weight: 600; color: var(--color-text, #2c2c2c); line-height: 1.1; }
.name-en { font-family: var(--font-body, "Inter", sans-serif); font-size: 28px; color: var(--color-text-muted, #6b6b6b); }
.name-zh { font-size: 30px; color: var(--color-text-muted, #6b6b6b); }
.allergens { margin-top: 6px; font-family: "DM Mono", monospace; font-size: 22px; color: #9a958b; }
.price { flex-shrink: 0; font-family: "DM Mono", monospace; font-size: 44px; font-weight: 500; color: var(--color-accent, #e83636); }
</style>
