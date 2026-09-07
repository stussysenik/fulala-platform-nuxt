<script setup lang="ts">
// Customer bill view — after placing an order, the customer lands here.
// Shows live order status (polling), items, total, and pay button.
// Also supports split bill (pay for specific items or percentage).
import { useLocale } from '~/composables/useLocale.ts'
import { usePrinter } from '~/composables/usePrinter.ts'
import { useTableSession } from '~/composables/useTableSession.ts'
import type { Order } from '~/utils/types.ts'

definePageMeta({ layout: 'ordering' })
const locale = useLocale()
const printer = usePrinter()
const tableSession = useTableSession()
const route = useRoute()

const token = route.query.token as string || tableSession.token.value
const orders = ref<Order[]>([])
const loading = ref(true)
const error = ref('')
const paying = ref(false)
const paid = ref(false)
const selectedItems = ref<Set<string>>(new Set())
const splitMode = ref<'full' | 'split'>('full')

// Polling interval
let timer: ReturnType<typeof setInterval> | null = null

async function loadOrders() {
  if (!token) { loading.value = false; return }
  try {
    const res = await $fetch<{ orders: Order[] }>(`/api/orders/table/${token}`)
    orders.value = res.orders
    // Auto-select all items in split mode
    if (splitMode.value === 'split' && selectedItems.value.size === 0) {
      const all = res.orders.flatMap(o => o.lines.map(l => l.id))
      selectedItems.value = new Set(all)
    }
    error.value = ''
  } catch (e) {
    error.value = 'Failed to load orders'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadOrders()
  timer = setInterval(loadOrders, 3000) // poll every 3s for live status
})
onUnmounted(() => { if (timer) clearInterval(timer) })

// --- computed --------------------------------------------------------------

const totalAmount = computed(() =>
  orders.value.reduce((sum, o) => sum + o.total, 0),
)

const selectedAmount = computed(() => {
  if (splitMode.value === 'full') return totalAmount.value
  let amount = 0
  for (const o of orders.value) {
    for (const l of o.lines) {
      if (selectedItems.value.has(l.id)) {
        amount += l.unitPrice * l.quantity
      }
    }
  }
  return amount
})

const allServed = computed(() =>
  orders.value.length > 0 && orders.value.every(o => o.status === 'served' || o.status === 'ready'),
)

const statusLabel = (status: string) => {
  const labels: Record<string, string> = {
    pending: 'Pending',
    confirmed: 'Confirmed',
    preparing: 'Preparing',
    ready: 'Ready',
    served: 'Served',
  }
  return labels[status] ?? status
}

const statusColor = (status: string) => {
  const colors: Record<string, string> = {
    pending: '#9ca3af',
    confirmed: '#2563eb',
    preparing: '#d97706',
    ready: '#16a34a',
    served: '#6B6B6B',
  }
  return colors[status] ?? '#9ca3af'
}

function toggleItem(lineId: string) {
  const next = new Set(selectedItems.value)
  if (next.has(lineId)) next.delete(lineId)
  else next.add(lineId)
  selectedItems.value = next
}

function selectAll() {
  const all = orders.value.flatMap(o => o.lines.map(l => l.id))
  selectedItems.value = new Set(all)
}

function selectNone() {
  selectedItems.value = new Set()
}

// --- payment ---------------------------------------------------------------

async function pay() {
  if (selectedAmount.value <= 0) return
  paying.value = true
  try {
    // Create payment intent for the selected amount
    const res = await $fetch<{ ok: boolean }>('/api/payments/comgate/create', {
      method: 'POST',
      body: {
        amount: selectedAmount.value,
        currency: 'CZK',
        orderIds: orders.value.map(o => o.id),
        lineIds: splitMode.value === 'split' ? [...selectedItems.value] : undefined,
      },
    })
    if (res.ok) {
      paid.value = true
    }
  } catch (e) {
    error.value = 'Payment failed'
  } finally {
    paying.value = false
  }
}
</script>

<template>
  <main class="bill-page">
    <!-- Header -->
    <header class="bill-header">
      <h1>Your Bill</h1>
      <p v-if="tableSession.label.value" class="table-label">
        Table {{ tableSession.label.value }}
      </p>
    </header>

    <!-- Loading -->
    <div v-if="loading" class="bill-loading">
      <div class="spinner" />
      <p>Loading your order…</p>
    </div>

    <!-- Error -->
    <div v-else-if="error" class="bill-error">
      <p>{{ error }}</p>
      <button @click="loadOrders">Retry</button>
    </div>

    <!-- Empty -->
    <div v-else-if="orders.length === 0" class="bill-empty">
      <p>No active orders</p>
      <NuxtLink to="/order" class="btn-order">Order now</NuxtLink>
    </div>

    <!-- Orders -->
    <div v-else class="bill-content">
      <!-- Order status -->
      <div v-for="order in orders" :key="order.id" class="order-card">
        <div class="order-head">
          <span class="order-num">{{ order.id.slice(0, 8) }}</span>
          <span class="order-status" :style="{ color: statusColor(order.status) }">
            {{ statusLabel(order.status) }}
          </span>
        </div>

        <!-- Items -->
        <ul class="item-list">
          <li
            v-for="line in order.lines"
            :key="line.id"
            class="item"
            :class="{ selected: selectedItems.has(line.id), dimmed: splitMode === 'split' && !selectedItems.has(line.id) }"
            @click="splitMode === 'split' ? toggleItem(line.id) : null"
          >
            <span class="item-qty">{{ line.quantity }}×</span>
            <span class="item-name">{{ line.name }}</span>
            <span class="item-price">{{ locale.money(line.unitPrice * line.quantity) }}</span>
            <span v-if="splitMode === 'split'" class="item-check">
              {{ selectedItems.has(line.id) ? '✓' : '' }}
            </span>
          </li>
        </ul>

        <div class="order-subtotal">
          <span>Subtotal</span>
          <span>{{ locale.money(order.total) }}</span>
        </div>
      </div>

      <!-- Split mode toggle -->
      <div class="split-controls">
        <button
          class="split-btn"
          :class="{ active: splitMode === 'full' }"
          @click="splitMode = 'full'"
        >
          Pay full bill
        </button>
        <button
          class="split-btn"
          :class="{ active: splitMode === 'split' }"
          @click="splitMode = 'split'; selectAll()"
        >
          Split bill
        </button>
      </div>

      <!-- Split actions -->
      <div v-if="splitMode === 'split'" class="split-actions">
        <button @click="selectAll">Select all</button>
        <button @click="selectNone">Select none</button>
      </div>

      <!-- Total + Pay -->
      <div class="bill-total">
        <span>Total</span>
        <span class="total-amount">{{ locale.money(selectedAmount) }}</span>
      </div>

      <button
        class="pay-btn"
        :disabled="paying || selectedAmount <= 0 || paid"
        @click="pay"
      >
        <span v-if="paid">✓ Paid</span>
        <span v-else-if="paying">Processing…</span>
        <span v-else>Pay {{ locale.money(selectedAmount) }}</span>
      </button>

      <button
        v-if="orders.length"
        class="print-receipt-btn"
        @click="() => printer.printTicketByType(orders[0], 'receipt')"
      >
        🖨️ Print receipt
      </button>

      <p v-if="!allServed" class="hint">
        You can pay now or wait until food arrives
      </p>
    </div>
  </main>
