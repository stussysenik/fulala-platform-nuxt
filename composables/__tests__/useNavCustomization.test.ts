// Unit tests for useNavCustomization — imports the REAL composable.
// Regression cover: stale localStorage (older schema, orphan ids, garbage
// entries) must never blank the sidebar — sanitize + fall back to defaults.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// ── Mock localStorage ──
const storage: Record<string, string> = {}
const mockLocalStorage = {
  getItem: (key: string) => storage[key] ?? null,
  setItem: (key: string, val: string) => {
    storage[key] = val
  },
  removeItem: (key: string) => {
    delete storage[key]
  },
  clear: () => {
    for (const k in storage) delete storage[k]
  },
}

const STORAGE_KEY = 'fulala:admin-nav'

// Fresh module state per test — the composable holds module-level singletons
async function freshNav() {
  vi.resetModules()
  const mod = await import('../useNavCustomization.ts')
  return mod.useNavCustomization()
}

describe('useNavCustomization', () => {
  beforeEach(() => {
    mockLocalStorage.clear()
    vi.stubGlobal('window', {})
    vi.stubGlobal('localStorage', mockLocalStorage)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns defaults when localStorage is empty', async () => {
    const nav = await freshNav()
    expect(nav.items.value.length).toBe(11)
    expect(nav.groupedItems.value.length).toBe(4)
  })

  it('merges stored items with new defaults', async () => {
    mockLocalStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        {
          id: 'dashboard',
          to: '/admin',
          labelKey: 'admin.dashboard',
          icon: 'PhHouse',
          sectionId: 'overview',
          visible: false,
          sortOrder: 0,
        },
      ]),
    )
    const nav = await freshNav()
    // 1 stored + 10 appended defaults
    expect(nav.items.value.length).toBe(11)
    const dashboard = nav.items.value.find(i => i.id === 'dashboard')
    expect(dashboard?.visible).toBe(false) // explicit user choice preserved
  })

  it('stale entries with missing fields are repaired, not dropped', async () => {
    // Old schema: no sectionId / visible / icon / sortOrder
    mockLocalStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([{ id: 'menu', to: '/admin/menu' }]),
    )
    const nav = await freshNav()
    const menu = nav.items.value.find(i => i.id === 'menu')
    expect(menu).toBeDefined()
    expect(menu?.sectionId).toBe('operations')
    expect(menu?.visible).toBe(true) // missing flag = stale, NOT hidden
    expect(menu?.icon).toBe('PhKnife')
    // Sidebar still renders groups
    expect(nav.groupedItems.value.length).toBeGreaterThan(0)
  })

  it('entries with renamed/unknown sections fall back to their default section', async () => {
    mockLocalStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        {
          id: 'board',
          to: '/admin/board',
          labelKey: 'admin.board',
          icon: 'PhKanban',
          sectionId: 'kitchen-stuff-v1',
          visible: true,
          sortOrder: 2,
        },
      ]),
    )
    const nav = await freshNav()
    const board = nav.items.value.find(i => i.id === 'board')
    expect(board?.sectionId).toBe('operations')
  })

  it('garbage entries are dropped; unrecoverable payload falls back to defaults', async () => {
    mockLocalStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([null, 42, 'nope', { foo: 'bar' }, { id: '', to: '' }]),
    )
    const nav = await freshNav()
    expect(nav.items.value.length).toBe(11)
    expect(nav.groupedItems.value.length).toBe(4)
  })

  it('explicit visible=false is respected (user intent, not stale data)', async () => {
    const nav = await freshNav()
    for (const item of nav.items.value) nav.toggleVisible(item.id)
    const nav2 = await freshNav()
    expect(nav2.visibleItems.value.length).toBe(0)
    expect(nav2.groupedItems.value.length).toBe(0)
  })

  it('SSR (no window) returns defaults', async () => {
    vi.unstubAllGlobals()
    const nav = await freshNav()
    expect(nav.items.value.length).toBe(11)
  })
})
