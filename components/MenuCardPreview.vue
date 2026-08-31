<script setup lang="ts">
// ============================================================================
// MenuCardPreview — live menu-card preview, the right pane of every events
// form. Faithful port of the reference admin/MenuCardPreview: branded card,
// serif headline, dishes grouped by category with price leaders, summed
// à-la-carte value. Inputs on the left are the controls; this is the evidence.
// ============================================================================
import { useLocale } from "~/composables/useLocale.ts";
import type { Category, MenuItem } from "~/utils/types.ts";

const props = defineProps<{
  title: string;
  subtitle?: string;
  priceLine?: string;
  pickedItemIds: string[];
  menuCategories: { category: Category; items: MenuItem[] }[];
}>();

const locale = useLocale();

const picked = computed(() => new Set(props.pickedItemIds));
const groups = computed(() =>
  props.menuCategories
    .map((c) => ({
      label: c.category.displayNameLocal || c.category.displayName,
      items: c.items.filter((i) => picked.value.has(i.id)),
    }))
    .filter((g) => g.items.length > 0),
);
const totalValue = computed(() => groups.value.flatMap((g) => g.items).reduce((s, i) => s + i.price, 0));
</script>

<template>
  <aside class="menu-card" :aria-label="locale.t('admin.atCardAriaPreview')">
    <div class="menu-card-brand">FULALA <span class="menu-card-tiger">🐯</span></div>
    <h3 class="menu-card-title">{{ title || locale.t("admin.atCardUntitled") }}</h3>
    <p v-if="subtitle" class="menu-card-subtitle">{{ subtitle }}</p>
    <p v-if="priceLine" class="menu-card-price-line">{{ priceLine }}</p>

    <p v-if="groups.length === 0" class="menu-card-empty">{{ locale.t("admin.atCardEmpty") }}</p>
    <template v-else>
      <div v-for="group in groups" :key="group.label" class="menu-card-group">
        <h4>{{ group.label }}</h4>
        <div v-for="item in group.items" :key="item.id" class="menu-card-dish">
          <span class="dish-name">{{ item.nameLocal || item.name }}</span>
          <span class="dish-leader"></span>
          <span class="dish-price">{{ item.price }} Kč</span>
        </div>
      </div>
      <div class="menu-card-total">
        <span>{{ locale.t("admin.atCardAlacarteValue") }}</span>
        <span>{{ totalValue }} Kč</span>
      </div>
    </template>
  </aside>
</template>

<style scoped>
.menu-card { background: #fffdf8; border: 1px solid #e8e8e4; border-top: 5px solid var(--color-fulala-red); border-radius: 12px; padding: 1.5rem 1.5rem 1.25rem; position: sticky; top: 1rem; }
.menu-card-brand { font-weight: 700; font-size: 0.9rem; letter-spacing: 0.18em; color: var(--color-fulala-red); text-align: center; margin-bottom: 0.875rem; }
.menu-card-tiger { letter-spacing: 0; }
.menu-card-title { font-size: 1.45rem; font-weight: 700; color: #2c2c2c; text-align: center; line-height: 1.2; margin: 0; }
.menu-card-subtitle, .menu-card-price-line { text-align: center; font-size: 0.8125rem; color: #6b6b6b; margin: 0.25rem 0 0; }
.menu-card-price-line { font-weight: 600; color: #2c2c2c; }
.menu-card-empty { margin-top: 1.25rem; text-align: center; font-size: 0.8125rem; color: #b3b3ae; font-style: italic; }
.menu-card-group { margin-top: 1.125rem; }
.menu-card-group h4 { font-size: 0.6875rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: var(--color-fulala-red); margin: 0 0 0.375rem; }
.menu-card-dish { display: flex; align-items: baseline; gap: 6px; font-size: 0.8125rem; color: #2c2c2c; padding: 2px 0; }
.dish-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dish-leader { flex: 1; border-bottom: 1px dotted #d4d4d0; transform: translateY(-3px); min-width: 12px; }
.dish-price { white-space: nowrap; color: #6b6b6b; }
.menu-card-total { display: flex; justify-content: space-between; margin-top: 1.25rem; padding-top: 0.75rem; border-top: 1px solid #e8e8e4; font-size: 0.8125rem; font-weight: 650; color: #2c2c2c; }
@media print {
  .menu-card { position: static; }
}
</style>
