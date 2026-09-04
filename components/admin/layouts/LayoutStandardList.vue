<script setup lang="ts">
// ============================================================================
// LayoutStandardList — vertical list layout with full descriptions. Preview
// renderer for the admin layout page (faithful port of the reference
// DimSumGrid/CardGrid family's standard-list variant).
// ============================================================================
import type { Category, MenuItem } from '~/utils/types.ts'

const _props = defineProps<{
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

const _price = (p: number) => `${p} Kč`
</script>

<template>
  <div class="layout-standard-list">
    <section v-for="(cat, ci) in categories" :key="cat.id" class="category-section">
      <h3 class="category-header">{{ cat.displayName || cat.name }}</h3>
      <div
        v-for="(item, ii) in cat.items"
        :key="item.id"
        class="list-item"
        :class="{ 'is-interactive': interactive }"
        @click="interactive && emit('select', item)"
      >
        <span v-if="config.showItemNumbers" class="item-number">{{ ii + 1 }}.</span>
        <input v-if="config.showCheckboxes" type="checkbox" class="item-checkbox" disabled />
        <div class="item-content">
          <div class="item-row">
            <span class="item-name">{{ item.nameLocal || item.name }}</span>
            <span class="item-price">{{ price(item.price) }}</span>
          </div>
          <p v-if="item.description" class="item-desc">{{ item.description }}</p>
        </div>
      </div>
    </section>
    <p v-if="!categories.length" class="empty">No menu items.</p>
  </div>
</template>

<style scoped>
.layout-standard-list { display: flex; flex-direction: column; gap: 1.25rem; font-size: 0.875rem; }
.category-header { font-size: 1.125rem; font-weight: 700; color: #2c2c2c; margin: 0 0 0.5rem; padding-bottom: 0.25rem; border-bottom: 2px solid var(--color-fulala-red, #E83636); }
.list-item { display: flex; align-items: flex-start; gap: 0.5rem; padding: 0.4rem 0; border-bottom: 1px solid #f0f0f0; }
.list-item.is-interactive { cursor: pointer; border-radius: 8px; padding: 0.5rem; transition: background 0.12s ease; }
.list-item.is-interactive:hover { background: color-mix(in srgb, var(--color-fulala-red, #E83636) 6%, transparent); }
.item-number { color: #6B6B6B; min-width: 1.5rem; }
.item-checkbox { margin-top: 4px; }
.item-content { flex: 1; }
.item-row { display: flex; justify-content: space-between; gap: 0.5rem; }
.item-name { font-weight: 500; color: #2c2c2c; }
.item-price { font-weight: 600; color: #2d5016; white-space: nowrap; }
.item-desc { margin: 0.15rem 0 0; font-size: 0.8rem; color: #6B6B6B; }
.empty { color: #6B6B6B; }
</style>
