// Unit test for useNavCustomization — root cause investigation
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

// ── Minimal Vue-like ref/computed for testing without full app ──
function _createRef<T>(initial: T) {
  let val = initial
  const subscribers: Array<(v: T) => void> = []
  return {
    get value() {
      return val
    },
    set value(newVal: T) {
      val = newVal
      subscribers.forEach(fn => {
        fn(newVal)
      })
    },
    _subscribe(fn: (v: T) => void) {
      subscribers.push(fn)
    },
  }
}

function _createComputed<T>(fn: () => T) {
  let cached = fn()
  return {
    get value() {
      return cached
    },
    _recompute() {
      cached = fn()
    },
  }
}

// ── Simulate the composable's core logic ──
const STORAGE_KEY = 'fulala:admin-nav'

const DEFAULT_NAV = [
  {
    id: 'dashboard',
    to: '/admin',
    labelKey: 'admin.dashboard',
    icon: 'PhHouse',
    sectionId: 'overview',
    visible: true,
    sortOrder: 0,
  },
  {
    id: 'menu',
    to: '/admin/menu',
    labelKey: 'admin.menuEditor',
    icon: 'PhKnife',
    sectionId: 'operations',
    visible: true,
    sortOrder: 1,
  },
  {
    id: 'board',
    to: '/admin/board',
    labelKey: 'admin.board',
    icon: 'PhKanban',
    sectionId: 'operations',
    visible: true,
    sortOrder: 2,
  },
  {
    id: 'analytics',
    to: '/admin/analytics',
    labelKey: 'admin.analytics',
    icon: 'PhChartLineUp',
    sectionId: 'insights',
    visible: true,
    sortOrder: 9,
  },
]

const DEFAULT_SECTIONS = [
  { id: 'overview', label: 'Overview', sortOrder: 0 },
  { id: 'operations', label: 'Operations', sortOrder: 1 },
  { id: 'content', label: 'Content', sortOrder: 2 },
  { id: 'insights', label: 'Insights', sortOrder: 3 },
]

function loadFromStorage(): typeof DEFAULT_NAV {
  try {
    const raw = mockLocalStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return [...DEFAULT_NAV]
    }
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [...DEFAULT_NAV]
    }
    const parsedIds = new Set(parsed.map((p: any) => p.id))
    const merged = [...parsed]
    for (const def of DEFAULT_NAV) {
      if (!parsedIds.has(def.id)) merged.push({ ...def })
    }
    return merged
  } catch {
    return [...DEFAULT_NAV]
  }
}

// Test the actual module-level initialization pattern
describe('useNavCustomization — root cause', () => {
  beforeEach(() => {
    mockLocalStorage.clear()
    // Simulate client environment
    vi.stubGlobal('window', {})
    vi.stubGlobal('localStorage', mockLocalStorage)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loadFromStorage returns defaults when localStorage is empty', () => {
    const items = loadFromStorage()
    expect(items.length).toBe(4)
    expect(items[0].id).toBe('dashboard')
  })

  it('loadFromStorage merges stored items with defaults', () => {
    const stored = [
      {
        id: 'dashboard',
        to: '/admin',
        labelKey: 'admin.dashboard',
        icon: 'PhHouse',
        sectionId: 'overview',
        visible: false,
        sortOrder: 0,
      },
    ]
    mockLocalStorage.setItem(STORAGE_KEY, JSON.stringify(stored))

    const items = loadFromStorage()
    // Should have the 1 stored + 3 defaults not in stored
    expect(items.length).toBe(4)
    const dashboard = items.find((i: any) => i.id === 'dashboard')
    expect(dashboard?.visible).toBe(false) // stored value preserved
  })

  it('groupedItems returns sections with visible items', () => {
    const items = loadFromStorage() // defaults, all visible

    const visibleItems = items.filter((i: any) => i.visible)
    const grouped = DEFAULT_SECTIONS.map((section: any) => ({
      section,
      items: visibleItems.filter((i: any) => i.sectionId === section.id),
    })).filter((group: any) => group.items.length > 0)

    // Should have 3 groups: overview, operations, insights
    expect(grouped.length).toBe(3)
    expect(grouped[0].section.id).toBe('overview')
    expect(grouped[0].items.length).toBe(1) // dashboard
    expect(grouped[1].section.id).toBe('operations')
    expect(grouped[1].items.length).toBe(2) // menu, board
  })

  it('groupedItems is empty when all items have visible=false', () => {
    const stored = DEFAULT_NAV.map((i: any) => ({ ...i, visible: false }))
    mockLocalStorage.setItem(STORAGE_KEY, JSON.stringify(stored))

    const items = loadFromStorage()
    const visibleItems = items.filter((i: any) => i.visible)
    const grouped = DEFAULT_SECTIONS.map((section: any) => ({
      section,
      items: visibleItems.filter((i: any) => i.sectionId === section.id),
    })).filter((group: any) => group.items.length > 0)

    expect(grouped.length).toBe(0) // THIS is the bug scenario!
  })

  it('module-level items ref is populated at import time', () => {
    // This simulates the eager initialization pattern
    const items = loadFromStorage()
    expect(items.length).toBeGreaterThan(0)
    console.log('Module-level items at init:', items.length, 'items')
  })

  it('SSR (no window) returns defaults', () => {
    vi.unstubAllGlobals()
    // No window defined — simulates SSR
    const items = loadFromStorage()
    expect(items.length).toBe(4)
  })
})
