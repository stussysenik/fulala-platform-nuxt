<script setup lang="ts">
// Kitchen Display System (KDS) — shows food orders for the kitchen.
// Large touch targets, department-filtered (kitchen items only),
// simple workflow: New → Preparing → Done.
import { useLocale } from '~/composables/useLocale.ts'
import { usePrinter } from '~/composables/usePrinter.ts'
import type { Order } from '~/utils/types.ts'

definePageMeta({ layout: 'minimal' })
const locale = useLocale()
const printer = usePrinter()

interface KitchenOrder {
  id: string
  dailyNumber: number | null
  tableName: string
  status: string
  items: Array<{ id: string; name: string; qty: number; note?: string; department: string }>
  note: string
  createdAt: number
  urgency: 'normal' | 'warn' | 'late'
}

const orders = ref<KitchenOrder[]>([])
const loading = ref(true)
const filter = ref<'all' | 'kitchen' | 'drinks'>('kitchen')

let timer: ReturnType<typeof setInterval> | null = null

async function load() {
  try {
    const res = await $fetch<{ orders: any[] }>('/api/board')
    orders.value = res.orders
      .filter(o => o.status === 'confirmed' || o.status === 'preparing')
      .map(o => ({
        ...o,
        items: o.lines.filter((l: any) => {
          if (filter.value === 'kitchen') return l.department === 'kitchen'
          if (filter.value === 'drinks') return l.department === 'drinks'
          return true
        }),
      }))
      .filter(o => o.items.length > 0)
  } catch (e) {
    console.error('[kds] load failed', e)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  load()
  timer = setInterval(load, 3000)
})
onUnmounted(() => { if (timer) clearInterval(timer) })

async function advance(orderId: string, to: string) {
  await $fetch(`/api/order/${orderId}`, { method: 'PATCH', body: { status: to } })
  await load()
}

async function reprintKitchen(orderId: string) {
  const fullOrder = await $fetch<Order>(`/api/orders/${orderId}`).catch(() => null)
  if (fullOrder) await printer.printTicketByType(fullOrder, 'kitchen')
}

const newOrders = computed(() => orders.value.filter(o => o.status === 'confirmed'))
const preparingOrders = computed(() => orders.value.filter(o => o.status === 'preparing'))

function minsAgo(ts: number) {
  return Math.floor((Date.now() - ts) / 60000)
}
</script>

<template>
  <main class="kds-page">
    <header class="kds-header">
      <h1>Kitchen</h1>
      <div class="kds-filter">
        <button :class="{ active: filter === 'kitchen' }" @click="filter = 'kitchen'">Food</button>
        <button :class="{ active: filter === 'drinks' }" @click="filter = 'drinks'">Drinks</button>
        <button :class="{ active: filter === 'all' }" @click="filter = 'all'">All</button>
      </div>
    </header>

    <div v-if="loading" class="kds-loading">Loading…</div>

    <div v-else class="kds-columns">
      <!-- New orders -->
      <section class="kds-col">
        <h2>New <span class="count">{{ newOrders.length }}</span></h2>
        <div class="kds-tickets">
          <article
            v-for="o in newOrders"
            :key="o.id"
            class="kds-ticket"
            :class="{ warn: o.urgency === 'warn', late: o.urgency === 'late' }"
          >
            <div class="ticket-head">
              <span class="ticket-num">#{{ o.dailyNumber ?? '—' }}</span>
              <span class="ticket-table">{{ o.tableName }}</span>
              <span class="ticket-time">{{ minsAgo(o.createdAt) }}m</span>
            </div>
            <ul class="ticket-items">
              <li v-for="item in o.items" :key="item.id">
                <span class="qty">{{ item.qty }}×</span> {{ item.name }}
                <span v-if="item.note" class="item-note">· {{ item.note }}</span>
              </li>
            </ul>
            <div v-if="o.note" class="ticket-note">📝 {{ o.note }}</div>
            <div class="ticket-actions">
              <button class="btn-start" @click="advance(o.id, 'preparing')">Start</button>
              <button class="btn-print" @click="reprintKitchen(o.id)">🖨️</button>
            </div>
          </article>
          <p v-if="newOrders.length === 0" class="empty">No new orders</p>
        </div>
      </section>

      <!-- Preparing -->
      <section class="kds-col">
        <h2>Preparing <span class="count">{{ preparingOrders.length }}</span></h2>
        <div class="kds-tickets">
          <article
            v-for="o in preparingOrders"
            :key="o.id"
            class="kds-ticket"
          >
            <div class="ticket-head">
              <span class="ticket-num">#{{ o.dailyNumber ?? '—' }}</span>
              <span class="ticket-table">{{ o.tableName }}</span>
              <span class="ticket-time">{{ minsAgo(o.createdAt) }}m</span>
            </div>
            <ul class="ticket-items">
              <li v-for="item in o.items" :key="item.id">
                <span class="qty">{{ item.qty }}×</span> {{ item.name }}
              </li>
            </ul>
            <div class="ticket-actions">
              <button class="btn-done" @click="advance(o.id, 'ready')">Done</button>
              <button class="btn-print" @click="reprintKitchen(o.id)">🖨️</button>
            </div>
          </article>
          <p v-if="preparingOrders.length === 0" class="empty">Nothing cooking</p>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
