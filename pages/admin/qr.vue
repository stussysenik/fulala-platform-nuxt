<script setup lang="ts">
// ============================================================================
// Admin QR codes — iPadOS-first inspector.
//
// Layout = a komorebi-style tiler: three panes flex across the viewport.
// The center is the MASTER (one table's QR as a large hero, information
// dosed); the two side rails (areas+tables, live orders) are secondary and
// one-click collapsible — when one collapses the others reflow into the
// freed space. No cramped grid, no competing elements: pick a table, see it
// big, act on it.
//
// Spacing is dimensionless: a single base unit `--u` and every margin, gap,
// radius and touch target is `n·u`. The QR hero size is measured from the
// live pane width (ResizeObserver) so it scales fluidly with the layout.
// Colors resolve against design tokens; status is a CSS custom property;
// the brand name is white-label. Zero magic hex, zero emoji, zero raw text.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";
import { useWhiteLabel } from "~/composables/useWhiteLabel.ts";
import PhIcon from "~/components/PhIcon.vue";
import DraggableResizable from "~/components/DraggableResizable.vue";

definePageMeta({ layout: "admin" });

const auth = useAuth();
const locale = useLocale();
const router = useRouter();
const wl = useWhiteLabel();

onMounted(async () => {
  await Promise.all([auth.fetchMe(), wl.fetchSettings()]);
  if (!auth.isAuthenticated.value) router.push("/admin/login");
});

// Brand theming: one runtime-driven custom property cascades to the print
// sheet + accent. Dynamic white-label theming, not a magic hex.
const brandVars = computed(() => ({ "--brand-color": wl.settings.value.primaryColor }));
const brandName = computed(() => wl.settings.value.logoAlt || "FULALA");
function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// --- Types from the dashboard API ---------------------------------------
interface TableQr { id: string; label: string; seats: number; status: string; token: string | null; url: string | null }
interface OrderSummary { id: string; dailyNumber: number | null; status: string; total: number; createdAt: number; dueAt: number; itemCount: number; tableLabel: string }
interface FloorDashboard {
  id: string; name: string; level: string | null; sortOrder: number;
  tables: TableQr[];
  activeOrders: OrderSummary[];
  pastOrders: OrderSummary[];
  stats: { tableCount: number; activeCount: number; pastCount: number; revenueToday: number; seats: number };
}

const { data: floors, refresh } = await useFetch<FloorDashboard[]>("/api/admin/qr/dashboard");
const qrImages = ref<Record<string, string>>({});
const busyId = ref<string | null>(null);
const selectedFloor = ref<string | null>(null);

watch(floors, (f) => {
  if (f && f.length > 0 && !selectedFloor.value) selectedFloor.value = f[0].id;
}, { immediate: true });

const currentFloor = computed(() => floors.value?.find((f) => f.id === selectedFloor.value) ?? null);

// --- Information dosing: ONE table is the hero at a time ----------------
const activeTableId = ref<string | null>(null);
const activeTable = computed(() => currentFloor.value?.tables.find((t) => t.id === activeTableId.value) ?? null);
watch(currentFloor, (f) => {
  activeTableId.value = f?.tables[0]?.id ?? null;
}, { immediate: true });

// --- Komorebi tiler: rails collapse, master absorbs freed space ----------
const layout = reactive({ left: true, right: true }); // true = expanded
const menuOpen = ref(false); // secondary-actions popover on the hero
const stagePos = reactive({ x: 24, y: 24 }); // user-dragged QR stage origin

// --- Math-in-js: measure the master pane, size the QR hero from it ------
const centerRef = ref<HTMLElement | null>(null);
const heroWidth = ref(600);
let ro: ResizeObserver | null = null;
onMounted(() => {
  if (!centerRef.value) return;
  ro = new ResizeObserver((entries) => {
    for (const e of entries) heroWidth.value = e.contentRect.width;
  });
  ro.observe(centerRef.value);
});
onUnmounted(() => ro?.disconnect());
const qrSize = computed(() => Math.round(Math.max(200, Math.min(heroWidth.value * 0.44, 540))));
function onHeroImgLoad() { /* placeholder for future HiDPI swap */ }

// --- QR image generation -------------------------------------------------
async function generateImage(tableId: string, token: string, label?: string, seats?: number) {
  try {
    const query: Record<string, string> = { token };
    if (label) query.label = label;
    if (seats) query.s = String(seats);
    const res = await $fetch<{ dataUrl: string }>("/api/admin/qr/image", { query });
    qrImages.value[tableId] = res.dataUrl;
  } catch { /* ignore */ }
}

async function loadAllImages() {
  for (const f of floors.value ?? []) {
    for (const t of f.tables) {
      if (t.token) await generateImage(t.id, t.token, t.label, t.seats);
    }
  }
}
onMounted(loadAllImages);

