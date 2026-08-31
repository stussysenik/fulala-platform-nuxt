// ============================================================================
// Admin nav customization — order, visibility, icons. Persisted to localStorage.
// Each staff member can tailor their sidebar independently.
// ============================================================================

export interface NavItem {
  id: string;
  to: string;
  labelKey: string;
  icon: string; // Phosphor icon name (e.g. "PhHouse")
  visible: boolean;
  sortOrder: number;
}

// Default nav config — Phosphor icons mapped to each admin section
const DEFAULT_NAV: NavItem[] = [
  { id: "dashboard", to: "/admin", labelKey: "admin.dashboard", icon: "PhHouse", visible: true, sortOrder: 0 },
  { id: "menu", to: "/admin/menu", labelKey: "admin.menuEditor", icon: "PhKnife", visible: true, sortOrder: 1 },
  { id: "board", to: "/admin/board", labelKey: "admin.board", icon: "PhKanban", visible: true, sortOrder: 2 },
  { id: "walk-in", to: "/admin/walk-in", labelKey: "admin.walkIn", icon: "PhUserPlus", visible: true, sortOrder: 3 },
  { id: "displays", to: "/admin/displays", labelKey: "admin.displays", icon: "PhMonitor", visible: true, sortOrder: 4 },
  { id: "visual-builder", to: "/admin/visual-builder", labelKey: "admin.visualBuilder", icon: "PhPaintBrushBroad", visible: true, sortOrder: 5 },
  { id: "qr", to: "/admin/qr", labelKey: "admin.qrCodes", icon: "PhQrCode", visible: true, sortOrder: 6 },
  { id: "seating", to: "/admin/seating", labelKey: "admin.seating", icon: "PhChair", visible: true, sortOrder: 7 },
  { id: "reservations", to: "/admin/reservations", labelKey: "admin.reservations", icon: "PhCalendarCheck", visible: true, sortOrder: 8 },
  { id: "analytics", to: "/admin/analytics", labelKey: "admin.analytics", icon: "PhChartLineUp", visible: true, sortOrder: 9 },
  { id: "history", to: "/admin/history", labelKey: "admin.historyTitle", icon: "PhClockCounterClockwise", visible: true, sortOrder: 10 },
];

const STORAGE_KEY = "fulala:admin-nav";

// Available Phosphor icons for the picker — curated, relevant choices
export const AVAILABLE_ICONS = [
  "PhHouse", "PhKnife", "PhKanban", "PhUserPlus", "PhMonitor",
  "PhPaintBrushBroad", "PhQrCode", "PhChair", "PhCalendarCheck",
  "PhChartLineUp", "PhClockCounterClockwise", "PhGear", "PhUsers",
  "PhShoppingCart", "PhBell", "PhImage", "PhNotebook", "PhClipboard",
  "PhChartPie", "PhMapPin", "PhWifi", "PhLockKey", "PhTruck",
  "PhGift", "PhStar", "PhHeart", "PhList", "PhSquaresFour",
  "PhFolder", "PhWrench", "PhMegaphone", "PhCurrencyDollar",
  "PhTable", "PhCookingPot", "PhCoffee", "PhWine", "PhHamburger",
  "PhPackage", "PhStorefront", "PhHandTap", "PhEye", "PhPrinter",
] as const;

// Module-level singleton state
const items = ref<NavItem[]>([]);
const loaded = ref(false);

function loadFromStorage(): NavItem[] {
  if (typeof window === "undefined") return [...DEFAULT_NAV];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...DEFAULT_NAV];
    const parsed = JSON.parse(raw) as NavItem[];
    // Validate: must be array with ids
    if (!Array.isArray(parsed) || parsed.length === 0) return [...DEFAULT_NAV];
    // Merge: ensure any new defaults not in storage are appended
    const parsedIds = new Set(parsed.map((p) => p.id));
    const merged = [...parsed];
    for (const def of DEFAULT_NAV) {
      if (!parsedIds.has(def.id)) merged.push({ ...def });
    }
    return merged;
  } catch {
    return [...DEFAULT_NAV];
  }
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.value));
  } catch {
    // storage full or blocked — silent
  }
}

export function useNavCustomization() {
  // Lazy-load on first use
  if (!loaded.value) {
    items.value = loadFromStorage();
    loaded.value = true;
  }

  // Sorted visible items for the sidebar
  const visibleItems = computed(() =>
    items.value
      .filter((i) => i.visible)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  );

  // All items for the settings page (sorted by current order)
  const allItems = computed(() =>
    [...items.value].sort((a, b) => a.sortOrder - b.sortOrder),
  );

  // Move item up or down in the order
  function move(id: string, direction: -1 | 1) {
    const sorted = [...items.value].sort((a, b) => a.sortOrder - b.sortOrder);
    const idx = sorted.findIndex((i) => i.id === id);
    if (idx === -1) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= sorted.length) return;
    // Swap sortOrder values
    const temp = sorted[idx].sortOrder;
    sorted[idx].sortOrder = sorted[targetIdx].sortOrder;
    sorted[targetIdx].sortOrder = temp;
    items.value = sorted;
    persist();
  }

  // Toggle visibility
  function toggleVisible(id: string) {
    const item = items.value.find((i) => i.id === id);
    if (!item) return;
    item.visible = !item.visible;
    persist();
  }

  // Change icon
  function setIcon(id: string, icon: string) {
    const item = items.value.find((i) => i.id === id);
    if (!item) return;
    item.icon = icon;
    persist();
  }

  // Reset to defaults
  function reset() {
    items.value = DEFAULT_NAV.map((d) => ({ ...d }));
    persist();
  }

  // Reorder via drag-and-drop: update sortOrder to match the given id array
  function reorder(orderedIds: string[]) {
    const map = new Map(items.value.map((i) => [i.id, i]));
    const reordered: NavItem[] = [];
    for (let i = 0; i < orderedIds.length; i++) {
      const item = map.get(orderedIds[i]);
      if (item) {
        item.sortOrder = i;
        reordered.push(item);
      }
    }
    // Append any items not in the orderedIds list (shouldn't happen, but safety)
    for (const item of items.value) {
      if (!orderedIds.includes(item.id)) {
        item.sortOrder = reordered.length;
        reordered.push(item);
      }
    }
    items.value = reordered;
    persist();
  }

  return {
    items: allItems,
    visibleItems,
    move,
    toggleVisible,
    setIcon,
    reset,
    reorder,
    availableIcons: AVAILABLE_ICONS,
    defaults: DEFAULT_NAV,
  };
}
