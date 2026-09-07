<script setup lang="ts">
// ============================================================================
// PrintableReceipt — fiscal receipt rendered for thermal printer output.
// Supports 80mm (customer receipt) and 58mm (kitchen/drink tickets).
// All fiscal data comes from businessInfo settings; order data from the order.
// ============================================================================

import type { Order } from '~/utils/types.ts'

const props = withDefaults(
  defineProps<{
    order: Order
    businessInfo: {
      name: string
      companyName: string
      address: string
      phone: string
      ico: string
      dic: string
      vatRegistered: boolean
      footerNote: string
      exchangeRate: number
    }
    /** 'receipt' (80mm customer) | 'kitchen' | 'drinks' (58mm tickets) */
    type?: 'receipt' | 'kitchen' | 'drinks'
    /** Show EUR alongside CZK (dual-currency) */
    showEur?: boolean
  }>(),
  { type: 'receipt', showEur: true },
)

const isReceipt = computed(() => props.type === 'receipt')
const widthClass = computed(() => (isReceipt.value ? 'receipt-80' : 'receipt-58'))

// --- formatting ------------------------------------------------------------

function fmtCzk(amount: number): string {
  return `${amount.toLocaleString('cs-CZ')} Kč`
}

function fmtEur(czk: number): string {
  const rate = props.businessInfo.exchangeRate || 24.2
  return `€${(czk / rate).toFixed(2)}`
}

function fmtAmount(czk: number): string {
  const czkStr = fmtCzk(czk)
  if (!props.showEur || !isReceipt.value) return czkStr
  return `${czkStr} / ${fmtEur(czk)}`
}

