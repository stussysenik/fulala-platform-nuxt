<script setup lang="ts">
// ============================================================================
// Admin QR codes — AREA-FIRST view. Pick your area (Garden / Downstairs /
// Upstairs) → see that area's tables with QR codes + live order analytics
// side by side. No tab switching: the QR management and the order context
// are visible together.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";

definePageMeta({ layout: "admin" });

const auth = useAuth();
const locale = useLocale();
const router = useRouter();

onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value) router.push("/admin/login");
});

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

// Auto-select the first floor once data loads
watch(floors, (f) => {
  if (f && f.length > 0 && !selectedFloor.value) {
    selectedFloor.value = f[0].id;
  }
}, { immediate: true });

const currentFloor = computed(() => floors.value?.find((f) => f.id === selectedFloor.value) ?? null);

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
  a.download = `fulala-table-${label}-qr.png`;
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
  const base = typeof window !== "undefined" ? window.location.origin : "";
  const params = new URLSearchParams();
  if (label) params.set("t", label);
  if (seats) params.set("s", String(seats));
  const qs = params.toString();
  return `${base}/t/${token}${qs ? `?${qs}` : ""}`;
}

function statusColor(status: string): string {
  switch (status) {
    case "confirmed": return "#2563eb";
    case "preparing": return "#d97706";
    case "ready": return "#16a34a";
    case "served": return "#6B6B6B";
    case "collected": return "#6B6B6B";
    default: return "#9ca3af";
  }
}

function statusLabel(status: string): string {
  switch (status) {
    case "confirmed": return "Confirmed";
    case "preparing": return "Preparing";
    case "ready": return "Ready";
    case "served": return "Served";
    case "collected": return "Collected";
    default: return status;
  }
}

function timeAgo(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 60000);
  if (diff < 1) return "just now";
  if (diff < 60) return `${diff}m ago`;
  return `${Math.floor(diff / 60)}h ${diff % 60}m ago`;
}
</script>

