// ============================================================================
// Admin nav customization — order, visibility, icons, sections. Persisted to localStorage.
// Each staff member can tailor their sidebar independently.
// ============================================================================

import { computed, ref } from 'vue'

export interface NavSection {
  id: string
  label: string
  sortOrder: number
}

export interface NavItem {
  id: string
  to: string
  labelKey: string
  customLabel?: string
  icon: string
  sectionId: string
  visible: boolean
  sortOrder: number
}

// Section definitions — the vertical IA backbone
const DEFAULT_SECTIONS: NavSection[] = [
  { id: 'overview', label: 'Overview', sortOrder: 0 },
  { id: 'operations', label: 'Operations', sortOrder: 1 },
  { id: 'content', label: 'Content', sortOrder: 2 },
  { id: 'insights', label: 'Insights', sortOrder: 3 },
]

// Default nav config — Phosphor icons mapped to each admin section
const DEFAULT_NAV: NavItem[] = [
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
    id: 'kitchen',
    to: '/admin/kitchen',
    labelKey: 'admin.kitchen',
    icon: 'PhCookingPot',
    sectionId: 'operations',
    visible: true,
    sortOrder: 3,
  },
  {
    id: 'waitress',
    to: '/admin/waitress',
    labelKey: 'admin.waitress',
    icon: 'PhUserList',
    sectionId: 'operations',
    visible: true,
    sortOrder: 4,
  },
  {
    id: 'print-mgmt',
    to: '/admin/print-mgmt',
    labelKey: 'admin.printMgmt',
    icon: 'PhPrinter',
    sectionId: 'operations',
    visible: true,
    sortOrder: 5,
  },
  {
    id: 'receipt-preview',
    to: '/admin/receipt-preview',
    labelKey: 'admin.receiptPreview',
    icon: 'PhReceipt',
    sectionId: 'operations',
    visible: true,
    sortOrder: 6,
  },
  {
    id: 'walk-in',
    to: '/admin/walk-in',
    labelKey: 'admin.walkIn',
    icon: 'PhUserPlus',
    sectionId: 'operations',
    visible: true,
    sortOrder: 7,
  },
  {
    id: 'seating',
    to: '/admin/seating',
    labelKey: 'admin.seating',
    icon: 'PhChair',
    sectionId: 'operations',
    visible: true,
    sortOrder: 7,
  },
  {
    id: 'reservations',
    to: '/admin/reservations',
    labelKey: 'admin.reservations',
    icon: 'PhCalendarCheck',
    sectionId: 'operations',
    visible: true,
    sortOrder: 8,
  },
  {
    id: 'displays',
    to: '/admin/displays',
    labelKey: 'admin.displays',
    icon: 'PhMonitor',
    sectionId: 'content',
    visible: true,
    sortOrder: 9,
  },
  {
    id: 'visual-builder',
    to: '/admin/visual-builder',
    labelKey: 'admin.visualBuilder',
    icon: 'PhPaintBrushBroad',
    sectionId: 'content',
    visible: true,
    sortOrder: 10,
  },
  {
    id: 'qr',
    to: '/admin/qr',
    labelKey: 'admin.qrCodes',
    icon: 'PhQrCode',
    sectionId: 'content',
    visible: true,
    sortOrder: 11,
  },
  {
    id: 'analytics',
    to: '/admin/analytics',
    labelKey: 'admin.analytics',
    icon: 'PhChartLineUp',
    sectionId: 'insights',
    visible: true,
    sortOrder: 12,
  },
  {
    id: 'history',
    to: '/admin/history',
    labelKey: 'admin.historyTitle',
    icon: 'PhClockCounterClockwise',
    sectionId: 'insights',
    visible: true,
    sortOrder: 13,
  },
]

const STORAGE_KEY = 'fulala:admin-nav'

// Available Phosphor icons for the picker — curated, relevant choices
export const AVAILABLE_ICONS = [
  'PhHouse',
  'PhKnife',
  'PhKanban',
  'PhUserPlus',
  'PhMonitor',
  'PhPaintBrushBroad',
  'PhQrCode',
  'PhChair',
  'PhCalendarCheck',
  'PhChartLineUp',
  'PhClockCounterClockwise',
  'PhGear',
  'PhUsers',
  'PhShoppingCart',
  'PhBell',
  'PhImage',
  'PhNotebook',
  'PhPrinter',
  'PhReceipt',
  'PhCookingPot',
  'PhUserList',
  'PhClipboard',
  'PhChartPie',
  'PhMapPin',
  'PhWifi',
  'PhLockKey',
  'PhTruck',
  'PhGift',
  'PhStar',
  'PhHeart',
  'PhList',
  'PhSquaresFour',
  'PhFolder',
  'PhWrench',
  'PhMegaphone',
  'PhCurrencyDollar',
  'PhTable',
  'PhCookingPot',
  'PhCoffee',
  'PhWine',
  'PhHamburger',
  'PhPackage',
  'PhStorefront',
  'PhHandTap',
  'PhEye',
  'PhPrinter',
] as const

// Module-level singleton state
const items = ref<NavItem[]>([])
const loaded = ref(false)

function loadFromStorage(): NavItem[] {
  if (typeof window === 'undefined') return [...DEFAULT_NAV]
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return [...DEFAULT_NAV]
    const parsed: unknown = JSON.parse(raw)
    const sanitized = sanitizeStored(parsed)
    if (!sanitized) return [...DEFAULT_NAV]
    // Merge: ensure any new defaults not in storage are appended
    const parsedIds = new Set(sanitized.map(p => p.id))
    const merged = [...sanitized]
    for (const def of DEFAULT_NAV) {
      if (!parsedIds.has(def.id)) merged.push({ ...def })
    }
    return merged
  } catch {
    return [...DEFAULT_NAV]
  }
}

