<script setup lang="ts">
// ============================================================================
// LayoutTraditionalChinese — ornamental dim-sum order sheet with a decorative
// header and color scheme. Preview renderer for the admin layout page.
// ============================================================================
import type { Category, MenuItem } from "~/utils/types.ts";

const props = defineProps<{
  categories: (Category & { items: MenuItem[] })[];
  config: {
    columnsPerRow?: number; showImages?: boolean; categoryStyle?: "header" | "tabs" | "colored";
    showItemNumbers?: boolean; showCheckboxes?: boolean; showQuantityInput?: boolean;
    colorScheme?: "classic-red" | "jade-green" | "gold";
  };
  interactive?: boolean;
}>();

const emit = defineEmits<{ select: [item: MenuItem] }>();

const scheme = computed(() => {
  const s = props.config.colorScheme || "classic-red";
  return ({
    "classic-red": { accent: "#b91c1c", bg: "#fff7ed", border: "#fed7aa", ornament: "龍" },
    "jade-green": { accent: "#15803d", bg: "#f0fdf4", border: "#bbf7d0", ornament: "鳳" },
    "gold": { accent: "#a16207", bg: "#fffbeb", border: "#fde68a", ornament: "福" },
  })[s];
});

const price = (p: number) => `${p} Kč`;
const bannerTitle = "點心菜單";
</script>

<template>
  <div class="layout-traditional" :style="{ background: scheme.bg, borderColor: scheme.border }">
    <div class="traditional-banner" :style="{ borderColor: scheme.accent }">
      <span class="ornament" :style="{ color: scheme.accent }">{{ scheme.ornament }}</span>
      <span class="banner-title" :style="{ color: scheme.accent }">{{ bannerTitle }}</span>
      <span class="ornament" :style="{ color: scheme.accent }">{{ scheme.ornament }}</span>
    </div>
    <section v-for="cat in categories" :key="cat.id" class="category-section">
      <h3 class="category-header" :style="{ color: scheme.accent }">{{ cat.displayName || cat.name }}</h3>
      <div class="traditional-list">
        <div
          v-for="(item, ii) in cat.items"
          :key="item.id"
          class="trad-row"
          :class="{ 'is-interactive': interactive }"
          :style="{ borderColor: scheme.border }"
          @click="interactive && emit('select', item)"
        >
          <input v-if="config.showCheckboxes" type="checkbox" class="trad-checkbox" disabled />
          <span v-if="config.showItemNumbers" class="trad-number" :style="{ color: scheme.accent }">{{ ii + 1 }}</span>
          <span class="trad-name">{{ item.nameLocal || item.name }}</span>
          <span class="trad-dots" :style="{ borderColor: scheme.accent }" />
          <span class="trad-price" :style="{ color: scheme.accent }">{{ price(item.price) }}</span>
          <input v-if="config.showQuantityInput" type="number" min="0" class="trad-qty" disabled placeholder="—" />
        </div>
      </div>
    </section>
    <p v-if="!categories.length" class="empty">No menu items.</p>
  </div>
</template>

<style scoped>
.layout-traditional { border: 2px solid; border-radius: 10px; padding: 1rem; font-size: 0.8rem; }
.traditional-banner { display: flex; align-items: center; justify-content: center; gap: 0.75rem; padding-bottom: 0.5rem; margin-bottom: 0.75rem; border-bottom: 2px solid; }
.ornament { font-size: 1.5rem; font-weight: 700; }
.banner-title { font-size: 1.1rem; font-weight: 700; letter-spacing: 0.1em; }
.category-section { margin-bottom: 1rem; }
.category-header { font-size: 1rem; font-weight: 700; margin: 0 0 0.4rem; }
.traditional-list { display: flex; flex-direction: column; }
.trad-row { display: flex; align-items: center; gap: 0.4rem; padding: 0.35rem 0; border-bottom: 1px dotted; }
.trad-row.is-interactive { cursor: pointer; transition: background 0.12s ease; border-radius: 6px; padding: 0.35rem 0.25rem; }
.trad-row.is-interactive:hover { background: color-mix(in srgb, var(--color-fulala-red, #E83636) 8%, transparent); }
.trad-checkbox { width: 16px; height: 16px; }
.trad-number { font-weight: 700; min-width: 1.2rem; }
.trad-name { font-weight: 500; color: #2c2c2c; }
.trad-dots { flex: 1; border-bottom: 1.5px dotted; margin: 0 0.25rem; }
.trad-price { font-weight: 700; white-space: nowrap; }
.trad-qty { width: 2rem; padding: 0.1rem 0.25rem; border: 1px solid #E8E8E4; border-radius: 4px; text-align: center; }
.empty { color: #6B6B6B; }
</style>
