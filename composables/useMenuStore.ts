// ============================================================================
// Menu store — the single source of truth for menu management. Full CRUD that
// syncs every change to the database. Think of it as the kindergarten teacher
// taking attendance: every meal accounted for, every change logged.
//
// Usage:
//   const menu = useMenuStore();
//   await menu.load();
//   menu.itemsByCategory;  // reactive grouped list
//   await menu.createItem({ name: "New Dish", price: 189, categoryId: "cat-rice" });
//   await menu.updateItem("item-1", { price: 199 });
//   await menu.archiveItem("item-1");
//   await menu.toggleAvailable("item-1");
// ============================================================================

import type { Category, MenuItem } from "~/utils/types.ts";

export interface MenuItemWithTimestamps extends MenuItem {
  createdAt: number;
  updatedAt: number;
}

export interface MenuCategoryGroup {
  category: Category;
  items: MenuItem[];
}

// Module-level state — singleton across the app
const categories = ref<Category[]>([]);
const items = ref<MenuItemWithTimestamps[]>([]);
const loaded = ref(false);
const loading = ref(false);
const saving = ref(false);

// Derived: items grouped by active category, sorted
const itemsByCategory = computed<MenuCategoryGroup[]>(() => {
  return categories.value
    .filter((c) => c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => ({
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

// Derived: stats for dashboard
const stats = computed(() => {
  const all = items.value.filter((i) => !i.archivedAt);
  const available = all.filter((i) => i.isAvailable);
  return {
    total: all.length,
    available: available.length,
    unavailable: all.length - available.length,
    categories: categories.value.filter((c) => c.isActive).length,
  };
});

function rowToMenuItem(r: Record<string, unknown>): MenuItemWithTimestamps {
  return {
    id: r.id as string, name: r.name as string, description: r.description as string | undefined,
    price: r.price as number, categoryId: r.categoryId as string, isAvailable: Boolean(r.isAvailable),
    archivedAt: r.archivedAt as number | undefined, sortOrder: r.sortOrder as number,
    imageUrl: r.imageUrl as string | undefined, allergens: r.allergens ? JSON.parse(r.allergens as string) : [],
    nameLocal: r.nameLocal as string | undefined, nameChinese: r.nameChinese as string | undefined,
    signatureEmoji: r.signatureEmoji as string | undefined, quantity: r.quantity as string | undefined,
    isSweet: Boolean(r.isSweet), isFeatured: Boolean(r.isFeatured), isGlutenFree: Boolean(r.isGlutenFree),
    portionGrams: r.portionGrams as number | undefined, servingSize: r.servingSize as string | undefined,
    priceTiers: r.priceTiers ? JSON.parse(r.priceTiers as string) : undefined,
    itemCode: r.itemCode as string | undefined,
    optionGroups: r.optionGroups ? JSON.parse(r.optionGroups as string) : undefined,
    dietaryTags: r.dietaryTags ? JSON.parse(r.dietaryTags as string) : undefined,
    createdAt: r.createdAt as number, updatedAt: r.updatedAt as number,
  };
}

function rowToCategory(r: Record<string, unknown>): Category {
  return {
    id: r.id as string, name: r.name as string, displayName: r.displayName as string,
    displayNameLocal: r.displayNameLocal as string | undefined, subtitle: r.subtitle as string | undefined,
    sortOrder: r.sortOrder as number, isActive: Boolean(r.isActive),
  };
}

export function useMenuStore() {
  /**
   * Load all menu data from the server. Call once per page/session.
   * Subsequent calls are no-ops unless `force` is true.
   */
  async function load(force = false) {
    if (loaded.value && !force) return;
    if (loading.value) return;
    loading.value = true;
    try {
      const data = await $fetch<MenuCategoryGroup[]>("/api/menu");
      categories.value = data.map((d) => d.category);
      items.value = data.flatMap((d) => d.items).map((i) => ({
        ...i, createdAt: (i as unknown as { createdAt?: number }).createdAt ?? Date.now(),
        updatedAt: (i as unknown as { updatedAt?: number }).updatedAt ?? Date.now(),
      }));
      loaded.value = true;
    } catch {
      // silent fail — UI handles empty state
    } finally {
      loading.value = false;
    }
  }

  /** Reload from server — use after mutations to guarantee fresh state. */
  async function refresh() {
    loaded.value = false;
    await load(true);
  }

  // --- CRUD: Items -------------------------------------------------------

  async function createItem(input: {
    name: string; price: number; categoryId: string; description?: string;
    isAvailable?: boolean; sortOrder?: number; imageUrl?: string;
    nameLocal?: string; nameChinese?: string; signatureEmoji?: string;
    quantity?: string; isSweet?: boolean; isFeatured?: boolean; isGlutenFree?: boolean;
    allergens?: string[]; dietaryTags?: string[];
  }): Promise<MenuItem> {
    saving.value = true;
    try {
      const res = await $fetch<{ ok: true; item: MenuItem }>("/api/menu", {
        method: "POST",
        body: input,
      });
      await refresh();
      return res.item;
    } finally {
      saving.value = false;
    }
  }

  async function updateItem(id: string, patch: {
    name?: string; price?: number; isAvailable?: boolean;
    sortOrder?: number; description?: string; isFeatured?: boolean;
  }): Promise<void> {
    saving.value = true;
    try {
      await $fetch(`/api/customizer/${id}`, { method: "PATCH", body: patch });
      await refresh();
    } finally {
      saving.value = false;
    }
  }

  async function archiveItem(id: string): Promise<void> {
    saving.value = true;
    try {
      await $fetch(`/api/customizer/${id}`, { method: "DELETE" });
      await refresh();
    } finally {
      saving.value = false;
    }
  }

  async function toggleAvailable(id: string): Promise<void> {
    const item = itemMap.value.get(id);
    if (!item) return;
    // Optimistic update
    item.isAvailable = !item.isAvailable;
    try {
      await $fetch(`/api/customizer/${id}/toggle`, { method: "PATCH" });
    } catch {
      // Rollback on failure
      item.isAvailable = !item.isAvailable;
    }
  }

  async function reorderItems(orderedIds: string[]): Promise<void> {
    await $fetch("/api/customizer/reorder", { method: "POST", body: { orderedIds } });
    await refresh();
  }

  // --- CRUD: Categories --------------------------------------------------

  async function createCategory(input: {
    name: string; displayName: string; displayNameLocal?: string;
    subtitle?: string; sortOrder?: number;
  }): Promise<Category> {
    saving.value = true;
    try {
      const res = await $fetch<{ ok: true; category: Category }>("/api/menu/categories", {
        method: "POST",
        body: input,
      });
      await refresh();
      return res.category;
    } finally {
      saving.value = false;
    }
  }

  async function updateCategory(id: string, patch: {
    name?: string; displayName?: string; displayNameLocal?: string;
    subtitle?: string; sortOrder?: number; isActive?: boolean;
  }): Promise<void> {
    saving.value = true;
    try {
      await $fetch(`/api/menu/categories/${id}`, { method: "PATCH", body: patch });
      await refresh();
    } finally {
      saving.value = false;
    }
  }

  // --- Lookup helpers ----------------------------------------------------

  function getById(id: string): MenuItem | undefined {
    return itemMap.value.get(id);
  }

  function getItemsByCategory(categoryName: string): MenuCategoryGroup | undefined {
    return itemsByCategory.value.find((c) => c.category.name === categoryName);
  }

  return {
    // State (reactive refs — read-only from outside)
    categories: computed(() => categories.value),
    items: computed(() => items.value.filter((i) => !i.archivedAt)),
    itemsByCategory,
    itemMap,
    stats,
    loaded: computed(() => loaded.value),
    loading: computed(() => loading.value),
    saving: computed(() => saving.value),
    // Actions
    load,
    refresh,
    createItem,
    updateItem,
    archiveItem,
    toggleAvailable,
    reorderItems,
    createCategory,
    updateCategory,
    // Lookups
    getById,
    getItemsByCategory,
  };
}