function fmtDate(ts: number): string {
  return new Date(ts).toLocaleString('cs-CZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function shortId(id: string): string {
  return id.slice(0, 8).toUpperCase()
}

// --- derived order info ----------------------------------------------------

const orderLabel = computed(() => {
  if (props.order.dailyNumber) return `#${props.order.dailyNumber}`
  return shortId(props.order.id)
})

const channelLabel = computed(() => {
  const map: Record<string, string> = {
    qr: 'QR Order',
    preorder: 'Pre-Order',
    walkin: 'Walk-In',
  }
  return map[props.order.channel] ?? props.order.channel
})

const paymentLabel = computed(() => {
  const payments = props.order.payments ?? []
  if (payments.length === 0) return 'Unpaid'
  const methods = payments.map(p => {
    const map: Record<string, string> = {
      cash: 'Hotovost',
      stripe: 'Karta',
      qerko: 'Qerko',
    }
    return map[p.tender] ?? p.tender
  })
  return [...new Set(methods)].join(', ')
})

const deptLines = computed(() => {
  if (props.type === 'kitchen') return props.order.lines.filter(l => l.department === 'kitchen' || l.department === 'both')
  if (props.type === 'drinks') return props.order.lines.filter(l => l.department === 'drinks' || l.department === 'both')
  return props.order.lines
})
</script>

<template>
  <div class="printable-receipt" :class="widthClass">
    <!-- ===== BUSINESS HEADER ===== -->
    <header class="receipt-header">
      <div class="biz-name">{{ businessInfo.companyName || businessInfo.name }}</div>
      <div class="biz-address">{{ businessInfo.address }}</div>
      <div v-if="businessInfo.phone" class="biz-phone">{{ businessInfo.phone }}</div>
      <div class="biz-fiscal">
        <span v-if="businessInfo.ico">IČO: {{ businessInfo.ico }}</span>
        <span v-if="businessInfo.dic"> · DIČ: {{ businessInfo.dic }}</span>
      </div>
      <div v-if="!businessInfo.vatRegistered" class="biz-vat-status">
        Neplátce DPH
      </div>
    </header>

    <div class="divider" />

    <!-- ===== ORDER META ===== -->
    <div class="receipt-meta">
      <div class="meta-row">
        <span class="meta-label">Order</span>
        <span class="meta-value">{{ orderLabel }}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">Date</span>
        <span class="meta-value">{{ fmtDate(order.createdAt) }}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">Type</span>
        <span class="meta-value">{{ channelLabel }}</span>
      </div>
      <div v-if="order.customerName" class="meta-row">
        <span class="meta-label">Customer</span>
        <span class="meta-value">{{ order.customerName }}</span>
      </div>
      <div v-if="type === 'receipt' && paymentLabel" class="meta-row">
        <span class="meta-label">Payment</span>
        <span class="meta-value">{{ paymentLabel }}</span>
      </div>
    </div>

    <div class="divider" />

    <!-- ===== ITEM LINES ===== -->
    <div class="receipt-lines">
      <div class="lines-header">
        <span class="col-qty">Qty</span>
        <span class="col-name">Item</span>
        <span class="col-price">Price</span>
      </div>
      <div
        v-for="line in deptLines"
        :key="line.id"
        class="line-row"
      >
        <span class="col-qty">{{ line.quantity }}×</span>
        <span class="col-name">
          {{ line.name }}
          <template v-if="line.options?.length">
            <br>
            <span class="line-options">
              {{ line.options.map(o => `${o.groupKey}: ${o.value}`).join(', ') }}
            </span>
          </template>
          <template v-if="line.note">
            <br>
            <span class="line-note">{{ line.note }}</span>
          </template>
        </span>
        <span class="col-price">{{ fmtAmount(line.unitPrice * line.quantity) }}</span>
      </div>
    </div>

    <div class="divider" />

    <!-- ===== TOTALS (receipt only) ===== -->
    <div v-if="type === 'receipt'" class="receipt-totals">
      <div class="total-row">
        <span>Subtotal</span>
        <span>{{ fmtAmount(order.subtotal) }}</span>
      </div>
      <div class="total-row">
        <span>Tax (15%)</span>
        <span>{{ fmtAmount(order.tax) }}</span>
      </div>
      <div class="total-row total-grand">
        <span>TOTAL</span>
        <span>{{ fmtAmount(order.total) }}</span>
      </div>
    </div>

    <!-- ===== FOOTER ===== -->
    <footer class="receipt-footer">
      <div v-if="businessInfo.footerNote" class="footer-note">
        {{ businessInfo.footerNote }}
      </div>
      <div class="footer-id">
        {{ shortId(order.id) }} · {{ type.toUpperCase() }}
      </div>
    </footer>
  </div>
</template>

<style scoped>
/* ============================================================================
   Thermal-receipt styling. Monospace, sharp edges, no rounded corners.
   80mm ≈ 32 char wide, 58mm ≈ 24 char wide at monospace 10pt.
   ============================================================================ */
.printable-receipt {
  font-family: 'Courier New', 'DejaVu Sans Mono', monospace;
  background: #fff;
  color: #000;
  padding: 0.5rem;
  line-height: 1.3;
  text-align: center;
}

.receipt-80 {
  width: 80mm;
  max-width: 80mm;
  font-size: 11px;
}

.receipt-58 {
  width: 58mm;
  max-width: 58mm;
  font-size: 9px;
}

/* --- header --- */
.receipt-header { padding: 0.3rem 0; }
.biz-name { font-weight: 700; font-size: 1.2em; text-transform: uppercase; letter-spacing: 1px; }
.biz-address { font-size: 0.85em; }
.biz-phone { font-size: 0.85em; }
.biz-fiscal { font-size: 0.8em; margin-top: 0.2rem; }
.biz-vat-status { font-size: 0.8em; font-style: italic; }

/* --- divider --- */
.divider {
  border-top: 1px dashed #000;
  margin: 0.4rem 0;
}

/* --- meta --- */
.receipt-meta { text-align: left; }
.meta-row {
  display: flex;
  justify-content: space-between;
  font-size: 0.85em;
}
.meta-label { color: #555; }
.meta-value { font-weight: 600; }

/* --- lines --- */
.receipt-lines { text-align: left; }
.lines-header {
  display: flex;
  font-weight: 700;
  font-size: 0.8em;
  border-bottom: 1px solid #000;
  padding-bottom: 0.15rem;
  margin-bottom: 0.2rem;
}
.col-qty { width: 2rem; flex-shrink: 0; }
.col-name { flex: 1; }
.col-price { text-align: right; white-space: nowrap; }

.line-row {
  display: flex;
  align-items: flex-start;
  padding: 0.15rem 0;
  font-size: 0.9em;
}
.line-row .col-name { padding-left: 0.3rem; }
.line-options { font-size: 0.8em; color: #555; font-style: italic; }
.line-note { font-size: 0.8em; color: #333; }

/* --- totals --- */
.receipt-totals { text-align: left; }
.total-row {
  display: flex;
  justify-content: space-between;
  font-size: 0.9em;
  padding: 0.1rem 0;
}
.total-grand {
  font-weight: 700;
  font-size: 1.1em;
  border-top: 1px solid #000;
  border-bottom: 1px solid #000;
  padding: 0.25rem 0;
  margin-top: 0.15rem;
}

/* --- footer --- */
.receipt-footer { padding: 0.4rem 0 0.2rem; }
.footer-note { font-size: 0.85em; font-style: italic; margin-bottom: 0.3rem; }
.footer-id { font-size: 0.7em; color: #777; }

/* ===== PRINT RULES ===== */
@media print {
  @page {
    margin: 0;
    size: auto;
  }
  body { margin: 0; padding: 0; }
  .printable-receipt {
    width: 80mm;
    max-width: 80mm;
    padding: 0;
  }
  .receipt-58 {
    width: 58mm;
    max-width: 58mm;
  }
}
</style>
