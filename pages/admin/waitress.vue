<script setup lang="ts">
// Waitress view — see all active tables/orders, mark items as served,
// print any ticket type, track what's been given out.
import { useLocale } from '~/composables/useLocale.ts'
import { usePrinter } from '~/composables/usePrinter.ts'
import { useAuth } from '~/composables/useAuth.ts'
import type { Order } from '~/utils/types.ts'

definePageMeta({ layout: 'admin' })
const locale = useLocale()
const auth = useAuth()
const printer = usePrinter()
const router = useRouter()

onMounted(async () => {
  await auth.fetchMe()
  if (!auth.isAuthenticated.value) router.push('/admin/login')
})

interface TableGroup {
  tableLabel: string
  tableToken: string | null
  orders: Order[]
}

const orders = ref<Order[]>([])
const loading = ref(true)
const servedItems = ref<Set<string>>(new Set()) // track which line items have been served

let timer: ReturnType<typeof setInterval> | null = null

async function load() {
  try {
    const res = await $fetch<{ orders: Order[] }>('/api/board')
    orders.value = res.orders.filter(o => o.status !== 'served' && o.status !== 'collected' && o.status !== 'cancelled')
  } catch (e) {
    console.error('[waitress] load failed', e)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  load()
  timer = setInterval(load, 5000)
})
onUnmounted(() => { if (timer) clearInterval(timer) })

// Group orders by table
const tableGroups = computed<TableGroup[]>(() => {
  const map = new Map<string, TableGroup>()
  for (const o of orders.value) {
    const key = o.tableToken ?? o.id
    const label = o.customerName || o.tableToken || o.id.slice(0, 8)
    if (!map.has(key)) {
      map.set(key, { tableLabel: label, tableToken: o.tableToken, orders: [] })
    }
    map.get(key)!.orders.push(o)
  }
  return [...map.values()].sort((a, b) => a.tableLabel.localeCompare(b.tableLabel))
})

const totalActiveOrders = computed(() => orders.value.length)
const totalItemsPending = computed(() =>
  orders.value.reduce((sum, o) => sum + o.lines.filter(l => !servedItems.value.has(l.id)).length, 0),
)

function markServed(lineId: string) {
  const next = new Set(servedItems.value)
  if (next.has(lineId)) next.delete(lineId)
  else next.add(lineId)
  servedItems.value = next
}

async function printTicket(orderId: string, type: 'kitchen' | 'drinks' | 'receipt') {
  const fullOrder = await $fetch<Order>(`/api/orders/${orderId}`).catch(() => null)
  if (fullOrder) await printer.printTicketByType(fullOrder, type)
}

async function advance(orderId: string, to: string) {
  await $fetch(`/api/order/${orderId}`, { method: 'PATCH', body: { status: to } })
  await load()
}

const statusLabel = (status: string) => {
  const labels: Record<string, string> = {
    pending: 'Pending', confirmed: 'Confirmed', preparing: 'Preparing', ready: 'Ready',
  }
  return labels[status] ?? status
}
</script>

