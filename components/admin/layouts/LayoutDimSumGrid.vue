<script setup lang="ts">
// ============================================================================
// LayoutDimSumGrid — checkbox-style grid with item numbers, the classic dim-sum
// order-sheet look. Preview renderer for the admin layout page.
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

const _cols = computed(() => props.config.columnsPerRow || 2)
const _price = (p: number) => `${p} Kč`
</script>

<template>
  <div class="layout-dimsum">
    <section v-for="cat in categories" :key="cat.id" class="category-section">
      <h3 class="category-header">{{ cat.displayName || cat.name }}</h3>
      <div class="dimsum-grid" :style="{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }">
        <div
          v-for="(item, ii) in cat.items"
          :key="item.id"
          class="dimsum-cell"
          :class="{ 'is-interactive': interactive }"
          @click="interactive && emit('select', item)"
        >
          <input v-if="config.showCheckboxes" type="checkbox" class="cell-checkbox" disabled />
          <span v-if="config.showItemNumbers" class="cell-number">{{ ii + 1 }}</span>
          <span class="cell-name">{{ item.nameLocal || item.name }}</span>
          <span class="cell-price">{{ price(item.price) }}</span>
        </div>
      </div>
    </section>
    <p v-if="!categories.length" class="empty">No menu items.</p>
  </div>
</template>

<style scoped>
.layout-dimsum { display: flex; flex-direction: column; gap: 1.25rem; font-size: 0.8rem; }
.category-header { font-size: 1rem; font-weight: 700; color: #2c2c2c; margin: 0 0 0.5rem; padding-bottom: 0.25rem; border-bottom: 2px solid var(--color-fulala-red, #E83636); }
.dimsum-grid { display: grid; gap: 0.4rem; }
.dimsum-cell { display: flex; align-items: center; gap: 0.4rem; padding: 0.4rem 0.5rem; background: #fff; border: 1px solid #E8E8E4; border-radius: 6px; }
.dimsum-cell.is-interactive { cursor: pointer; transition: border-color 0.12s ease, background 0.12s ease; }
.dimsum-cell.is-interactive:hover { border-color: var(--color-fulala-red, #E83636); background: color-mix(in srgb, var(--color-fulala-red, #E83636) 6%, transparent); }
.cell-checkbox { width: 16px; height: 16px; }
.cell-number { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 50%; background: #f0f0f0; font-size: 0.7rem; font-weight: 600; color: #525252; }
.cell-name { flex: 1; font-weight: 500; color: #2c2c2c; }
.cell-price { font-weight: 600; color: #2d5016; white-space: nowrap; }
.empty { color: #6B6B6B; }
</style>
