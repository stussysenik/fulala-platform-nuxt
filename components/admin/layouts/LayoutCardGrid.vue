<script setup lang="ts">
// ============================================================================
// LayoutCardGrid — Pinterest-style image cards in a responsive grid. Preview
// renderer for the admin layout page.
// ============================================================================
import type { Category, MenuItem } from '~/utils/types.ts'

const props = defineProps<{
  categories: (Category & { items: MenuItem[] })[]
  config: {
    columnsPerRow?: number
    showImages?: boolean
    categoryStyle?: 'header' | 'tabs' | 'colored'
    showItemNumbers?: boolean
    showCheckboxes?: boolean
  }
  interactive?: boolean
}>()

const _emit = defineEmits<{ select: [item: MenuItem] }>()

const _cols = computed(() => props.config.columnsPerRow || 3)
const _price = (p: number) => `${p} Kč`
</script>

<template>
  <div class="layout-cardgrid">
    <section v-for="cat in categories" :key="cat.id" class="category-section">
      <h3 class="category-header">{{ cat.displayName || cat.name }}</h3>
      <div class="card-grid" :style="{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }">
        <div
          v-for="item in cat.items"
          :key="item.id"
          class="menu-card"
          :class="{ 'is-interactive': interactive }"
          @click="interactive && emit('select', item)"
        >
          <div v-if="config.showImages" class="card-image">
            <img v-if="item.imageUrl" :src="item.imageUrl" :alt="item.nameLocal || item.name" />
            <div v-else class="card-image-placeholder">{{ item.signatureEmoji || '🍜' }}</div>
          </div>
          <div class="card-body">
            <span class="card-name">{{ item.nameLocal || item.name }}</span>
            <p v-if="item.description" class="card-desc">{{ item.description }}</p>
            <span class="card-price">{{ price(item.price) }}</span>
          </div>
        </div>
      </div>
    </section>
    <p v-if="!categories.length" class="empty">No menu items.</p>
  </div>
</template>

<style scoped>
.layout-cardgrid { display: flex; flex-direction: column; gap: 1.25rem; font-size: 0.8rem; }
.category-header { font-size: 1rem; font-weight: 700; color: #2c2c2c; margin: 0 0 0.5rem; padding-bottom: 0.25rem; border-bottom: 2px solid var(--color-fulala-red, #E83636); }
.card-grid { display: grid; gap: 0.75rem; }
.menu-card { background: #fff; border: 1px solid #E8E8E4; border-radius: 10px; overflow: hidden; display: flex; flex-direction: column; }
.menu-card.is-interactive { cursor: pointer; transition: transform 0.12s ease, box-shadow 0.12s ease, border-color 0.12s ease; }
.menu-card.is-interactive:hover { transform: translateY(-2px); box-shadow: 0 4px 10px -2px rgba(0,0,0,0.12); border-color: var(--color-fulala-red, #E83636); }
.card-image { height: 90px; background: linear-gradient(135deg, #fce4ec, #fff3e0); display: flex; align-items: center; justify-content: center; }
.card-image img { width: 100%; height: 100%; object-fit: cover; }
.card-image-placeholder { font-size: 2rem; }
.card-body { padding: 0.5rem 0.6rem; display: flex; flex-direction: column; gap: 0.2rem; }
.card-name { font-weight: 600; color: #2c2c2c; }
.card-desc { margin: 0; font-size: 0.72rem; color: #6B6B6B; line-height: 1.3; }
.card-price { font-weight: 700; color: #2d5016; margin-top: auto; }
.empty { color: #6B6B6B; }
</style>
