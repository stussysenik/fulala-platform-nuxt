// ============================================================================
// Menu API — typed data layer built on Effect.ts.
//
// Every operation is an `Effect<A, MenuError, never>`: it either succeeds
// with an `A` or fails with a typed `MenuError`. No thrown exceptions escape,
// no silent catches. The XState machine consumes these via `Effect.runPromise`,
// so failures surface as invoke `onError` transitions the UI can render.
// ============================================================================
import { Effect } from 'effect'
import type { Category, MenuItem } from '~/utils/types.ts'
import { MenuApiError, MenuValidationError } from './errors.ts'
import type { CategoryGroup } from './transitions.ts'

// ---------------------------------------------------------------------------
// Low-level fetch helper
// ---------------------------------------------------------------------------

function fetchEffect<T>(input: string, init?: RequestInit): Effect.Effect<T, MenuApiError> {
  return Effect.tryPromise({
    try: () => $fetch<T>(input, init) as Promise<T>,
    catch: cause => new MenuApiError({ endpoint: input, cause }),
  })
}

// ---------------------------------------------------------------------------
// Loads
// ---------------------------------------------------------------------------

interface RawMenuCategory {
  category: Category
  items: MenuItem[]
}

/** Load all menu items grouped by category, and merge in inactive categories (empty items). */
export const loadMenu = Effect.gen(function* () {
  const data = yield* fetchEffect<RawMenuCategory[]>('/api/menu?all=1')
  const allCats = yield* fetchEffect<Category[]>('/api/menu/categories/all')

  const byId = new Map(data.map(d => [d.category.id, d.items]))
  const merged: CategoryGroup[] = allCats
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(cat => ({
      category: cat,
      items: byId.get(cat.id) ?? [],
    }))

  return merged
})

// ---------------------------------------------------------------------------
// Reorder persistence
// ---------------------------------------------------------------------------

export const persistItemOrder = (orderedIds: readonly string[]) =>
  Effect.tryPromise({
    try: () =>
      $fetch('/api/customizer/reorder', {
        method: 'POST',
        body: { orderedIds },
      }) as Promise<{ ok: boolean }>,
    catch: cause => new MenuApiError({ endpoint: 'customizer/reorder', cause }),
  })

export const persistCategoryOrder = (orderedIds: readonly string[]) =>
  Effect.tryPromise({
    try: () =>
      $fetch('/api/menu/categories/reorder', {
        method: 'POST',
        body: { orderedIds },
      }) as Promise<{ ok: boolean }>,
    catch: cause => new MenuApiError({ endpoint: 'menu/categories/reorder', cause }),
  })

// ---------------------------------------------------------------------------
// Toggles
// ---------------------------------------------------------------------------

export const toggleCategoryActive = (catId: string, isActive: boolean) =>
  fetchEffect(`/api/menu/categories/${catId}/toggle`, {
    method: 'PATCH',
    body: { isActive },
  })

export const toggleItemAvailable = (itemId: string) =>
  fetchEffect(`/api/customizer/${itemId}/toggle`, { method: 'PATCH' })

// ---------------------------------------------------------------------------
// Item CRUD
// ---------------------------------------------------------------------------

export interface CreateItemInput {
  readonly name: string
  readonly price: number
  readonly categoryId: string
}

function assertPositivePrice(price: number): Effect.Effect<number, MenuValidationError> {
  if (!Number.isInteger(price) || price < 0) {
    return Effect.fail(new MenuValidationError({ message: 'Price must be a whole number ≥ 0' }))
  }
  return Effect.succeed(price)
}

export const createItem = (input: CreateItemInput) =>
  Effect.gen(function* () {
    const price = yield* assertPositivePrice(input.price)
    if (!input.name.trim()) {
      return yield* Effect.fail(new MenuValidationError({ message: 'Item name is required' }))
    }
    const res = yield* fetchEffect<{ item: MenuItem }>('/api/menu', {
      method: 'POST',
      body: { name: input.name.trim(), price, categoryId: input.categoryId, isAvailable: true },
    })
    return res.item
  })

export const patchItem = (id: string, body: Record<string, unknown>) =>
  fetchEffect(`/api/customizer/${id}`, { method: 'PATCH', body })

export const deleteItem = (id: string) => fetchEffect(`/api/customizer/${id}`, { method: 'DELETE' })

// ---------------------------------------------------------------------------
// Category CRUD
// ---------------------------------------------------------------------------

export interface CategoryInput {
  readonly name: string
  readonly displayName: string
  readonly displayNameLocal?: string
  readonly subtitle?: string
  readonly sortOrder: number
}

export const createCategory = (input: CategoryInput) =>
  Effect.gen(function* () {
    if (!input.name.trim() || !input.displayName.trim()) {
      return yield* Effect.fail(
        new MenuValidationError({ message: 'Category slug and display name are required' }),
      )
    }
    const res = yield* fetchEffect<{ category: Category }>('/api/menu/categories', {
      method: 'POST',
      body: { ...input, name: input.name.trim(), displayName: input.displayName.trim() },
    })
    return res.category
  })

export const patchCategory = (id: string, body: Record<string, unknown>) =>
  fetchEffect(`/api/menu/categories/${id}`, { method: 'PATCH', body })

// ---------------------------------------------------------------------------
// Audit history — retraceable record of every mutation, per any user.
// ---------------------------------------------------------------------------

export interface MenuAuditEntry {
  readonly id: string
  readonly at: number
  readonly actorId: string
  readonly actorRole: string
  readonly actorName: string | null
  readonly entityType: 'item' | 'category'
  readonly entityId: string
  readonly action: 'create' | 'update' | 'delete' | 'toggle' | 'reorder'
  readonly before: unknown | null
  readonly after: unknown | null
  readonly hash: string
  readonly prevHash: string
}

export interface MenuAuditQuery {
  readonly entityType?: 'item' | 'category'
  readonly entityId?: string
  readonly actorId?: string
  readonly action?: string
  readonly since?: number
  readonly limit?: number
}

/** Load the menu audit history, newest first, optionally filtered. */
export const loadMenuAudit = (query: MenuAuditQuery = {}) =>
  fetchEffect<{ entries: MenuAuditEntry[] }>(
    '/api/menu/audit?' +
      new URLSearchParams(
        Object.entries({
          entityType: query.entityType,
          entityId: query.entityId,
          actorId: query.actorId,
          action: query.action,
          since: query.since !== undefined ? String(query.since) : undefined,
          limit: query.limit !== undefined ? String(query.limit) : undefined,
        }).filter(([, v]) => v !== undefined) as [string, string][],
      ).toString(),
  ).pipe(Effect.map(res => res.entries))
