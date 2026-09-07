<script setup lang="ts">
// Admin print management — view print history, reprint any ticket,
// see what's been printed and what hasn't.
import { useLocale } from '~/composables/useLocale.ts'
import { usePrinter } from '~/composables/usePrinter.ts'
import type { Order } from '~/utils/types.ts'

definePageMeta({ layout: 'admin' })
const locale = useLocale()
const printer = usePrinter()

interface PrintLogEntry {
  id: string
  orderId: string
  type: string
  status: string
  triggeredBy: string
  actor?: string
  createdAt: number
  completedAt?: number
}

const orders = ref<Order[]>([])
const printLogs = ref<PrintLogEntry[]>([])
const loading = ref(true)

async function load() {
  try {
    const res = await $fetch<{ orders: Order[] }>('/api/board')
    orders.value = res.orders
    // Load print logs for each order
    const allLogs: PrintLogEntry[] = []
    for (const o of orders.value.slice(0, 10)) {
      try {
        const logs = await $fetch<{ jobs: PrintLogEntry[] }>(`/api/print/${o.id}`)
        allLogs.push(...logs.jobs)
      } catch {}
    }
    printLogs.value = allLogs.sort((a, b) => b.createdAt - a.createdAt).slice(0, 50)
  } catch (e) {
    console.error('[print-mgmt] load failed', e)
  } finally {
    loading.value = false
  }
}

onMounted(load)

async function reprint(orderId: string, type: 'kitchen' | 'drinks' | 'receipt') {
  const fullOrder = await $fetch<Order>(`/api/orders/${orderId}`).catch(() => null)
  if (fullOrder) await printer.printTicketByType(fullOrder, type)
}

function timeAgo(ts: number) {
  const mins = Math.floor((Date.now() - ts) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  return `${Math.floor(mins / 60)}h ago`
}

const typeLabel = (t: string) => ({ kitchen: '🍳 Kitchen', drinks: '🥤 Drinks', receipt: '🧾 Receipt' }[t] ?? t)
const statusLabel = (s: string) => ({ pending: '⏳ Pending', done: '✅ Done', failed: '❌ Failed', printing: '🖨️ Printing' }[s] ?? s)
</script>

<template>
  <main class="print-mgmt">
    <header class="pm-header">
      <h1>Print Management</h1>
      <div class="pm-printer-status">
        <span v-if="printer.isPrinterReady.value" class="status-ready">
          🖨️ {{ printer.printerName.value }}
        </span>
        <span v-else-if="printer.isAndroidBridge.value" class="status-offline">
          🖨️ No printer connected
        </span>
        <span v-else class="status-browser">
          🖨️ Browser mode
        </span>
      </div>
    </header>

    <!-- Active orders with print buttons -->
    <section class="pm-section">
      <h2>Active Orders</h2>
      <div v-if="loading" class="pm-loading">Loading…</div>
      <div v-else-if="orders.length === 0" class="pm-empty">No active orders</div>
      <div v-else class="pm-orders">
        <div v-for="o in orders" :key="o.id" class="pm-order">
          <div class="pm-order-info">
            <span class="pm-order-id">#{{ o.id.slice(0, 8) }}</span>
            <span class="pm-order-table">{{ o.customerName || o.tableToken || '—' }}</span>
            <span class="pm-order-items">{{ o.lines.length }} items</span>
          </div>
          <div class="pm-order-prints">
            <button @click="reprint(o.id, 'kitchen')">🍳 Kitchen</button>
            <button @click="reprint(o.id, 'drinks')">🥤 Drinks</button>
            <button @click="reprint(o.id, 'receipt')">🧾 Receipt</button>
          </div>
        </div>
      </div>
    </section>

    <!-- Print history -->
    <section class="pm-section">
      <h2>Recent Print Jobs</h2>
      <div v-if="printLogs.length === 0" class="pm-empty">No print jobs yet</div>
      <div v-else class="pm-logs">
        <div v-for="log in printLogs" :key="log.id" class="pm-log">
          <span class="pm-log-type">{{ typeLabel(log.type) }}</span>
          <span class="pm-log-order">#{{ log.orderId.slice(0, 8) }}</span>
          <span class="pm-log-status">{{ statusLabel(log.status) }}</span>
          <span class="pm-log-time">{{ timeAgo(log.createdAt) }}</span>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped>
.print-mgmt { padding: 1.5rem; max-width: 800px; margin: 0 auto; }
.pm-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; }
.pm-header h1 { font-size: 1.5rem; font-weight: 800; margin: 0; }
.pm-printer-status { font-size: 0.85rem; font-weight: 600; }
.status-ready { color: #16a34a; }
.status-offline { color: #dc2626; }
.status-browser { color: #6B6B6B; }
.pm-section { margin-bottom: 2rem; }
.pm-section h2 { font-size: 1rem; font-weight: 700; color: #6B6B6B; text-transform: uppercase; letter-spacing: 0.05em; margin: 0 0 0.75rem; }
.pm-loading, .pm-empty { color: #6B6B6B; padding: 1rem 0; }
.pm-orders { display: flex; flex-direction: column; gap: 0.5rem; }
.pm-order { display: flex; justify-content: space-between; align-items: center; padding: 0.75rem; background: #fff; border: 1px solid #E5E5E5; border-radius: 8px; }
.pm-order-info { display: flex; gap: 1rem; align-items: center; }
.pm-order-id { font-weight: 700; font-size: 0.85rem; }
.pm-order-table { color: #6B6B6B; font-size: 0.85rem; }
.pm-order-items { font-size: 0.75rem; color: #999; }
.pm-order-prints { display: flex; gap: 0.25rem; }
.pm-order-prints button {
  padding: 0.4rem 0.6rem; border: 1px solid #E5E5E5; border-radius: 6px;
  background: #fff; font-size: 0.8rem; cursor: pointer;
}
.pm-order-prints button:hover { background: #f5f5f5; }
.pm-logs { display: flex; flex-direction: column; gap: 0.4rem; }
.pm-log { display: flex; gap: 1rem; align-items: center; padding: 0.5rem 0.75rem; background: #f9f9f9; border-radius: 6px; font-size: 0.85rem; }
.pm-log-type { font-weight: 600; min-width: 100px; }
.pm-log-order { font-weight: 600; }
.pm-log-status { flex: 1; }
.pm-log-time { color: #999; font-size: 0.75rem; }
</style>
