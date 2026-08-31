<script setup lang="ts">
// ============================================================================
// Admin history — today's serving trends + rolling order history. Faithful port
// of the reference /admin/history: dailyTrends dashboard (revenue, peak hour,
// by-hour bars, top items, slowest prep) and a day-grouped ledger with gap
// timing. Wires to /api/order-analytics.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";
import ProvenanceChip from "~/components/ProvenanceChip.vue";

definePageMeta({ layout: "admin" });

const auth = useAuth();
const locale = useLocale();
const router = useRouter();

onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value) router.push("/admin/login");
});

interface Summary {
  orderCount: number; totalRevenue: number; peakHour: number | null;
  byHour: { hour: number; count: number }[];
  topItems: { name: string; quantity: number }[];
  prep: { avgMs: number | null; p90Ms: number | null };
  handoff: { avgMs: number | null; p90Ms: number | null };
  slowest: { orderNumber: string; prepMs: number }[];
}
interface HistoryRow {
  id: string; dayKey: string; orderNumber: string; createdAt: number;
  itemCount: number; tableNumber: string | null; source: string;
  total: number; status: string; kdsStatus: string;
}
const { data } = await useFetch<{ summary: Summary; history: HistoryRow[] }>("/api/order-analytics");

const summary = computed(() => data.value?.summary ?? null);
const rows = computed(() => data.value?.history ?? []);

