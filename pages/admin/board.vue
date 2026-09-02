<script setup lang="ts">
// ============================================================================
// Kitchen board (KDS) — live 4-column board. Faithful port of the reference
// /admin/board: New / Preparing / Ready / Served, aging cues, advance actions.
// Wires to /api/board + /api/order/:id PATCH.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";
import type { Order } from "~/utils/types.ts";

definePageMeta({ layout: "admin" });

const auth = useAuth();
const locale = useLocale();
const router = useRouter();

onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value) router.push("/admin/login");
});

const { data: board, refresh } = await useFetch("/api/board");

// Poll every 5s for live updates
let timer: ReturnType<typeof setInterval> | null = null;
onMounted(() => { timer = setInterval(refresh, 5000); });
onUnmounted(() => { if (timer) clearInterval(timer); });

type Stage = "confirmed" | "preparing" | "ready" | "served";
const columns: { key: Stage; labelKey: string }[] = [
  { key: "confirmed", labelKey: "admin.colNew" },
  { key: "preparing", labelKey: "admin.colPreparing" },
  { key: "ready", labelKey: "admin.colReady" },
  { key: "served", labelKey: "admin.colServed" },
];

const titleKey: Record<Stage, string> = {
  confirmed: "admin.btnStart", preparing: "admin.btnReady", ready: "admin.btnServe", served: "admin.btnComplete",
};

function orderNum(o: { dailyNumber: number | null }): string {
  return o.dailyNumber != null ? `#${o.dailyNumber}` : "—";
}

function mins(ts: number): number {
  return Math.floor(((board.value?.now ?? Date.now()) - ts) / 60000);
}

function byStage(s: Stage) {
  return (board.value?.orders ?? []).filter((o) => {
    if (s === "served") return o.status === "served" || o.status === "collected";
    return o.status === s;
  });
}

async function advance(orderId: string, to: string) {
  await $fetch(`/api/order/${orderId}`, { method: "PATCH", body: { status: to } });
  await refresh();
}
</script>

<template>
  <div class="kds">
    <div class="cols">
      <section v-for="col in columns" :key="col.key" class="col">
        <h2 class="col-title">
          {{ locale.t(col.labelKey) }}
          <span class="count">{{ byStage(col.key).length }}</span>
        </h2>
        <div class="tickets">
          <article
            v-for="o in byStage(col.key)"
            :key="o.id"
            class="ticket"
            :class="{ warn: mins(o.createdAt) >= 8 && col.key !== 'served', late: mins(o.createdAt) >= 15 && col.key !== 'served' }"
          >
            <div class="ticket-top">
              <span class="num">#{{ orderNum(o) }}</span>
              <span class="table">{{ o.customerName ?? o.orderType }}</span>
              <span v-if="o.channel === 'qr'" class="channel-badge channel-qr">QR</span>
              <span v-else-if="o.channel === 'preorder'" class="channel-badge channel-pre">PRE</span>
              <span v-else-if="o.channel === 'walkin'" class="channel-badge channel-walk">WALK</span>
              <span class="age">{{ mins(o.createdAt) }}m</span>
            </div>
            <ul class="lines">
              <li v-for="line in o.lines" :key="line.id">
                <span class="qty">{{ line.quantity }}×</span> {{ line.name }}
                <span v-if="line.note" class="line-note"> · {{ line.note }}</span>
              </li>
            </ul>
            <div v-if="o.note" class="order-note">📝 {{ o.note }}</div>
            <div class="ticket-actions">
              <button
                v-if="col.key === 'confirmed'"
                class="btn"
                @click="advance(o.id, 'preparing')"
              >{{ locale.t("admin.btnStart") }}</button>
              <button
                v-else-if="col.key === 'preparing'"
                class="btn"
                @click="advance(o.id, 'ready')"
              >{{ locale.t("admin.btnReady") }}</button>
              <button
                v-else-if="col.key === 'ready'"
                class="btn"
                @click="advance(o.id, 'served')"
              >{{ locale.t("admin.btnServe") }}</button>
              <button
                v-else
                class="btn btn-done"
                @click="advance(o.id, 'collected')"
              >{{ locale.t("admin.btnComplete") }}</button>
            </div>
          </article>
          <p v-if="byStage(col.key).length === 0" class="empty">—</p>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.kds { padding: 1.5rem; height: calc(100dvh - 56px); display: flex; flex-direction: column; }
.cols { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; flex: 1; min-height: 0; }
.col { display: flex; flex-direction: column; min-height: 0; background: #FAFAFA; border: 1px solid #E5E5E5; border-radius: 0.75rem; padding: 0.75rem; }
.col-title { font-size: 0.875rem; text-transform: uppercase; letter-spacing: 0.05em; color: #525252; margin: 0 0 0.75rem; display: flex; justify-content: space-between; }
.count { background: #1a1a1a; color: #fff; border-radius: 999px; padding: 0 0.5rem; font-size: 0.75rem; }
.tickets { display: flex; flex-direction: column; gap: 0.75rem; overflow-y: auto; min-height: 0; }
.ticket { background: #fff; border: 1px solid #E5E5E5; border-left: 4px solid var(--color-accent, #2563eb); border-radius: 0.5rem; padding: 0.75rem; }
.ticket.warn { border-left-color: #d97706; }
.ticket.late { border-left-color: var(--color-fulala-red, #dc2626); }
.ticket-top { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem; }
.num { font-weight: 800; font-variant-numeric: tabular-nums; background: #1a1a1a; color: #fff; border-radius: 0.375rem; padding: 0 0.4rem; font-size: 0.875rem; }
.table { font-weight: 700; margin-right: auto; font-size: 0.875rem; color: #1a1a1a; }
.age { font-size: 0.75rem; color: #525252; font-variant-numeric: tabular-nums; }
.lines { margin: 0 0 0.6rem; font-size: 0.875rem; display: flex; flex-direction: column; gap: 0.15rem; padding-left: 0; list-style: none; }
.qty { font-weight: 600; color: #1a1a1a; }
.line-note { color: var(--color-fulala-red, #dc2626); font-style: italic; font-size: 0.8rem; }
.channel-badge { font-size: 0.6rem; font-weight: 700; padding: 0.1rem 0.35rem; border-radius: 0.25rem; letter-spacing: 0.03em; }
.channel-qr { background: #2563eb; color: #fff; }
.channel-pre { background: #7c3aed; color: #fff; }
.channel-walk { background: #16a34a; color: #fff; }
.order-note { font-size: 0.75rem; color: #525252; background: #FFF7ED; border-left: 3px solid #d97706; padding: 0.25rem 0.5rem; margin-bottom: 0.5rem; border-radius: 0.25rem; }
.btn { width: 100%; padding: 0.4rem 0.6rem; border: 1px solid #E5E5E5; border-radius: 0.5rem; background: #1a1a1a; color: #fff; font-size: 0.875rem; font-weight: 500; cursor: pointer; }
.btn-done { background: var(--color-available, #16a34a); }
.empty { text-align: center; padding: 1rem 0; color: #6B6B6B; font-size: 0.875rem; }
</style>