// --- QR provisioning actions ---------------------------------------------
async function provision(tableId: string) {
  busyId.value = tableId;
  try {
    const table = currentFloor.value?.tables.find((t) => t.id === tableId);
    const res = await $fetch<{ qr: { token: string } }>("/api/admin/qr", { method: "POST", body: { tableId } });
    await refresh();
    await generateImage(tableId, res.qr.token, table?.label, table?.seats);
  } finally {
    busyId.value = null;
  }
}

async function rotateTable(tableId: string) {
  busyId.value = tableId;
  menuOpen.value = false;
  try {
    const table = currentFloor.value?.tables.find((t) => t.id === tableId);
    const res = await $fetch<{ qr: { token: string } }>(`/api/admin/qr/${tableId}`, { method: "PATCH" });
    await refresh();
    await generateImage(tableId, res.qr.token, table?.label, table?.seats);
  } finally {
    busyId.value = null;
  }
}

async function deactivate(tableId: string) {
  busyId.value = tableId;
  menuOpen.value = false;
  try {
    await $fetch(`/api/admin/qr/${tableId}/deactivate`, { method: "PATCH" });
    delete qrImages.value[tableId];
    await refresh();
  } finally {
    busyId.value = null;
  }
}

function downloadQr(tableId: string, label: string) {
  const img = qrImages.value[tableId];
  if (!img) return;
  const a = document.createElement("a");
  a.href = img;
  a.download = `${slugify(brandName.value)}-table-${label}-qr.png`;
  a.click();
}

// --- Print sheet ----------------------------------------------------------
const printSheet = ref(false);
const sheetLoading = ref(false);
const sheetCodes = ref<{ label: string; seats: number; dataUrl: string }[]>([]);

async function openPrintSheet() {
  sheetLoading.value = true;
  try {
    const res = await $fetch<{ codes: { label: string; seats: number; dataUrl: string }[] }>("/api/admin/qr/all-images");
    sheetCodes.value = res.codes;
    printSheet.value = true;
    await nextTick();
    setTimeout(() => window.print(), 300);
  } finally {
    sheetLoading.value = false;
  }
}

function orderUrl(token: string, label?: string, seats?: number): string {
  const base = useRuntimeConfig().public.siteUrl;
  const params = new URLSearchParams();
  if (label) params.set("t", label);
  if (seats) params.set("s", String(seats));
  const qs = params.toString();
  return `${base}/t/${token}${qs ? `?${qs}` : ""}`;
}

// --- Localized interpolated strings (locale.t is a plain key lookup) ------
function tt(key: string, vars: Record<string, string | number>): string {
  let s = locale.t(key);
  for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

// --- Status → CSS modifier + i18n label ----------------------------------
const STATUS_CLASS: Record<string, string> = {
  confirmed: "is-confirmed",
  preparing: "is-preparing",
  ready: "is-ready",
  served: "is-done",
  collected: "is-done",
};
function statusClass(status: string): string {
  return STATUS_CLASS[status] ?? "is-unknown";
}
function statusLabel(status: string): string {
  return locale.t(`admin.qr.status.${status}`, status);
}

function timeAgo(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 60000);
  if (diff < 1) return locale.t("admin.qr.time.justNow");
  if (diff < 60) return tt("admin.qr.time.minutesAgo", { m: diff });
  return tt("admin.qr.time.hoursAgo", { h: Math.floor(diff / 60), m: diff % 60 });
}

// --- Click-outside to close the secondary-actions popover ----------------
function closeMenu() { menuOpen.value = false; }
</script>