</template>

<style scoped>
.bill-page {
  max-width: 480px;
  margin: 0 auto;
  padding: 1.5rem 1rem;
  min-height: 100dvh;
}
.bill-header { text-align: center; margin-bottom: 1.5rem; }
.bill-header h1 { font-size: 1.5rem; font-weight: 800; margin: 0; }
.table-label { color: #6B6B6B; font-size: 0.85rem; margin: 0.25rem 0 0; }
.bill-loading, .bill-error, .bill-empty {
  text-align: center; padding: 3rem 1rem; color: #6B6B6B;
}
.spinner {
  width: 2rem; height: 2rem; border: 3px solid #E5E5E5;
  border-top-color: var(--color-fulala-red, #e83636);
  border-radius: 50%; animation: spin 0.8s linear infinite;
  margin: 0 auto 1rem;
}
@keyframes spin { to { transform: rotate(360deg); } }
.btn-order {
  display: inline-block; margin-top: 1rem; padding: 0.75rem 1.5rem;
  background: #1a1a1a; color: #fff; border-radius: 8px;
  text-decoration: none; font-weight: 600;
}
.order-card {
  background: #fff; border: 1px solid #E5E5E5; border-radius: 12px;
  padding: 1rem; margin-bottom: 1rem;
}
.order-head {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 0.75rem;
}
.order-num { font-weight: 700; font-size: 0.85rem; color: #1a1a1a; }
.order-status { font-size: 0.75rem; font-weight: 600; text-transform: uppercase; }
.item-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.5rem; }
.item {
  display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem;
  border-radius: 8px; cursor: default;
}
.item.selected { background: #f0fdf4; }
.item.dimmed { opacity: 0.4; }
.item[data-split="true"], .item { cursor: pointer; }
.item-qty { font-weight: 700; min-width: 2rem; }
.item-name { flex: 1; font-size: 0.9rem; }
.item-price { font-weight: 600; font-size: 0.85rem; }
.item-check { width: 1.5rem; text-align: center; color: #16a34a; font-weight: 700; }
.order-subtotal {
  display: flex; justify-content: space-between; margin-top: 0.75rem;
  padding-top: 0.75rem; border-top: 1px solid #E5E5E5;
  font-size: 0.85rem; color: #6B6B6B;
}
.split-controls {
  display: flex; gap: 0.5rem; margin-bottom: 0.75rem;
}
.split-btn {
  flex: 1; padding: 0.6rem; border: 1px solid #E5E5E5; border-radius: 8px;
  background: #fff; font-weight: 600; font-size: 0.85rem; cursor: pointer;
}
.split-btn.active { background: #1a1a1a; color: #fff; border-color: #1a1a1a; }
.split-actions { display: flex; gap: 0.5rem; margin-bottom: 1rem; }
.split-actions button {
  padding: 0.4rem 0.8rem; border: 1px solid #E5E5E5; border-radius: 6px;
  background: #fff; font-size: 0.8rem; cursor: pointer;
}
.bill-total {
  display: flex; justify-content: space-between; align-items: center;
  padding: 1rem 0; border-top: 2px solid #1a1a1a;
  font-weight: 700; font-size: 1.1rem;
}
.total-amount { font-size: 1.3rem; }
.pay-btn {
  width: 100%; padding: 1rem; border: none; border-radius: 12px;
  background: var(--color-fulala-red, #e83636); color: #fff;
  font-size: 1.1rem; font-weight: 700; cursor: pointer;
}
.pay-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.print-receipt-btn {
  width: 100%; padding: 0.75rem; margin-top: 0.75rem;
  border: 1px solid #E5E5E5; border-radius: 12px;
  background: #fff; color: #1a1a1a;
  font-size: 0.95rem; font-weight: 600; cursor: pointer;
}
.print-receipt-btn:hover { background: #f5f5f5; }
.hint { text-align: center; color: #6B6B6B; font-size: 0.8rem; margin-top: 0.75rem; }

@media print {
  .print-receipt-btn, .pay-btn { display: none !important; }
  .split-controls, .split-actions { display: none !important; }
}
</style>
