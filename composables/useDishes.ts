// ============================================================================
// Centralized dish store — the single source of truth for all food data.
// Every component reads from here. Fetch once, use everywhere.
// Minimal: just Vue reactivity + one fetch. No heavy state libs needed.
// ============================================================================

import type { Category, MenuItem } from "~/utils/types.ts";

export interface DishCategory {
  category: Category;
  items: MenuItem[];
}

const categories = ref<Category[]>([]);
const items = ref<MenuItem[]>([]);
const loaded = ref(false);
const loading = ref(false);

// Derived: items grouped by category, sorted
const byCategory = computed<DishCategory[]>(() => {
  return categories.value.map((c) => ({
    category: c,
    items: items.value
      .filter((i) => i.categoryId === c.id && !i.archivedAt)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  }));
});

// Derived: flat item lookup by id
const itemMap = computed(() => {
  const m = new Map<string, MenuItem>();
  for (const it of items.value) m.set(it.id, it);
  return m;
});

// Derived: only available items
const availableItems = computed(() => items.value.filter((i) => i.isAvailable && !i.archivedAt));

// Derived: featured items
const featured = computed(() => items.value.filter((i) => i.isFeatured && i.isAvailable));

export function useDishes() {
  async function load(force = false) {
    if (loaded.value && !force) return;
    if (loading.value) return;
    loading.value = true;
    try {
      const data = await $fetch<DishCategory[]>("/api/menu");
      categories.value = data.map((d) => d.category);
      items.value = data.flatMap((d) => d.items);
      loaded.value = true;
    } catch {
      // silent fail — UI handles empty state
    } finally {
      loading.value = false;
    }
  }

  function getById(id: string): MenuItem | undefined {
    return itemMap.value.get(id);
  }

  function getByCategory(categoryName: string): DishCategory | undefined {
    return byCategory.value.find((c) => c.category.name === categoryName);
  }

  return {
    // state
    categories: computed(() => categories.value),
    items: computed(() => items.value),
    byCategory,
    availableItems,
    featured,
    loaded: computed(() => loaded.value),
    loading: computed(() => loading.value),
    // actions
    load,
    getById,
    getByCategory,
    refresh: () => load(true),
  };
}