<template>
  <div class="qr-os" :style="brandVars" @click="closeMenu">
    <!-- ── Header bar ─────────────────────────────────────────────────── -->
    <header class="qr-hdr">
      <div class="qr-hdr-titles">
        <h2 class="qr-title">{{ locale.t("admin.qrCodes") }}</h2>
        <p class="qr-sub">{{ locale.t("admin.qr.pickArea") }}</p>
      </div>
      <button class="qr-print" :disabled="sheetLoading" @click="openPrintSheet">
        <PhIcon name="PhPrinter" :size="18" />
        <span>{{ sheetLoading ? locale.t("admin.qr.generating") : locale.t("admin.qr.printAll") }}</span>
      </button>
    </header>

    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <!-- KOMOREBI TILER — three panes, rails collapsible, master absorbs   -->
    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <div v-if="currentFloor" class="qr-tiler">

      <!-- ── LEFT RAIL: areas + table list ─────────────────────────────── -->
      <aside class="qr-rail qr-rail-left" :class="{ 'is-collapsed': !layout.left }">
        <div class="qr-rail-body">
          <div class="qr-rail-label">{{ locale.t("admin.qr.pickArea") }}</div>
          <div class="qr-areas">
            <button
              v-for="f in floors"
              :key="f.id"
              class="qr-area"
              :class="{ active: selectedFloor === f.id }"
              @click="selectedFloor = f.id"
            >
              <span class="qr-area-name">{{ f.name }}</span>
              <span class="qr-area-meta">
                {{ f.stats.tableCount }} {{ locale.t("admin.qr.tables") }} · {{ f.stats.seats }} {{ locale.t("admin.qr.seats") }}
              </span>
              <span v-if="f.stats.activeCount > 0" class="qr-area-badge">
                {{ f.stats.activeCount }} {{ locale.t("admin.qr.activeCount") }}
              </span>
            </button>
          </div>

          <div class="qr-rail-label qr-rail-divider">{{ locale.t("admin.qr.tables") }}</div>
          <div class="qr-table-list">
            <button
              v-for="t in currentFloor.tables"
              :key="t.id"
              class="qr-table-row"
              :class="{ active: activeTableId === t.id }"
              @click="activeTableId = t.id"
            >
              <span class="qr-table-dot-wrap">
                <span class="qr-table-avatar">{{ t.label }}</span>
              </span>
              <span class="qr-table-row-main">
                <span class="qr-table-row-name">{{ locale.t("admin.qr.tableLabel") }} {{ t.label }}</span>
                <span class="qr-table-row-sub">
                  {{ t.seats }} {{ locale.t("admin.qr.seats") }}
                  <span v-if="t.status !== 'free'" class="qr-table-row-status" :class="`is-${t.status}`">{{ t.status }}</span>
                </span>
              </span>
              <PhIcon v-if="activeTableId === t.id" name="PhCaretRight" :size="16" class="qr-table-row-caret" />
            </button>
          </div>
        </div>
        <button class="qr-collapse" @click="layout.left = !layout.left" :title="layout.left ? 'Collapse' : 'Expand'">
          <PhIcon :name="layout.left ? 'PhCaretLeft' : 'PhCaretRight'" :size="16" />
        </button>
      </aside>

      <!-- ── CENTER MASTER: one dosed QR hero ──────────────────────────── -->
      <main ref="centerRef" class="qr-master">
        <template v-if="activeTable">
          <article class="qr-hero">
            <div class="qr-hero-id">
              <span class="qr-hero-name">{{ locale.t("admin.qr.tableLabel") }} {{ activeTable.label }}</span>
              <span class="qr-hero-seats">{{ activeTable.seats }} {{ locale.t("admin.qr.seats") }}</span>
              <span v-if="activeTable.status !== 'free'" class="qr-hero-status" :class="statusClass(activeTable.status)">
                {{ statusLabel(activeTable.status) }}
              </span>
            </div>

            <!-- QR stage — user-draggable + resizable so they choose position/size -->
            <DraggableResizable
              :x="stagePos.x"
              :y="stagePos.y"
              :width="qrSize + 48"
              :height="qrSize + 48"
              :min-width="160"
              :min-height="160"
              persist="qr-stage-rect"
              class="qr-stage-wrap"
            >
              <div class="qr-stage">
                <div v-if="activeTable.token && qrImages[activeTable.id]" class="qr-stage-img">
                  <img
                    :src="qrImages[activeTable.id]"
                    :alt="`QR for table ${activeTable.label}`"
                    :style="{ width: qrSize + 'px', height: qrSize + 'px' }"
                    @load="onHeroImgLoad"
                  />
                </div>
                <div v-else-if="activeTable.token" class="qr-stage-loading">
                  <div class="qr-spinner" />
                </div>
                <div v-else class="qr-stage-empty">
                  <PhIcon name="PhQrCode" :size="48" color="var(--color-text-muted)" />
                  <span>{{ locale.t("admin.qr.noCodeYet") }}</span>
                </div>
              </div>
            </DraggableResizable>

            <!-- Hero actions: primary visible, secondary dosed in ⋯ menu -->
            <div class="qr-hero-actions">
              <button
                v-if="!activeTable.token"
                class="qr-btn qr-btn-primary qr-btn-lg"
                :disabled="busyId === activeTable.id"
                @click="provision(activeTable.id)"
              >
                {{ busyId === activeTable.id ? "…" : locale.t("admin.qr.generateCode") }}
              </button>
              <template v-else>
                <button
                  class="qr-btn qr-btn-primary qr-btn-lg"
                  :disabled="busyId === activeTable.id"
                  @click="downloadQr(activeTable.id, activeTable.label)"
                >
                  <PhIcon name="PhDownloadSimple" :size="18" />
                  {{ locale.t("admin.qr.downloadPng") }}
                </button>
                <div class="qr-overflow">
                  <button
                    class="qr-btn qr-btn-icon qr-btn-lg"
                    :aria-label="'More actions'"
                    @click.stop="menuOpen = !menuOpen"
                  >
                    <PhIcon name="PhDotsThree" :size="20" />
                  </button>
                  <div v-if="menuOpen" class="qr-menu" @click.stop>
                    <button class="qr-menu-item" :disabled="busyId === activeTable.id" @click="rotateTable(activeTable.id)">
                      <PhIcon name="PhArrowsClockwise" :size="16" />
                      <span>{{ locale.t("admin.qr.rotate") }}</span>
                      <small>{{ locale.t("admin.qr.rotateTitle") }}</small>
                    </button>
                    <button class="qr-menu-item qr-menu-danger" :disabled="busyId === activeTable.id" @click="deactivate(activeTable.id)">
                      <PhIcon name="PhX" :size="16" />
                      <span>{{ locale.t("admin.qr.deactivate") }}</span>
                    </button>
                  </div>
                </div>
              </template>
            </div>

            <!-- Dosed URL -->
            <div v-if="activeTable.token" class="qr-hero-url">
              <PhIcon name="PhLink" :size="13" color="var(--color-text-muted)" />
              <code>{{ orderUrl(activeTable.token, activeTable.label, activeTable.seats) }}</code>
            </div>
          </article>
        </template>

        <!-- empty: floor has tables but none selected / no tables at all -->
        <div v-else class="qr-master-empty">
          <PhIcon name="PhTable" :size="48" color="var(--color-text-muted)" />
          <span>{{ currentFloor.tables.length === 0 ? locale.t("admin.qr.noCodeYet") : locale.t("admin.qr.pickArea") }}</span>
        </div>
      </main>

      <!-- ── RIGHT RAIL: live orders ───────────────────────────────────── -->
      <aside class="qr-rail qr-rail-right" :class="{ 'is-collapsed': !layout.right }">
        <div class="qr-rail-body">
          <div class="qr-rail-label">{{ locale.t("admin.qr.orders") }}</div>

          <!-- Revenue hero -->
          <div class="qr-money">
            <div class="qr-money-main">
              <span class="qr-money-value">{{ locale.money(currentFloor.stats.revenueToday) }}</span>
              <span class="qr-money-label">{{ locale.t("admin.qr.revenueToday") }}</span>
            </div>
            <div class="qr-money-side">
              <div class="qr-money-stat">
                <span class="qr-money-stat-value">{{ locale.money(currentFloor.stats.pastCount > 0 ? Math.round(currentFloor.stats.revenueToday / currentFloor.stats.pastCount) : 0) }}</span>
                <span class="qr-money-stat-label">{{ locale.t("admin.qr.avgOrder") }}</span>
              </div>
              <div class="qr-pills">
                <span class="qr-pill qr-pill-active">{{ currentFloor.stats.activeCount }} {{ locale.t("admin.qr.activeCount") }}</span>
                <span class="qr-pill">{{ currentFloor.stats.pastCount }} {{ locale.t("admin.qr.today") }}</span>
              </div>
            </div>
          </div>

          <!-- Active orders -->
          <div v-if="currentFloor.activeOrders.length > 0" class="qr-orders-section">
            <div class="qr-section-label">{{ locale.t("admin.qr.nowServing") }}</div>
            <div class="qr-order-list">
              <div
                v-for="o in currentFloor.activeOrders"
                :key="o.id"
                class="qr-order"
                :class="statusClass(o.status)"
              >
                <span class="qr-order-dot" />
                <div class="qr-order-main">
                  <div class="qr-order-line1">
                    <span class="qr-order-num">#{{ o.dailyNumber ?? "—" }}</span>
                    <span class="qr-order-table">{{ locale.t("admin.qr.tableLabel") }} {{ o.tableLabel }}</span>
                  </div>
                  <div class="qr-order-line2">
                    {{ o.itemCount }} {{ locale.t("admin.qr.items") }} · {{ locale.money(o.total) }}
                  </div>
                </div>
                <div class="qr-order-side">
                  <span class="qr-order-status">{{ statusLabel(o.status) }}</span>
                  <span class="qr-order-time">{{ timeAgo(o.createdAt) }}</span>
                </div>
              </div>
            </div>
          </div>
          <div v-else class="qr-no-orders">
            <PhIcon name="PhSparkle" :size="18" color="var(--color-text-muted)" />
            <span>{{ tt("admin.qr.noActiveOrders", { area: currentFloor.name }) }}</span>
          </div>

          <!-- Past orders -->
          <div v-if="currentFloor.pastOrders.length > 0" class="qr-orders-section">
            <div class="qr-section-label">{{ locale.t("admin.qr.completedToday") }}</div>
            <div class="qr-order-list">
              <div
                v-for="o in currentFloor.pastOrders.slice(0, 12)"
                :key="o.id"
                class="qr-order qr-order-past"
                :class="statusClass(o.status)"
              >
                <span class="qr-order-dot" />
                <div class="qr-order-main">
                  <div class="qr-order-line1">
                    <span class="qr-order-num">#{{ o.dailyNumber ?? "—" }}</span>
                    <span class="qr-order-table">{{ locale.t("admin.qr.tableLabel") }} {{ o.tableLabel }}</span>
                  </div>
                  <div class="qr-order-line2">
                    {{ o.itemCount }} {{ locale.t("admin.qr.items") }} · {{ locale.money(o.total) }}
                  </div>
                </div>
                <span class="qr-order-time">{{ timeAgo(o.createdAt) }}</span>
              </div>
            </div>
          </div>
          <div v-if="currentFloor.pastOrders.length === 0 && currentFloor.activeOrders.length === 0" class="qr-no-orders qr-no-orders-full">
            <PhIcon name="PhClipboardText" :size="22" color="var(--color-text-muted)" />
            <span>{{ locale.t("admin.qr.noOrdersYet") }}</span>
          </div>
        </div>
        <button class="qr-collapse qr-collapse-right" @click="layout.right = !layout.right" :title="layout.right ? 'Collapse' : 'Expand'">
          <PhIcon :name="layout.right ? 'PhCaretRight' : 'PhCaretLeft'" :size="16" />
        </button>
      </aside>
    </div>

    <!-- Empty state: no floors configured -->
    <div v-else-if="floors && floors.length === 0" class="qr-master-empty qr-master-empty-full">
      <PhIcon name="PhArmchair" :size="48" color="var(--color-text-muted)" />
      <h3>{{ locale.t("admin.qr.noAreasTitle") }}</h3>
      <p>{{ locale.t("admin.qr.noAreasBody") }}</p>
      <NuxtLink to="/admin/seating" class="qr-btn qr-btn-primary qr-btn-lg">{{ locale.t("admin.qr.goToSeating") }}</NuxtLink>
    </div>

    <!-- Print sheet (hidden, shown for print) -->
    <div v-if="printSheet" class="print-sheet">
      <div class="print-header">
        <h1>{{ brandName }} — {{ locale.t("admin.qrCodes") }}</h1>
        <p>{{ locale.t("admin.qr.scanToOrder") }}</p>
      </div>
      <div class="print-grid">
        <div v-for="c in sheetCodes" :key="c.label" class="print-card">
          <img :src="c.dataUrl" :alt="`Table ${c.label}`" class="print-qr" />
          <div class="print-label">{{ locale.t("admin.qr.tableLabel") }} {{ c.label }}</div>
          <div class="print-seats">{{ c.seats }} {{ locale.t("admin.qr.seats") }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ===========================================================================
   Dimensionless spacing system. One base unit `--u`; every space, radius and
   touch target is a multiple of it. No magic px anywhere in the layout.
   iPadOS HIG minimum touch target = 44pt → we use 6u (48px) for comfort.
   =========================================================================== */
.qr-os {
  --u: 0.5rem;                       /* base unit = 8px at 16px root        */
  --s1: calc(var(--u) * 1);          /*  8px                               */
  --s2: calc(var(--u) * 2);          /*  16px                               */
  --s3: calc(var(--u) * 3);          /*  24px                               */
  --s4: calc(var(--u) * 4);          /*  32px                               */
  --s5: calc(var(--u) * 5);          /*  40px                               */
  --s6: calc(var(--u) * 6);          /*  48px  (touch target)               */
  --r-card: calc(var(--u) * 3.5);    /* 28px  iPadOS card radius            */
  --r-pill: 999px;

  /* fluid type scale — math-in-css, no breakpoints */
  --fs-sm: clamp(0.72rem, 0.45vw + 0.5rem, 0.82rem);
  --fs-body: clamp(0.85rem, 0.5vw + 0.6rem, 0.98rem);
  --fs-h3: clamp(1rem, 0.9vw + 0.6rem, 1.25rem);
  --fs-hero: clamp(1.4rem, 1.8vw + 0.5rem, 1.9rem);
  --fs-money: clamp(1.5rem, 1.5vw + 0.6rem, 1.85rem);

  /* iPadOS-style surfaces: a grouped background with elevated cards */
  --bg-grouped: color-mix(in srgb, var(--color-bg) 96%, var(--color-text));
  --bg-elevated: var(--color-bg);
  --border-soft: color-mix(in srgb, var(--color-border) 60%, transparent);

  display: flex;
  flex-direction: column;
  gap: var(--s3);
  height: 100%;
  padding: var(--s4);
  background: var(--bg-grouped);
}

/* ── Header bar ──────────────────────────────────────────────────────── */
.qr-hdr {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--s3);
  flex-shrink: 0;
}
.qr-title {
  font-size: var(--fs-h3);
  font-weight: 700;
  color: var(--color-text);
  margin: 0;
  letter-spacing: -0.01em;
}
.qr-sub {
  font-size: var(--fs-sm);
  color: var(--color-text-muted);
  margin: 2px 0 0;
}
.qr-print {
  display: inline-flex;
  align-items: center;
  gap: var(--s1);
  height: var(--s6);                 /* 48px touch target */
  padding: 0 var(--s3);
  border: none;
  border-radius: calc(var(--u) * 1.5);
  background: var(--color-text);
  color: #fff;
  font-size: var(--fs-body);
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: opacity 0.15s ease, transform 0.1s ease;
}
.qr-print:hover { opacity: 0.82; }
.qr-print:active { transform: scale(0.98); }
.qr-print:disabled { opacity: 0.45; cursor: default; }