<template>
  <div class="qr-dashboard">
    <!-- Header -->
    <div class="qr-header">
      <div>
        <h2 class="qr-title">{{ locale.t("admin.qrCodes") }}</h2>
        <p class="qr-subtitle">Pick an area to manage its table codes and orders</p>
      </div>
      <button
        class="qr-print-btn"
        :disabled="sheetLoading"
        @click="openPrintSheet"
      >
        <span>🖨️</span>
        {{ sheetLoading ? "Generating…" : "Print all codes" }}
      </button>
    </div>

    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <!-- AREA SELECTOR — the immediate first decision                       -->
    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <div class="qr-areas">
      <button
        v-for="f in floors"
        :key="f.id"
        class="qr-area-btn"
        :class="{ active: selectedFloor === f.id }"
        @click="selectedFloor = f.id"
      >
        <div class="qr-area-name">{{ f.name }}</div>
        <div class="qr-area-meta">
          <span>{{ f.stats.tableCount }} tables</span>
          <span class="qr-area-dot" />
          <span>{{ f.stats.seats }} seats</span>
        </div>
        <div v-if="f.stats.activeCount > 0" class="qr-area-badge">
          {{ f.stats.activeCount }} active
        </div>
      </button>
    </div>

    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <!-- MAIN SPLIT VIEW — QR codes + Order analytics side by side         -->
    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <div v-if="currentFloor" class="qr-split">
      <!-- LEFT: QR codes for this area's tables -->
      <div class="qr-panel qr-panel-codes">
        <div class="qr-panel-header">
          <h3 class="qr-panel-title">{{ currentFloor.name }} — Tables</h3>
          <span class="qr-panel-count">{{ currentFloor.tables.length }} tables</span>
        </div>

        <div class="qr-tables-grid">
          <div
            v-for="t in currentFloor.tables"
            :key="t.id"
            class="qr-table-card"
          >
            <!-- Table identity -->
            <div class="qr-table-top">
              <div class="qr-table-label">
                <div class="qr-table-icon">{{ t.label }}</div>
                <div>
                  <div class="qr-table-name">Table {{ t.label }}</div>
                  <div class="qr-table-seats">{{ t.seats }} seats</div>
                </div>
              </div>
              <div
                v-if="t.status !== 'free'"
                class="qr-table-status"
                :style="{ background: t.status === 'occupied' ? 'rgba(217,119,6,0.1)' : 'rgba(107,107,107,0.1)', color: t.status === 'occupied' ? '#d97706' : '#6B6B6B' }"
              >
                {{ t.status }}
              </div>
            </div>

            <!-- QR image -->
            <div class="qr-table-image">
              <div v-if="t.token && qrImages[t.id]" class="qr-img-wrap">
                <img :src="qrImages[t.id]" :alt="`QR for table ${t.label}`" class="qr-img" />
              </div>
              <div v-else-if="t.token" class="qr-img-loading">
                <div class="qr-spinner" />
              </div>
              <div v-else class="qr-img-empty">
                <span class="qr-empty-icon">📱</span>
                <span class="qr-empty-text">No code yet</span>
              </div>
            </div>

            <!-- URL preview -->
            <div v-if="t.token" class="qr-table-url">
              {{ orderUrl(t.token, t.label, t.seats) }}
            </div>

            <!-- Actions -->
            <div class="qr-table-actions">
              <button
                v-if="!t.token"
                class="qr-btn qr-btn-primary"
                :disabled="busyId === t.id"
                @click="provision(t.id)"
              >
                {{ busyId === t.id ? "…" : "Generate code" }}
              </button>
              <template v-else>
                <button
                  class="qr-btn qr-btn-primary"
                  :disabled="busyId === t.id"
                  @click="downloadQr(t.id, t.label)"
                >
                  ↓ PNG
                </button>
                <button
                  class="qr-btn qr-btn-icon"
                  :disabled="busyId === t.id"
                  @click="rotateTable(t.id)"
                  title="Rotate (invalidate old code)"
                >
                  🔄
                </button>
                <button
                  class="qr-btn qr-btn-icon qr-btn-danger"
                  :disabled="busyId === t.id"
                  @click="deactivate(t.id)"
                  title="Deactivate"
                >
                  ✕
                </button>
              </template>
            </div>
          </div>
        </div>
      </div>

      <!-- RIGHT: Order analytics for this area -->
      <div class="qr-panel qr-panel-orders">
        <div class="qr-panel-header">
          <h3 class="qr-panel-title">Orders</h3>
          <div class="qr-orders-summary">
            <span class="qr-stat-pill qr-stat-active">{{ currentFloor.stats.activeCount }} active</span>
            <span class="qr-stat-pill qr-stat-past">{{ currentFloor.stats.pastCount }} today</span>
          </div>
        </div>

        <!-- Revenue bar -->
        <div class="qr-revenue-bar">
          <div class="qr-revenue-item">
            <span class="qr-revenue-label">Revenue today</span>
            <span class="qr-revenue-value">{{ locale.money(currentFloor.stats.revenueToday) }}</span>
          </div>
          <div class="qr-revenue-item">
            <span class="qr-revenue-label">Avg. order</span>
            <span class="qr-revenue-value">{{ locale.money(currentFloor.stats.pastCount > 0 ? Math.round(currentFloor.stats.revenueToday / currentFloor.stats.pastCount) : 0) }}</span>
          </div>
        </div>

        <!-- Active orders -->
        <div v-if="currentFloor.activeOrders.length > 0" class="qr-orders-section">
          <div class="qr-section-label">Now serving</div>
          <div class="qr-order-list">
            <div
              v-for="o in currentFloor.activeOrders"
              :key="o.id"
              class="qr-order-item"
            >
              <div class="qr-order-dot" :style="{ background: statusColor(o.status) }" />
              <div class="qr-order-info">
                <div class="qr-order-line1">
                  <span class="qr-order-num">#{{ o.dailyNumber ?? "—" }}</span>
                  <span class="qr-order-table">Table {{ o.tableLabel }}</span>
                </div>
                <div class="qr-order-line2">
                  {{ o.itemCount }} items · {{ locale.money(o.total) }}
                </div>
              </div>
              <div class="qr-order-meta">
                <span class="qr-order-status" :style="{ color: statusColor(o.status) }">{{ statusLabel(o.status) }}</span>
                <span class="qr-order-time">{{ timeAgo(o.createdAt) }}</span>
              </div>
            </div>
          </div>
        </div>

        <div v-else class="qr-no-orders">
          <span class="qr-no-orders-icon">✨</span>
          <span>No active orders in {{ currentFloor.name }}</span>
        </div>

        <!-- Past orders -->
        <div v-if="currentFloor.pastOrders.length > 0" class="qr-orders-section">
          <div class="qr-section-label">Completed today</div>
          <div class="qr-order-list qr-order-list-past">
            <div
              v-for="o in currentFloor.pastOrders.slice(0, 10)"
              :key="o.id"
              class="qr-order-item qr-order-item-past"
            >
              <div class="qr-order-dot" :style="{ background: statusColor(o.status) }" />
              <div class="qr-order-info">
                <div class="qr-order-line1">
                  <span class="qr-order-num">#{{ o.dailyNumber ?? "—" }}</span>
                  <span class="qr-order-table">Table {{ o.tableLabel }}</span>
                </div>
                <div class="qr-order-line2">
                  {{ o.itemCount }} items · {{ locale.money(o.total) }}
                </div>
              </div>
              <span class="qr-order-time">{{ timeAgo(o.createdAt) }}</span>
            </div>
          </div>
        </div>

        <div v-if="currentFloor.pastOrders.length === 0 && currentFloor.activeOrders.length === 0" class="qr-no-orders qr-no-orders-full">
          <span class="qr-no-orders-icon">📋</span>
          <span>No orders yet. Scan a QR code to get started!</span>
        </div>
      </div>
    </div>

    <!-- Empty state: no floors configured -->
    <div v-else-if="floors && floors.length === 0" class="qr-empty-state">
      <span class="qr-empty-state-icon">🪑</span>
      <h3>No areas configured</h3>
      <p>Set up floor plans and tables in Seating to start generating QR codes.</p>
      <NuxtLink to="/admin/seating" class="qr-btn qr-btn-primary">Go to Seating →</NuxtLink>
    </div>

    <!-- Print sheet (hidden, shown for print) -->
    <div v-if="printSheet" class="print-sheet">
      <div class="print-header">
        <h1>FULALA — Table QR Codes</h1>
        <p>Scan to order from your phone</p>
      </div>
      <div class="print-grid">
        <div v-for="c in sheetCodes" :key="c.label" class="print-card">
          <img :src="c.dataUrl" :alt="`Table ${c.label}`" class="print-qr" />
          <div class="print-label">Table {{ c.label }}</div>
          <div class="print-seats">{{ c.seats }} seats</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.qr-dashboard {
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  height: 100%;
}

