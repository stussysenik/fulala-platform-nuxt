<script setup lang="ts">
// ============================================================================
// LayoutRenderer — resolves the active layout (+ optional override) for a page
// type, fetches the full menu, and delegates to the matching grid component.
// Faithful port of the reference layouts/LayoutRenderer. Used by the admin
// layout page live-preview panel (and could render customer surfaces).
// ============================================================================
import { useFetch } from "#app";
import type { Category, MenuItem } from "~/utils/types.ts";
import LayoutStandardList from "./layouts/LayoutStandardList.vue";
import LayoutDimSumGrid from "./layouts/LayoutDimSumGrid.vue";
import LayoutCardGrid from "./layouts/LayoutCardGrid.vue";
import LayoutTraditionalChinese from "./layouts/LayoutTraditionalChinese.vue";

// Mirror of server/utils/db.ts LayoutConfig (kept local so the client component
// doesn't import server-only code).
interface LayoutConfig {
  columnsPerRow?: number; showCheckboxes?: boolean; showItemNumbers?: boolean;
  showImages?: boolean; categoryStyle?: "header" | "tabs" | "colored";
  showQuantityInput?: boolean; colorScheme?: "classic-red" | "jade-green" | "gold";
}

const props = defineProps<{
  pageType?: "display" | "order";
  layoutOverride?: "standard-list" | "dim-sum-grid" | "card-grid" | "traditional-chinese" | null;
  /** When true, item cards are tappable and emit `select` (staff order entry). */
  interactive?: boolean;
  /** Optional: provide menu data directly (e.g. for live preview). Skips fetch. */
  menuData?: { category: Category; items: MenuItem[] }[];
  /** Optional: provide layout config directly. Skips fetch. */
  layoutConfig?: LayoutConfig | null;
}>();

const emit = defineEmits<{ select: [item: MenuItem] }>();

const pageType = computed(() => props.pageType ?? "display");

function handleSelect(item: MenuItem) {
  if (props.interactive) emit("select", item);
}

interface ActiveLayoutRow { id: string; pageType: string; layoutType: string; config: LayoutConfig; isActive: boolean; createdAt: number; }
interface LayoutsResp { layouts: ActiveLayoutRow[]; activeDisplay?: ActiveLayoutRow; activeOrder?: ActiveLayoutRow; }

const { data: layoutResp } = await useFetch<LayoutsResp>("/api/admin/layouts", { server: false, immediate: !props.menuData });
const { data: fetchedMenuData } = await useFetch<{ category: Category; items: MenuItem[] }[]>("/api/menu", { server: false, immediate: !props.menuData });

const menuItems = computed(() => props.menuData ?? fetchedMenuData.value ?? []);

const activeLayout = computed(() => {
  if (props.layoutConfig) return { layoutType: (props.layoutOverride ?? "standard-list"), config: props.layoutConfig };
  const rows = layoutResp.value?.layouts ?? [];
  const forType = rows.filter((l) => l.pageType === pageType.value);
  return forType.find((l) => l.isActive) ?? forType[0];
});

const resolvedLayout = computed(() => props.layoutOverride ?? (activeLayout.value as any)?.layoutType ?? "standard-list");

// Order surfaces must be tap-to-add; upgrade a display-only standard list to the card grid.
const layoutType = computed(() => {
  if (pageType.value === "order" && resolvedLayout.value === "standard-list") return "card-grid";
  return resolvedLayout.value;
});

const defaultConfig: LayoutConfig = {
  columnsPerRow: 1, showCheckboxes: false, showItemNumbers: false,
  showImages: true, categoryStyle: "header", showQuantityInput: false, colorScheme: "classic-red",
};

const baseConfig = computed<LayoutConfig>(() => {
  if (props.layoutConfig) return { ...defaultConfig, ...props.layoutConfig };
  return { ...defaultConfig, ...((activeLayout.value as any)?.config ?? {}) };
});

const effectiveConfig = computed(() => {
  if (pageType.value === "order" && resolvedLayout.value === "standard-list") {
    return { ...baseConfig.value, columnsPerRow: 3, showImages: true, categoryStyle: "header" as const };
  }
  return baseConfig.value;
});

const categories = computed(() => menuItems.value);
</script>

<template>
  <div class="layout-renderer">
    <LayoutDimSumGrid v-if="layoutType === 'dim-sum-grid'" :categories="categories" :config="effectiveConfig" :interactive="interactive" @select="handleSelect" />
    <LayoutCardGrid v-else-if="layoutType === 'card-grid'" :categories="categories" :config="effectiveConfig" :interactive="interactive" @select="handleSelect" />
    <LayoutTraditionalChinese v-else-if="layoutType === 'traditional-chinese'" :categories="categories" :config="effectiveConfig" :interactive="interactive" @select="handleSelect" />
    <LayoutStandardList v-else :categories="categories" :config="effectiveConfig" :interactive="interactive" @select="handleSelect" />
  </div>
</template>

<style scoped>
.layout-renderer { width: 100%; }
</style>