/* ── Komorebi tiler ──────────────────────────────────────────────────── */
.qr-tiler {
  display: flex;
  gap: var(--s2);
  flex: 1;
  min-height: 0;
}

/* ── Rails (left + right) ────────────────────────────────────────────── */
.qr-rail {
  position: relative;
  flex: 0 0 18rem;                   /* ~288px natural width */
  background: var(--bg-elevated);
  border: 1px solid var(--border-soft);
  border-radius: var(--r-card);
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  transition: flex-basis 0.28s var(--anim-ease-enter);
}
.qr-rail.is-collapsed {
  flex-basis: var(--s6) !important;  /* collapse to a 48px thumb strip */
}
.qr-rail-right { flex-basis: 20rem; }  /* ~320px, a touch wider for orders */

.qr-rail-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: var(--s3);
  display: flex;
  flex-direction: column;
  gap: var(--s2);
}
.qr-rail.is-collapsed .qr-rail-body { display: none; }

.qr-rail-label {
  font-size: var(--fs-sm);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
  padding: 0 2px;
}
.qr-rail-divider {
  margin-top: var(--s1);
  padding-top: var(--s2);
  border-top: 1px solid var(--border-soft);
}

/* collapse tab on the inner edge of each rail */
.qr-collapse {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 3;
  width: 1.25rem;
  height: 3rem;
  display: grid;
  place-items: center;
  border: 1px solid var(--border-soft);
  border-radius: 0 var(--s1) var(--s1) 0;
  background: var(--bg-elevated);
  color: var(--color-text-muted);
  cursor: pointer;
  box-shadow: 0 2px 8px color-mix(in srgb, var(--color-text) 6%, transparent);
}
.qr-collapse-right {
  right: 0;
  border-radius: var(--s1) 0 0 var(--s1);
  border-left: none;
}
.qr-rail.is-collapsed .qr-collapse {
  border-radius: var(--r-pill);
  width: var(--s6);
  height: var(--s6);
  right: auto;
  left: 50%;
  transform: translate(-50%, -50%);
}
.qr-collapse-right { right: 0; left: auto; }
.qr-rail-right.is-collapsed .qr-collapse-right {
  right: auto; left: 50%; transform: translate(-50%, -50%);
}

