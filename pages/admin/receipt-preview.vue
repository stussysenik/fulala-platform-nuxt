<script setup lang="ts">
// ============================================================================
// Receipt Preview — fiscal receipt testing surface.
// Enter an order ID (or create a test order) → see the receipt → print it.
// Supports 80mm customer receipt + 58mm kitchen/drink tickets.
// ============================================================================
import { usePrinter } from '~/composables/usePrinter.ts'
import { useBusinessInfo } from '~/composables/useBusinessInfo.ts'
import type { Order } from '~/utils/types.ts'

definePageMeta({ layout: 'admin' })

const printer = usePrinter()
const businessInfo = useBusinessInfo()

const orderId = ref('')
const order = ref<Order | null>(null)
const loading = ref(false)
const error = ref('')
const receiptType = ref<'receipt' | 'kitchen' | 'drinks'>('receipt')
const showEur = ref(true)

const autoPrint = ref(false)
const route = useRoute()

onMounted(() => {
  businessInfo.fetchSettings()
  // Auto-print mode: create a test order and print immediately
  if (route.query.auto === '1') {
    createTestOrder().then(() => {
      setTimeout(() => printReceipt(), 500)
    })
  }
})

async function loadOrder() {
  if (!orderId.value.trim()) return
  loading.value = true
  error.value = ''
  try {
    order.value = await $fetch<Order>(`/api/orders/${orderId.value.trim()}`)
  } catch (e) {
    error.value = 'Order not found'
    order.value = null
  } finally {
    loading.value = false
  }
}

async function createTestOrder() {
  loading.value = true
  error.value = ''
  try {
    const res = await $fetch<{ orderId: string }>('/api/dev/test-order', { method: 'POST' })
    orderId.value = res.orderId
    await loadOrder()
  } catch (e) {
    error.value = 'Failed to create test order'
  } finally {
    loading.value = false
  }
}

async function printReceipt() {
  if (!order.value) return
  // Android bridge path — silent thermal print (Swan2)
  if (printer.isAndroidBridge.value) {
    await printer.printTicketByType(order.value, receiptType.value)
    return
  }
  // Browser path — open a print-only popup (no layout chrome)
  const params = new URLSearchParams({
    id: order.value.id,
    type: receiptType.value,
    eur: showEur.value ? '1' : '0',
  })
  window.open(`/print/receipt?${params}`, '_blank', 'width=420,height=700')
}

const printerStatus = computed(() => {
  if (printer.isPrinterReady.value) return '🖨️ Thermal ready'
  if (printer.isAndroidBridge.value) return '🖨️ Bridge (no printer)'
  return '🖨️ Browser print'
})
</script>

<template>
  <div class="receipt-preview-page">
    <!-- Toolbar -->
    <header class="rp-toolbar">
      <h1 class="rp-title">Receipt Preview</h1>
      <div class="rp-printer-status" :title="printerStatus">{{ printerStatus }}</div>
    </header>

    <!-- Controls -->
    <div class="rp-controls">
      <div class="rp-input-row">
        <input
          v-model="orderId"
          type="text"
          placeholder="Paste order ID…"
          class="rp-input"
          @keyup.enter="loadOrder"
        />
        <button class="rp-btn rp-btn-secondary" :disabled="loading" @click="loadOrder">
          Load
        </button>
        <button class="rp-btn rp-btn-primary" :disabled="loading" @click="createTestOrder">
          + Test Order
        </button>
      </div>

      <div class="rp-options">
        <label class="rp-option">
          <span>Type:</span>
          <select v-model="receiptType">
            <option value="receipt">Customer Receipt (80mm)</option>
            <option value="kitchen">Kitchen Ticket (58mm)</option>
            <option value="drinks">Drinks Ticket (58mm)</option>
          </select>
        </label>
        <label class="rp-option">
          <input v-model="showEur" type="checkbox">
          <span>Show EUR</span>
        </label>
      </div>
    </div>

    <!-- Error -->
    <p v-if="error" class="rp-error">{{ error }}</p>

    <!-- Loading -->
    <div v-if="loading" class="rp-loading">Loading…</div>

    <!-- Receipt -->
    <div v-if="order && businessInfo.settings.value" class="rp-receipt-area">
      <PrintableReceipt
        :order="order"
        :business-info="businessInfo.settings.value"
        :type="receiptType"
        :show-eur="showEur"
      />

      <div class="rp-print-bar">
        <button class="rp-btn rp-btn-print" @click="printReceipt">
          🖨️ Print {{ receiptType === 'receipt' ? 'Receipt' : 'Ticket' }}
        </button>
      </div>
    </div>

    <!-- Empty state -->
    <div v-else-if="!loading && !error" class="rp-empty">
      <p>Enter an order ID and click <strong>Load</strong>, or click <strong>+ Test Order</strong> to create a sample.</p>
    </div>
  </div>
</template>

<style scoped>
.receipt-preview-page {
  max-width: 900px;
  margin: 0 auto;
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.rp-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.rp-title { font-size: 1.25rem; font-weight: 700; margin: 0; }
.rp-printer-status { font-size: 0.8rem; color: #6B6B6B; }

.rp-controls {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem;
  background: #f9f9f9;
  border-radius: 8px;
  border: 1px solid #E8E8E4;
}

.rp-input-row { display: flex; gap: 0.5rem; }
.rp-input {
  flex: 1;
  padding: 0.5rem 0.75rem;
  border: 1px solid #E8E8E4;
  border-radius: 6px;
  font-size: 0.9rem;
  font-family: ui-monospace, monospace;
}

.rp-options { display: flex; gap: 1.5rem; align-items: center; }
.rp-option { display: flex; gap: 0.4rem; align-items: center; font-size: 0.85rem; }
.rp-option select { padding: 0.3rem 0.5rem; border: 1px solid #E8E8E4; border-radius: 4px; }

.rp-btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 6px;
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
  white-space: nowrap;
}
.rp-btn-primary { background: var(--color-fulala-red, #e83636); color: #fff; }
.rp-btn-secondary { background: #2C2C2C; color: #fff; }
.rp-btn-print { background: #16a34a; color: #fff; font-size: 1rem; padding: 0.75rem 1.5rem; }
.rp-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.rp-error { color: #dc2626; font-weight: 600; }
.rp-loading { color: #6B6B6B; }

.rp-receipt-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.rp-print-bar { margin-top: 0.5rem; }

.rp-empty {
  text-align: center;
  color: #6B6B6B;
  padding: 2rem;
}
</style>