<template>
  <main class="waitress-page">
    <header class="wh-header">
      <h1>Waitress</h1>
      <div class="wh-stats">
        <span class="stat">{{ totalActiveOrders }} active</span>
        <span class="stat">{{ totalItemsPending }} pending</span>
      </div>
    </header>

    <div v-if="loading" class="wh-loading">Loading…</div>

    <div v-else-if="tableGroups.length === 0" class="wh-empty">
      No active orders
    </div>

    <div v-else class="wh-tables">
      <div v-for="group in tableGroups" :key="group.tableLabel" class="wh-table-card">
        <div class="wh-table-head">
          <span class="wh-table-label">{{ group.tableLabel }}</span>
          <div class="wh-table-actions">
            <button title="Print kitchen ticket" @click="printTicket(group.orders[0].id, 'kitchen')">🍳</button>
            <button title="Print drinks ticket" @click="printTicket(group.orders[0].id, 'drinks')">🥤</button>
            <button title="Print receipt" @click="printTicket(group.orders[0].id, 'receipt')">🧾</button>
          </div>
        </div>

        <div v-for="order in group.orders" :key="order.id" class="wh-order">
          <div class="wh-order-head">
            <span class="wh-order-id">#{{ order.id.slice(0, 6) }}</span>
            <span class="wh-order-status">{{ statusLabel(order.status) }}</span>
          </div>

          <ul class="wh-items">
            <li
              v-for="line in order.lines"
              :key="line.id"
              class="wh-item"
              :class="{ served: servedItems.has(line.id) }"
              @click="markServed(line.id)"
            >
              <span class="wh-item-qty">{{ line.quantity }}×</span>
              <span class="wh-item-name">{{ line.name }}</span>
              <span class="wh-item-dept">{{ line.department === 'drinks' ? '🥤' : '🍳' }}</span>
              <span class="wh-item-check">{{ servedItems.has(line.id) ? '✓' : '' }}</span>
            </li>
          </ul>

          <div v-if="order.note" class="wh-note">📝 {{ order.note }}</div>

          <div class="wh-actions">
            <button
              v-if="order.status === 'ready'"
              class="btn-serve"
              @click="advance(order.id, 'served')"
            >Mark Served</button>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.waitress-page { padding: 1.5rem; max-width: 800px; margin: 0 auto; }
.wh-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; }
.wh-header h1 { font-size: 1.5rem; font-weight: 800; margin: 0; }
.wh-stats { display: flex; gap: 0.5rem; }
.stat { background: #f5f5f5; padding: 0.4rem 0.8rem; border-radius: 999px; font-size: 0.8rem; font-weight: 600; }
.wh-loading, .wh-empty { text-align: center; padding: 3rem; color: #6B6B6B; }
.wh-tables { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1rem; }
.wh-table-card { background: #fff; border: 1px solid #E5E5E5; border-radius: 12px; padding: 1rem; }
.wh-table-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; padding-bottom: 0.75rem; border-bottom: 1px solid #E5E5E5; }
.wh-table-label { font-weight: 700; font-size: 1.1rem; }
.wh-table-actions { display: flex; gap: 0.25rem; }
.wh-table-actions button {
  width: 2.5rem; height: 2.5rem; border: 1px solid #E5E5E5; border-radius: 8px;
  background: #fff; cursor: pointer; font-size: 1.1rem;
}
.wh-table-actions button:hover { background: #f5f5f5; }
.wh-order { margin-bottom: 0.75rem; }
.wh-order:last-child { margin-bottom: 0; }
.wh-order-head { display: flex; justify-content: space-between; margin-bottom: 0.4rem; }
.wh-order-id { font-size: 0.75rem; font-weight: 600; color: #6B6B6B; }
.wh-order-status { font-size: 0.7rem; font-weight: 600; text-transform: uppercase; color: #2563eb; }
.wh-items { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.3rem; }
.wh-item {
  display: flex; align-items: center; gap: 0.5rem; padding: 0.4rem 0.5rem;
  border-radius: 6px; cursor: pointer; border: 1px solid transparent;
}
.wh-item:hover { background: #f9f9f9; }
.wh-item.served { background: #f0fdf4; border-color: #bbf7d0; }
.wh-item.served .wh-item-name { text-decoration: line-through; color: #888; }
.wh-item-qty { font-weight: 700; min-width: 2rem; }
.wh-item-name { flex: 1; font-size: 0.85rem; }
.wh-item-dept { font-size: 0.8rem; }
.wh-item-check { width: 1.5rem; text-align: center; color: #16a34a; font-weight: 700; }
.wh-note { font-size: 0.75rem; color: #d97706; background: #fffbeb; padding: 0.25rem 0.5rem; border-radius: 4px; margin-top: 0.5rem; }
.wh-actions { margin-top: 0.5rem; }
.btn-serve {
  width: 100%; padding: 0.6rem; border: none; border-radius: 8px;
  background: #16a34a; color: #fff; font-weight: 600; cursor: pointer;
}
</style>