/* ── Area selector (segmented, touch-first) ──────────────────────────── */
.qr-areas {
  display: flex;
  flex-direction: column;
  gap: var(--s1);
}
.qr-area {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--s2) var(--s3);
  min-height: var(--s6);             /* 48px touch target */
  border: 1.5px solid var(--border-soft);
  border-radius: calc(var(--u) * 2);
  background: var(--bg-grouped);
  cursor: pointer;
  text-align: left;
  transition: all 0.15s ease;
}
.qr-area:hover { border-color: var(--color-text-muted); transform: translateY(-1px); }
.qr-area.active {
  border-color: var(--color-text);
  background: var(--bg-elevated);
  box-shadow: 0 2px 10px color-mix(in srgb, var(--color-text) 8%, transparent);
}
.qr-area-name { font-size: var(--fs-body); font-weight: 700; color: var(--color-text); }
.qr-area-meta { font-size: var(--fs-sm); color: var(--color-text-muted); }
.qr-area-badge {
  position: absolute;
  top: var(--s1);
  right: var(--s1);
  font-size: 0.62rem;
  font-weight: 700;
  padding: 2px var(--s1);
  border-radius: var(--r-pill);
  background: var(--color-warning);
  color: #fff;
}

/* ── Table list (left rail) ──────────────────────────────────────────── */
.qr-table-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.qr-table-row {
  display: flex;
  align-items: center;
  gap: var(--s2);
  min-height: var(--s6);             /* 48px touch target */
  padding: var(--s1) var(--s2);
  border: 1px solid transparent;
  border-radius: calc(var(--u) * 1.5);
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition: background 0.12s ease;
}
.qr-table-row:hover { background: color-mix(in srgb, var(--color-text) 4%, transparent); }
.qr-table-row.active {
  background: color-mix(in srgb, var(--color-info) 10%, transparent);
  border-color: color-mix(in srgb, var(--color-info) 30%, transparent);
}
.qr-table-dot-wrap { display: grid; place-items: center; }
.qr-table-avatar {
  width: 2.2rem; height: 2.2rem;
  display: grid; place-items: center;
  border-radius: 50%;
  background: color-mix(in srgb, var(--color-fulala-red) 12%, transparent);
  color: var(--color-fulala-red);
  font-weight: 800;
  font-size: 0.9rem;
}
.qr-table-row-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.qr-table-row-name { font-size: var(--fs-body); font-weight: 600; color: var(--color-text); }
.qr-table-row-sub { font-size: var(--fs-sm); color: var(--color-text-muted); display: flex; gap: var(--s1); align-items: center; }
.qr-table-row-status { text-transform: uppercase; font-size: 0.6rem; font-weight: 700; letter-spacing: 0.04em; }
.qr-table-row-status.is-occupied { color: var(--color-warning); }
.qr-table-row-caret { color: var(--color-info); flex-shrink: 0; }