function dur(ms: number | null): string {
  if (ms == null) return "—";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m < 60) return rem ? `${m}m ${rem}s` : `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
function hourLabel(h: number): string { return `${String(h).padStart(2, "0")}h`; }
function clock(at: number): string {
  return new Date(at).toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" });
}
function dayLabel(dayKey: string): string {
  return new Date(`${dayKey}T12:00:00`).toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "short" });
}

const peakCount = computed(() => Math.max(1, ...(summary.value?.byHour ?? []).map((h) => h.count)));

// Group rolling history by day; attach gap since the older neighbor.
const dayGroups = computed(() => {
  const groups: { dayKey: string; orders: { row: HistoryRow; gapMs: number | null }[] }[] = [];
  const list = rows.value;
  for (let i = 0; i < list.length; i++) {
    const row = list[i];
    const key = row.dayKey ?? "—";
    let group = groups.find((g) => g.dayKey === key);
    if (!group) { group = { dayKey: key, orders: [] }; groups.push(group); }
    const older = list[i + 1];
    const gapMs = older && older.dayKey === row.dayKey ? row.createdAt - older.createdAt : null;
    group.orders.push({ row, gapMs });
  }
  return groups;
});

const openId = ref<string | null>(null);
function toggle(id: string) { openId.value = openId.value === id ? null : id; }
</script>

<template>
  <div class="history p-4 flex flex-col gap-4" style="max-width: 1100px;">
    <header class="flex items-baseline justify-between gap-3">
      <h1 class="text-xl font-bold m-0" style="color: #2C2C2C;">{{ locale.t("admin.historyTitle") }}</h1>
      <p class="m-0 text-sm" style="color: #6B6B6B;">{{ locale.t("admin.historySubtitle") }}</p>
    </header>

    <!-- Trends dashboard (today) -->
    <section v-if="summary" class="dash">
      <div class="stat-grid">
        <div class="stat">
          <span class="stat-num">{{ summary.orderCount }}</span>
          <span class="stat-label">{{ locale.t("admin.historyOrdersToday") }}</span>
        </div>
        <div class="stat">
          <span class="stat-num">{{ summary.totalRevenue.toLocaleString("cs-CZ") }}<small> Kč</small></span>
          <span class="stat-label">{{ locale.t("admin.historyRevenue") }}</span>
        </div>
        <div class="stat">
          <span class="stat-num">{{ summary.peakHour != null ? hourLabel(summary.peakHour) : "—" }}</span>
          <span class="stat-label">{{ locale.t("admin.historyPeakHour") }}</span>
        </div>
        <div class="stat">
          <span class="stat-num">{{ dur(summary.prep.avgMs) }}</span>
          <span class="stat-label">{{ locale.t("admin.historyAvgPrep") }} <span class="p90">p90 {{ dur(summary.prep.p90Ms) }}</span></span>
        </div>
        <div class="stat">
          <span class="stat-num">{{ dur(summary.handoff.avgMs) }}</span>
          <span class="stat-label">{{ locale.t("admin.historyAvgHandoff") }} <span class="p90">p90 {{ dur(summary.handoff.p90Ms) }}</span></span>
        </div>
      </div>

      <div class="panels">
        <div class="panel">
          <h2 class="panel-title">{{ locale.t("admin.historyByHour") }}</h2>
          <div v-if="summary.byHour.length" class="bars">
            <div v-for="h in summary.byHour" :key="h.hour" class="bar-col">
              <div class="bar" :style="{ height: `${(h.count / peakCount) * 100}%` }" :title="`${h.count} orders`"></div>
              <span class="bar-x">{{ hourLabel(h.hour) }}</span>
              <span class="bar-n">{{ h.count }}</span>
            </div>
          </div>
          <p v-else class="muted small">{{ locale.t("admin.historyNoOrdersToday") }}</p>
        </div>
        <div class="panel">
          <h2 class="panel-title">{{ locale.t("admin.historyTopItems") }}</h2>
          <ol v-if="summary.topItems.length" class="top">
            <li v-for="it in summary.topItems" :key="it.name"><span class="top-name">{{ it.name }}</span><span class="top-qty">×{{ it.quantity }}</span></li>
          </ol>
          <p v-else class="muted small">—</p>
        </div>
        <div class="panel">
          <h2 class="panel-title">{{ locale.t("admin.historySlowestPrep") }}</h2>
          <ol v-if="summary.slowest.length" class="top">
            <li v-for="s in summary.slowest" :key="s.orderNumber"><span class="top-name">{{ s.orderNumber }}</span><span class="top-qty">{{ dur(s.prepMs) }}</span></li>
          </ol>
          <p v-else class="muted small">—</p>
        </div>
      </div>
    </section>
    <p v-else class="muted">{{ locale.t("admin.historyLoading") }}</p>

    <!-- Rolling history grouped by day -->
    <section class="ledger">
      <div v-for="group in dayGroups" :key="group.dayKey" class="day">
        <h2 class="day-head">{{ group.dayKey === "—" ? locale.t("admin.historyUnknownDay") : dayLabel(group.dayKey) }}</h2>
        <ul class="orders">
          <li v-for="{ row, gapMs } in group.orders" :key="row.id" class="order">
            <button type="button" class="order-row" @click="toggle(row.id)" :aria-expanded="openId === row.id">
              <span class="o-num">{{ row.orderNumber }}</span>
              <span class="o-time">{{ clock(row.createdAt) }}</span>
              <span class="o-meta">{{ row.itemCount }} {{ row.itemCount === 1 ? locale.t("admin.historyItem") : locale.t("admin.historyItems") }}{{ row.tableNumber ? ` · ${locale.t("admin.table")} ${row.tableNumber}` : ` · ${row.source}` }}</span>
              <span class="o-total">{{ row.total.toLocaleString("cs-CZ") }} Kč</span>
              <span class="o-status" :data-status="row.status">{{ row.kdsStatus ?? row.status }}</span>
              <span v-if="gapMs != null" class="o-gap">+{{ dur(gapMs) }}</span>
            </button>
            <div v-if="openId === row.id" class="order-detail">
              <ProvenanceChip :order-id="row.id" open />
            </div>
          </li>
        </ul>
      </div>
      <p v-if="!rows.length" class="muted">{{ locale.t("admin.historyNoOrders") }}</p>
    </section>
  </div>
</template>

<style scoped>
.muted { color: #6B6B6B; margin: 0; }
.small { font-size: 0.8rem; }
.stat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 0.75rem; }
.stat { background: #fff; border: 1px solid #E8E8E4; border-radius: 0.5rem; padding: 0.85rem 1rem; display: flex; flex-direction: column; gap: 0.2rem; }
.stat-num { font-size: 1.5rem; font-weight: 800; font-variant-numeric: tabular-nums; }
.stat-num small { font-size: 0.8rem; font-weight: 600; color: #6B6B6B; }
.stat-label { font-size: 0.78rem; color: #6B6B6B; }
.p90 { opacity: 0.7; margin-left: 0.25rem; }
.panels { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 0.75rem; margin-top: 0.75rem; }
@media (max-width: 720px) { .panels { grid-template-columns: 1fr; } }
.panel { background: #fff; border: 1px solid #E8E8E4; border-radius: 0.5rem; padding: 0.85rem 1rem; }
.panel-title { margin: 0 0 0.6rem; font-size: 0.82rem; text-transform: uppercase; letter-spacing: 0.05em; color: #6B6B6B; }
.bars { display: flex; align-items: flex-end; gap: 0.4rem; height: 110px; }
.bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 0.2rem; height: 100%; }
.bar { width: 100%; max-width: 28px; min-height: 3px; background: var(--color-fulala-red); border-radius: 3px 3px 0 0; }
.bar-x { font-size: 0.65rem; color: #6B6B6B; }
.bar-n { font-size: 0.65rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.top { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.4rem; }
.top li { display: flex; justify-content: space-between; gap: 0.5rem; font-size: 0.85rem; }
.top-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.top-qty { font-weight: 700; font-variant-numeric: tabular-nums; color: var(--color-fulala-red); flex-shrink: 0; }
.ledger { display: flex; flex-direction: column; gap: 1rem; }
.day-head { margin: 0 0 0.4rem; font-size: 0.85rem; font-weight: 700; color: #6B6B6B; }
.orders { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.4rem; }
.order { background: #fff; border: 1px solid #E8E8E4; border-radius: 0.5rem; overflow: hidden; }
.order-row { display: grid; grid-template-columns: auto auto 1fr auto auto auto; align-items: center; gap: 0.6rem; width: 100%; padding: 0.6rem 0.8rem; border: none; background: transparent; cursor: pointer; font: inherit; text-align: left; }
.order-row:hover { background: rgba(0,0,0,0.02); }
.o-num { font-weight: 800; font-variant-numeric: tabular-nums; color: var(--color-fulala-red); }
.o-time { font-variant-numeric: tabular-nums; color: #6B6B6B; font-size: 0.85rem; }
.o-meta { color: #6B6B6B; font-size: 0.82rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.o-total { font-weight: 600; font-variant-numeric: tabular-nums; }
.o-status { font-size: 0.7rem; padding: 0.1rem 0.45rem; border-radius: 999px; background: rgba(0,0,0,0.06); color: #4b5563; text-transform: capitalize; }
.o-status[data-status='completed'] { background: rgba(22,163,74,0.12); color: #15803d; }
.o-gap { font-size: 0.7rem; color: #9ca3af; font-variant-numeric: tabular-nums; }
.order-detail { padding: 0.5rem 0.8rem 0.8rem; border-top: 1px solid #eee; }
@media (max-width: 640px) { .order-row { grid-template-columns: auto 1fr auto; row-gap: 0.2rem; } .o-meta, .o-gap { grid-column: 1 / -1; } }
</style>