/* ── Header ── */
.qr-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  flex-shrink: 0;
}
.qr-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: #2C2C2C;
  margin: 0;
}
.qr-subtitle {
  font-size: 0.78rem;
  color: #6B6B6B;
  margin: 0.2rem 0 0;
}
.qr-print-btn {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  border: none;
  background: #2C2C2C;
  color: #fff;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: opacity 0.15s ease;
}
.qr-print-btn:hover { opacity: 0.85; }
.qr-print-btn:disabled { opacity: 0.5; cursor: default; }

/* ── Area selector ── */
.qr-areas {
  display: flex;
  gap: 0.6rem;
  flex-shrink: 0;
}
.qr-area-btn {
  flex: 1;
  max-width: 200px;
  padding: 0.85rem 1rem;
  border-radius: 0.75rem;
  border: 2px solid #E8E8E4;
  background: #fff;
  cursor: pointer;
  text-align: left;
  transition: all 0.15s ease;
  position: relative;
}
.qr-area-btn:hover {
  border-color: #ccc;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0,0,0,0.06);
}
.qr-area-btn.active {
  border-color: #2C2C2C;
  background: #FAFAF8;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
}
.qr-area-name {
  font-size: 0.95rem;
  font-weight: 700;
  color: #2C2C2C;
}
.qr-area-meta {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.72rem;
  color: #9ca3af;
  margin-top: 0.2rem;
}
.qr-area-dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: #d1d5db;
}
.qr-area-badge {
  position: absolute;
  top: 0.6rem;
  right: 0.6rem;
  font-size: 0.65rem;
  font-weight: 700;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  background: #d97706;
  color: #fff;
}