/* ── Center master: the QR hero ──────────────────────────────────────── */
.qr-master {
  flex: 1 1 0;
  min-width: 0;
  position: relative;                  /* origin for the draggable QR stage */
  display: flex;
  flex-direction: column;
  background: var(--bg-elevated);
  border: 1px solid var(--border-soft);
  border-radius: var(--r-card);
  overflow: hidden;
}
.qr-hero {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--s3);
  padding: var(--s5);
}

.qr-hero-id {
  display: flex;
  align-items: baseline;
  gap: var(--s2);
  flex-wrap: wrap;
  justify-content: center;
}
.qr-hero-name { font-size: var(--fs-hero); font-weight: 800; color: var(--color-text); letter-spacing: -0.02em; }
.qr-hero-seats { font-size: var(--fs-body); color: var(--color-text-muted); }
.qr-hero-status {
  font-size: var(--fs-sm);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 2px var(--s2);
  border-radius: var(--r-pill);
}
.qr-hero-status.is-confirmed { color: var(--color-info); background: color-mix(in srgb, var(--color-info) 12%, transparent); }
.qr-hero-status.is-preparing { color: var(--color-warning); background: color-mix(in srgb, var(--color-warning) 12%, transparent); }
.qr-hero-status.is-ready { color: var(--color-available); background: color-mix(in srgb, var(--color-available) 12%, transparent); }
.qr-hero-status.is-done, .qr-hero-status.is-unknown { color: var(--color-text-muted); background: color-mix(in srgb, var(--color-text-muted) 10%, transparent); }