.kds-page { height: 100dvh; display: flex; flex-direction: column; background: #1a1a1a; color: #fff; }
.kds-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 1rem 1.5rem; border-bottom: 1px solid #333;
}
.kds-header h1 { font-size: 1.5rem; font-weight: 800; margin: 0; }
.kds-filter { display: flex; gap: 0.5rem; }
.kds-filter button {
  padding: 0.5rem 1rem; border: 1px solid #444; border-radius: 8px;
  background: transparent; color: #aaa; font-weight: 600; cursor: pointer;
}
.kds-filter button.active { background: #fff; color: #1a1a1a; border-color: #fff; }
.kds-loading { padding: 2rem; text-align: center; color: #888; }
.kds-columns { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; padding: 1rem; min-height: 0; }
.kds-col { display: flex; flex-direction: column; min-height: 0; }
.kds-col h2 { font-size: 0.875rem; text-transform: uppercase; letter-spacing: 0.05em; color: #888; margin: 0 0 0.75rem; display: flex; justify-content: space-between; }
.count { background: #e83636; color: #fff; border-radius: 999px; padding: 0 0.5rem; font-size: 0.75rem; }
.kds-tickets { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 0.75rem; min-height: 0; }
.kds-ticket { background: #2a2a2a; border-radius: 12px; padding: 1rem; border-left: 4px solid #2563eb; }
.kds-ticket.warn { border-left-color: #d97706; }
.kds-ticket.late { border-left-color: #e83636; }
.ticket-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; }
.ticket-num { font-weight: 800; background: #fff; color: #1a1a1a; border-radius: 4px; padding: 0.1rem 0.4rem; font-size: 0.8rem; }
.ticket-table { font-weight: 700; margin-right: auto; margin-left: 0.5rem; font-size: 0.85rem; }
.ticket-time { font-size: 0.75rem; color: #888; }
.ticket-items { margin: 0 0 0.5rem; padding-left: 0; list-style: none; display: flex; flex-direction: column; gap: 0.2rem; font-size: 0.85rem; }
.qty { font-weight: 700; }
.item-note { color: #f59e0b; font-style: italic; font-size: 0.75rem; }
.ticket-note { font-size: 0.75rem; color: #f59e0b; background: rgba(245, 158, 11, 0.1); padding: 0.25rem 0.5rem; border-radius: 4px; margin-bottom: 0.5rem; }
.ticket-actions { display: flex; gap: 0.5rem; }
.btn-start, .btn-done {
  flex: 1; padding: 0.75rem; border: none; border-radius: 8px;
  font-weight: 700; font-size: 1rem; cursor: pointer;
}
.btn-start { background: #2563eb; color: #fff; }
.btn-done { background: #16a34a; color: #fff; }
.btn-print { padding: 0.75rem; border: 1px solid #444; border-radius: 8px; background: transparent; cursor: pointer; font-size: 1.2rem; }
.empty { text-align: center; color: #666; padding: 2rem 0; }
</style>
