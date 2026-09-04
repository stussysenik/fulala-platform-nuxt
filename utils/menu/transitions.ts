// ============================================================================
// Pure, immutable state transitions for the menu builder.
//
// Every function takes the current CategoryGroup[] and returns a BRAND NEW
// array (and new nested objects) — never mutates in place. This is the core
// of the "UI = f(state)" contract: the XState machine context is replaced
// wholesale on each transition, so Vue's reactivity sees a new reference and
// the previous state is always recoverable for rollback.
// ============================================================================
import type { Category, MenuItem } from "~/utils/types.ts";
import { MenuNotFoundError } from "./errors.ts";

export interface CategoryGroup {
  readonly category: Category;
  readonly items: readonly MenuItem[];
}

// ---------------------------------------------------------------------------
// Internal helpers (also immutable)
// ---------------------------------------------------------------------------

function replaceCategory(
  groups: readonly CategoryGroup[],
  catId: string,
  next: Category,
): CategoryGroup[] {
  return groups.map((g) => (g.category.id === catId ? { ...g, category: next } : g));
}

function replaceItems(
  groups: readonly CategoryGroup[],
  catId: string,
  items: readonly MenuItem[],
): CategoryGroup[] {
  return groups.map((g) => (g.category.id === catId ? { ...g, items } : g));
}

// ---------------------------------------------------------------------------
// Item moves (drag & drop)
// ---------------------------------------------------------------------------

/**
 * Move an item from one position to another, possibly across categories.
 * Pure: returns a new groups array. Throws MenuNotFoundError if the item
 * is not present — callers validate before dispatching.
 */
export function moveItem(
  groups: readonly CategoryGroup[],
  itemId: string,
  toCatId: string,
  toIndex: number,
): CategoryGroup[] {
  let moved: MenuItem | undefined;
  // 1. Remove the item from wherever it currently lives.
  const stripped = groups.map((g) => {
    const found = g.items.find((i) => i.id === itemId);
    if (found) {
      moved = { ...found, categoryId: toCatId };
      return { ...g, items: g.items.filter((i) => i.id !== itemId) };
    }
    return g;
  });

  if (!moved) throw new MenuNotFoundError({ id: itemId, kind: "item" });

  // 2. Insert into the target category at the clamped index.
  const insertAt = Math.max(0, Math.min(toIndex, stripped.find((g) => g.category.id === toCatId)?.items.length ?? 0));
  return stripped.map((g) => {
    if (g.category.id !== toCatId) return g;
    const next = [...g.items];
    next.splice(insertAt, 0, moved!);
    return { ...g, items: next };
  });
}

// ---------------------------------------------------------------------------
// Category reorder
// ---------------------------------------------------------------------------

/** Reorder categories, reassigning sortOrder to match the new sequence. */
export function moveCategory(
  groups: readonly CategoryGroup[],
  fromIndex: number,
  toIndex: number,
): CategoryGroup[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= groups.length ||
    toIndex >= groups.length ||
    fromIndex === toIndex
  ) {
    return groups;
  }
  const next = [...groups];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next.map((g, i) => (g.category.sortOrder === i ? g : { ...g, category: { ...g.category, sortOrder: i } }));
}

// ---------------------------------------------------------------------------
// Availability / visibility toggles
// ---------------------------------------------------------------------------

export function withCategoryActive(
  groups: readonly CategoryGroup[],
  catId: string,
  isActive: boolean,
): CategoryGroup[] {
  return replaceCategory(
    groups,
    catId,
    { ...groups.find((g) => g.category.id === catId)!.category, isActive },
  );
}

export function withItemAvailable(
  groups: readonly CategoryGroup[],
  itemId: string,
  isAvailable: boolean,
): CategoryGroup[] {
  return groups.map((g) => {
    const idx = g.items.findIndex((i) => i.id === itemId);
    if (idx === -1) return g;
    const next = [...g.items];
    next[idx] = { ...next[idx], isAvailable };
    return { ...g, items: next };
  });
}

// ---------------------------------------------------------------------------
// Item sortOrder reindex (after a drag, mirror the array order onto sortOrder)
// ---------------------------------------------------------------------------

export function reindexItems(groups: readonly CategoryGroup[]): CategoryGroup[] {
  return groups.map((g) => ({
    ...g,
    items: g.items.map((item, i) => (item.sortOrder === i ? item : { ...item, sortOrder: i })),
  }));
}

export function reindexCategories(groups: readonly CategoryGroup[]): CategoryGroup[] {
  return groups.map((g, i) =>
    g.category.sortOrder === i ? g : { ...g, category: { ...g.category, sortOrder: i } },
  );
}

// ---------------------------------------------------------------------------
// CRUD
// ---------------------------------------------------------------------------

export function addItem(groups: readonly CategoryGroup[], item: MenuItem): CategoryGroup[] {
  return groups.map((g) =>
    g.category.id === item.categoryId ? { ...g, items: [...g.items, item] } : g,
  );
}

export function removeItem(groups: readonly CategoryGroup[], itemId: string): CategoryGroup[] {
  return groups.map((g) => ({ ...g, items: g.items.filter((i) => i.id !== itemId) }));
}

export function patchItem(
  groups: readonly CategoryGroup[],
  itemId: string,
  patch: Partial<MenuItem>,
): CategoryGroup[] {
  return groups.map((g) => {
    const idx = g.items.findIndex((i) => i.id === itemId);
    if (idx === -1) return g;
    const next = [...g.items];
    next[idx] = { ...next[idx], ...patch };
    return { ...g, items: next };
  });
}

export function addCategory(groups: readonly CategoryGroup[], category: Category): CategoryGroup[] {
  return [...groups, { category, items: [] }];
}

export function patchCategory(
  groups: readonly CategoryGroup[],
  catId: string,
  patch: Partial<Category>,
): CategoryGroup[] {
  const existing = groups.find((g) => g.category.id === catId);
  if (!existing) throw new MenuNotFoundError({ id: catId, kind: "category" });
  return replaceCategory(groups, catId, { ...existing.category, ...patch });
}