/* QR stage — the hero image is sized from the measured pane width */
.qr-stage {
  flex: 1;
  width: 100%;
  display: grid;
  place-items: center;
  min-height: 0;
}
.qr-stage-img {
  background: #fff;
  padding: var(--s3);
  border-radius: calc(var(--u) * 2);
  box-shadow: 0 8px 40px color-mix(in srgb, var(--color-text) 10%, transparent);
  line-height: 0;
}
.qr-stage-img img { display: block; image-rendering: pixelated; border-radius: var(--s1); }
.qr-stage-loading { display: grid; place-items: center; width: 50%; aspect-ratio: 1; }
.qr-spinner {
  width: 2.5rem; height: 2.5rem;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-text);
  border-radius: 50%;
  animation: qr-spin 0.7s linear infinite;
}
@keyframes qr-spin { to { transform: rotate(360deg); } }
.qr-stage-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--s2);
  padding: var(--s5);
  border: 2px dashed var(--color-border);
  border-radius: calc(var(--u) * 2);
  color: var(--color-text-muted);
  font-size: var(--fs-body);
}

/* Hero actions: primary + dosed secondary menu */
.qr-hero-actions {
  display: flex;
  gap: var(--s2);
  position: relative;
}
.qr-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--s1);
  border: none;
  border-radius: calc(var(--u) * 1.5);
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s ease, transform 0.1s ease;
}
.qr-btn:disabled { opacity: 0.45; cursor: default; }
.qr-btn-primary { background: var(--color-text); color: #fff; }
.qr-btn-primary:hover:not(:disabled) { opacity: 0.82; }
.qr-btn-lg { height: var(--s6); padding: 0 var(--s4); font-size: var(--fs-body); }
.qr-btn-icon { background: var(--bg-grouped); color: var(--color-text-muted); border: 1px solid var(--border-soft); }
.qr-btn-icon:hover:not(:disabled) { background: color-mix(in srgb, var(--color-text) 5%, transparent); }

/* secondary-actions popover */
.qr-overflow { position: relative; }
.qr-menu {
  position: absolute;
  top: calc(100% + var(--s1));
  right: 0;
  min-width: 12rem;
  background: var(--bg-elevated);
  border: 1px solid var(--border-soft);
  border-radius: calc(var(--u) * 2);
  box-shadow: 0 12px 40px color-mix(in srgb, var(--color-text) 16%, transparent);
  padding: var(--s1);
  z-index: 10;
  display: flex;
  flex-direction: column;
  animation: qr-menu-in 0.14s var(--anim-ease-enter);
}
@keyframes qr-menu-in { from { opacity: 0; transform: translateY(-4px) scale(0.97); } to { opacity: 1; transform: none; } }
.qr-menu-item {
  display: grid;
  grid-template-columns: 1.2rem 1fr auto;
  align-items: center;
  gap: var(--s1);
  padding: var(--s2);
  border: none;
  border-radius: var(--s1);
  background: transparent;
  cursor: pointer;
  text-align: left;
  font-size: var(--fs-body);
  font-weight: 500;
  color: var(--color-text);
}
.qr-menu-item:hover:not(:disabled) { background: color-mix(in srgb, var(--color-text) 5%, transparent); }
.qr-menu-item small { font-size: var(--fs-sm); color: var(--color-text-muted); }
.qr-menu-danger { color: var(--color-unavailable); }

/* Dosed URL */
.qr-hero-url {
  display: flex;
  align-items: center;
  gap: var(--s1);
  max-width: 100%;
  font-size: var(--fs-sm);
  color: var(--color-text-muted);
}
.qr-hero-url code {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: ui-monospace, 'SF Mono', Menlo, monospace;
  font-size: var(--fs-sm);
}

/* Empty master */
.qr-master-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--s2);
  padding: var(--s5);
  text-align: center;
  color: var(--color-text-muted);
  font-size: var(--fs-body);
}
.qr-master-empty-full { gap: var(--s3); }
.qr-master-empty h3 { font-size: var(--fs-h3); color: var(--color-text); margin: 0; }
.qr-master-empty p { font-size: var(--fs-body); color: var(--color-text-muted); margin: 0; max-width: 22rem; }