// Sanitize stored nav state so a stale schema (older localStorage from a
// previous app version — missing sectionId/visible/icon, renamed sections,
// orphan ids) can NEVER blank the sidebar. Returns null when nothing usable
// survives, letting the caller fall back to defaults.
function sanitizeStored(stored: unknown): NavItem[] | null {
  if (!Array.isArray(stored) || stored.length === 0) return null
  const validSections = new Set(DEFAULT_SECTIONS.map(s => s.id))
  const out: NavItem[] = []
  for (const raw of stored) {
    if (!raw || typeof raw !== 'object') continue
    const r = raw as Partial<NavItem>
    // id + to are load-bearing (render key + link target) — drop without them
    if (typeof r.id !== 'string' || !r.id || typeof r.to !== 'string' || !r.to) continue
    const def = DEFAULT_NAV.find(d => d.id === r.id)
    out.push({
      id: r.id,
      to: r.to,
      labelKey:
        typeof r.labelKey === 'string' && r.labelKey ? r.labelKey : (def?.labelKey ?? 'admin.dashboard'),
      customLabel:
        typeof r.customLabel === 'string' && r.customLabel.trim() ? r.customLabel : undefined,
      icon: typeof r.icon === 'string' && r.icon ? r.icon : (def?.icon ?? 'PhQuestion'),
      sectionId:
        typeof r.sectionId === 'string' && validSections.has(r.sectionId)
          ? r.sectionId
          : (def?.sectionId ?? 'overview'),
      // A missing (not false) visible flag means "stale entry", not "hidden"
      visible: typeof r.visible === 'boolean' ? r.visible : true,
      sortOrder: typeof r.sortOrder === 'number' ? r.sortOrder : (def?.sortOrder ?? out.length),
    })
  }
  return out.length > 0 ? out : null
}

function persist() {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.value))
  } catch {
    // storage full or blocked — silent
  }
}

export function useNavCustomization() {
  // Eagerly load on first client-side use. SSR gets defaults immediately.
  if (!loaded.value) {
    items.value = loadFromStorage()
    loaded.value = true
  }
  // Client-side: re-read localStorage in case it changed since SSR
  if (process.client && loaded.value && items.value.length === 0) {
    items.value = loadFromStorage()
  }

  // Sorted visible items for the sidebar
  const visibleItems = computed(() =>
    items.value.filter(i => i.visible).sort((a, b) => a.sortOrder - b.sortOrder),
  )

  // All items for the settings page (sorted by current order)
  const allItems = computed(() => [...items.value].sort((a, b) => a.sortOrder - b.sortOrder))

  // Sections in order (for grouped sidebar rendering)
  const sections = computed(() => [...DEFAULT_SECTIONS].sort((a, b) => a.sortOrder - b.sortOrder))

  // Items grouped by section — returns [{ section, items }] in section order
  const groupedItems = computed(() => {
    const sortedSections = sections.value
    const visible = visibleItems.value
    return sortedSections
      .map(section => ({
        section,
        items: visible.filter(i => i.sectionId === section.id),
      }))
      .filter(group => group.items.length > 0)
  })

  // Move item up or down in the order
  function move(id: string, direction: -1 | 1) {
    const sorted = [...items.value].sort((a, b) => a.sortOrder - b.sortOrder)
    const idx = sorted.findIndex(i => i.id === id)
    if (idx === -1) return
    const targetIdx = idx + direction
    if (targetIdx < 0 || targetIdx >= sorted.length) return
    // Swap sortOrder values
    const temp = sorted[idx].sortOrder
    sorted[idx].sortOrder = sorted[targetIdx].sortOrder
    sorted[targetIdx].sortOrder = temp
    items.value = sorted
    persist()
  }

  // Toggle visibility
  function toggleVisible(id: string) {
    const item = items.value.find(i => i.id === id)
    if (!item) return
    item.visible = !item.visible
    persist()
  }

  // Change icon
  function setIcon(id: string, icon: string) {
    const item = items.value.find(i => i.id === id)
    if (!item) return
    item.icon = icon
    persist()
  }

  // Set custom label (overrides locale key)
  function setLabel(id: string, label: string | undefined) {
    const item = items.value.find(i => i.id === id)
    if (!item) return
    item.customLabel = label?.trim() || undefined
    persist()
  }

  // Reset to defaults
  function reset() {
    items.value = DEFAULT_NAV.map(d => ({ ...d }))
    persist()
  }

  // Reorder via drag-and-drop: update sortOrder to match the given id array
  function reorder(orderedIds: string[]) {
    const map = new Map(items.value.map(i => [i.id, i]))
    const reordered: NavItem[] = []
    for (let i = 0; i < orderedIds.length; i++) {
      const item = map.get(orderedIds[i])
      if (item) {
        item.sortOrder = i
        reordered.push(item)
      }
    }
    // Append any items not in the orderedIds list (shouldn't happen, but safety)
    for (const item of items.value) {
      if (!orderedIds.includes(item.id)) {
        item.sortOrder = reordered.length
        reordered.push(item)
      }
    }
    items.value = reordered
    persist()
  }

  return {
    items: allItems,
    visibleItems,
    groupedItems,
    sections,
    move,
    toggleVisible,
    setIcon,
    setLabel,
    reset,
    reorder,
    availableIcons: AVAILABLE_ICONS,
    defaults: DEFAULT_NAV,
    defaultSections: DEFAULT_SECTIONS,
  }
}