/* ── Split view ── */
.qr-split {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  flex: 1;
  min-height: 0;
}

/* ── Panels ── */
.qr-panel {
  background: #fff;
  border: 1px solid #E8E8E4;
  border-radius: 0.75rem;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-height: 0;
}
.qr-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.85rem 1rem;
  border-bottom: 1px solid #E8E8E4;
  flex-shrink: 0;
}
.qr-panel-title {
  font-size: 0.85rem;
  font-weight: 700;
  color: #2C2C2C;
  margin: 0;
}
.qr-panel-count {
  font-size: 0.7rem;
  color: #9ca3af;
  font-weight: 500;
}

/* ── QR codes panel ── */
.qr-panel-codes {
  /* scrolls internally */
}
.qr-tables-grid {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0.75rem;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 0.75rem;
  align-content: start;
}
.qr-table-card {
  border: 1px solid #E8E8E4;
  border-radius: 0.6rem;
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  background: #FAFAF8;
}
.qr-table-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.qr-table-label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.qr-table-icon {
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 0.85rem;
  background: color-mix(in srgb, var(--color-fulala-red) 10%, transparent);
  color: var(--color-fulala-red);
}
.qr-table-name {
  font-size: 0.82rem;
  font-weight: 700;
  color: #2C2C2C;
}
.qr-table-seats {
  font-size: 0.68rem;
  color: #9ca3af;
}
.qr-table-status {
  font-size: 0.62rem;
  font-weight: 700;
  padding: 0.15rem 0.45rem;
  border-radius: 999px;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

/* QR image area */
.qr-table-image {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 120px;
}
.qr-img-wrap {
  background: #fff;
  padding: 0.4rem;
  border-radius: 0.4rem;
  border: 1px solid #E8E8E4;
}
.qr-img {
  width: 100px;
  height: 100px;
  display: block;
}
.qr-img-loading {
  width: 100px;
  height: 100px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.qr-spinner {
  width: 1.5rem;
  height: 1.5rem;
  border: 2px solid #E8E8E4;
  border-top-color: #2C2C2C;
  border-radius: 50%;
  animation: qr-spin 0.6s linear infinite;
}
@keyframes qr-spin { to { transform: rotate(360deg); } }
.qr-img-empty {
  width: 100px;
  height: 100px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  border: 2px dashed #E8E8E4;
  border-radius: 0.4rem;
  background: #fff;
}
.qr-empty-icon { font-size: 1.5rem; }
.qr-empty-text { font-size: 0.65rem; color: #9ca3af; }

.qr-table-url {
  font-size: 0.62rem;
  color: #9ca3af;
  background: #fff;
  padding: 0.25rem 0.4rem;
  border-radius: 0.25rem;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border: 1px solid #E8E8E4;
}

/* Table actions */
.qr-table-actions {
  display: flex;
  gap: 0.35rem;
}
.qr-btn {
  border: none;
  border-radius: 0.4rem;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s ease;
}
.qr-btn:disabled { opacity: 0.5; cursor: default; }
.qr-btn-primary {
  flex: 1;
  padding: 0.5rem 0.75rem;
  background: #2C2C2C;
  color: #fff;
}
.qr-btn-primary:hover:not(:disabled) { opacity: 0.85; }
.qr-btn-icon {
  width: 2rem;
  height: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #FAFAF8;
  color: #525252;
  border: 1px solid #E8E8E4;
  border-radius: 0.4rem;
  cursor: pointer;
}
.qr-btn-icon:hover:not(:disabled) { background: #f0f0f0; }
.qr-btn-danger { color: #dc2626; }
.qr-btn-danger:hover:not(:disabled) { background: rgba(220,38,38,0.08); }

/* ── Orders panel ── */
.qr-panel-orders {
  /* scrolls internally */
}
.qr-orders-summary {
  display: flex;
  gap: 0.35rem;
}
.qr-stat-pill {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
}
.qr-stat-active {
  background: rgba(217,119,6,0.1);
  color: #d97706;
}
.qr-stat-past {
  background: #FAFAF8;
  color: #6B6B6B;
  border: 1px solid #E8E8E4;
}

/* Revenue bar */
.qr-revenue-bar {
  display: flex;
  gap: 1.5rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #E8E8E4;
  flex-shrink: 0;
}
.qr-revenue-item {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}
.qr-revenue-label {
  font-size: 0.65rem;
  color: #9ca3af;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.qr-revenue-value {
  font-size: 1rem;
  font-weight: 800;
  color: #2C2C2C;
}

/* Order sections */
.qr-orders-section {
  padding: 0.75rem 1rem;
  flex-shrink: 0;
}
.qr-section-label {
  font-size: 0.65rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #9ca3af;
  margin-bottom: 0.5rem;
}
.qr-order-list {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}
.qr-order-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem 0.6rem;
  border-radius: 0.4rem;
  background: #FAFAF8;
  border: 1px solid #E8E8E4;
}
.qr-order-item-past {
  opacity: 0.7;
}
.qr-order-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.qr-order-info {
  flex: 1;
  min-width: 0;
}
.qr-order-line1 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: #2C2C2C;
}
.qr-order-num {
  font-weight: 800;
}
.qr-order-table {
  color: #6B6B6B;
  font-weight: 500;
}
.qr-order-line2 {
  font-size: 0.68rem;
  color: #9ca3af;
  margin-top: 0.1rem;
}
.qr-order-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.1rem;
  flex-shrink: 0;
}
.qr-order-status {
  font-size: 0.65rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.qr-order-time {
  font-size: 0.62rem;
  color: #9ca3af;
}

/* No orders */
.qr-no-orders {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 1rem;
  font-size: 0.78rem;
  color: #9ca3af;
}
.qr-no-orders-icon { font-size: 1.2rem; }
.qr-no-orders-full {
  flex: 1;
  flex-direction: column;
  padding: 2rem;
}

/* Empty state */
.qr-empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  text-align: center;
  padding: 2rem;
}
.qr-empty-state-icon { font-size: 2rem; }
.qr-empty-state h3 {
  font-size: 1rem;
  color: #2C2C2C;
  margin: 0;
}
.qr-empty-state p {
  font-size: 0.78rem;
  color: #6B6B6B;
  margin: 0;
}

/* ── Print sheet ── */
@media print {
  .qr-dashboard > *:not(.print-sheet) { display: none !important; }
  .print-sheet { display: block !important; position: fixed; inset: 0; padding: 1cm; }
}
.print-sheet { display: none; }
.print-header { text-align: center; margin-bottom: 1.5rem; }
.print-header h1 { font-size: 1.5rem; margin: 0; }
.print-header p { color: #6B6B6B; margin: 0.25rem 0 0; }
.print-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1.5rem; }
.print-card { border: 1px solid #E8E8E4; border-radius: 12px; padding: 1rem; text-align: center; page-break-inside: avoid; }
.print-qr { width: 180px; height: 180px; }
.print-label { font-weight: 700; font-size: 1.1rem; margin-top: 0.5rem; }
.print-seats { color: #6B6B6B; font-size: 0.85rem; }

/* ── Responsive: stack panels on narrow ── */
@media (max-width: 700px) {
  .qr-split {
    grid-template-columns: 1fr;
  }
  .qr-areas {
    overflow-x: auto;
  }
}
</style>