/* ── Right rail: money + orders ──────────────────────────────────────── */
.qr-money {
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: var(--s3);
  padding: var(--s3);
  border-radius: calc(var(--u) * 2);
  background: linear-gradient(135deg, color-mix(in srgb, var(--color-text) 4%, transparent), transparent);
  border: 1px solid var(--border-soft);
}
.qr-money-main { display: flex; flex-direction: column; justify-content: center; }
.qr-money-value { font-size: var(--fs-money); font-weight: 800; color: var(--color-text); letter-spacing: -0.02em; line-height: 1; }
.qr-money-label { font-size: var(--fs-sm); color: var(--color-text-muted); margin-top: 2px; }
.qr-money-side { display: flex; flex-direction: column; align-items: flex-end; justify-content: space-between; gap: var(--s1); }
.qr-money-stat { display: flex; flex-direction: column; align-items: flex-end; }
.qr-money-stat-value { font-size: var(--fs-body); font-weight: 700; color: var(--color-text); }
.qr-money-stat-label { font-size: 0.62rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--color-text-muted); }
.qr-pills { display: flex; gap: var(--s1); }
.qr-pill {
  font-size: 0.62rem; font-weight: 700;
  padding: 2px var(--s1);
  border-radius: var(--r-pill);
}
.qr-pill-active { background: color-mix(in srgb, var(--color-warning) 12%, transparent); color: var(--color-warning); }
.qr-pill:not(.qr-pill-active) { background: var(--bg-grouped); color: var(--color-text-muted); border: 1px solid var(--border-soft); }

/* Order sections */
.qr-orders-section { display: flex; flex-direction: column; gap: var(--s1); }
.qr-section-label {
  font-size: var(--fs-sm);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
  padding: 0 2px;
}
.qr-order-list { display: flex; flex-direction: column; gap: var(--s1); }
.qr-order {
  --status-color: var(--color-text-muted);
  display: flex;
  align-items: center;
  gap: var(--s2);
  padding: var(--s2);
  border-radius: calc(var(--u) * 1.5);
  background: var(--bg-grouped);
  border: 1px solid var(--border-soft);
}
.qr-order.is-confirmed { --status-color: var(--color-info); }
.qr-order.is-preparing { --status-color: var(--color-warning); }
.qr-order.is-ready { --status-color: var(--color-available); }
.qr-order.is-done, .qr-order.is-unknown { --status-color: var(--color-text-muted); }
.qr-order-past { opacity: 0.62; }
.qr-order-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; background: var(--status-color); }
.qr-order-main { flex: 1; min-width: 0; }
.qr-order-line1 { display: flex; align-items: center; gap: var(--s1); font-size: var(--fs-body); font-weight: 600; color: var(--color-text); }
.qr-order-num { font-weight: 800; }
.qr-order-table { color: var(--color-text-muted); font-weight: 500; }
.qr-order-line2 { font-size: var(--fs-sm); color: var(--color-text-muted); margin-top: 1px; }
.qr-order-side { display: flex; flex-direction: column; align-items: flex-end; flex-shrink: 0; }
.qr-order-status { font-size: 0.62rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--status-color); }
.qr-order-time { font-size: var(--fs-sm); color: var(--color-text-muted); }

.qr-no-orders {
  display: flex;
  align-items: center;
  gap: var(--s1);
  padding: var(--s3);
  font-size: var(--fs-body);
  color: var(--color-text-muted);
}
.qr-no-orders-full { flex: 1; flex-direction: column; justify-content: center; }

/* ── Print sheet ─────────────────────────────────────────────────────── */
@media print {
  .qr-os > *:not(.print-sheet) { display: none !important; }
  .print-sheet { display: block !important; position: fixed; inset: 0; padding: 1cm; }
}
.print-sheet { display: none; }
.print-header { text-align: center; margin-bottom: 1.5rem; }
.print-header h1 { font-size: 1.5rem; margin: 0; color: var(--brand-color, var(--color-fulala-red)); }
.print-header p { color: var(--color-text-muted); margin: 0.25rem 0 0; }
.print-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1.5rem; }
.print-card { border: 1px solid var(--color-border); border-radius: 12px; padding: 1rem; text-align: center; page-break-inside: avoid; }
.print-qr { width: 180px; height: 180px; }
.print-label { font-weight: 700; font-size: 1.1rem; margin-top: 0.5rem; }
.print-seats { color: var(--color-text-muted); font-size: 0.85rem; }

/* ── Responsive: when the viewport itself is narrow, stack the rails ─── */
@media (max-width: 64rem) {
  .qr-rail { flex-basis: 15rem; }
  .qr-rail-right { flex-basis: 16rem; }
}
</style>
