<script setup lang="ts">
// ============================================================================
// Print-only receipt page — no layout, no chrome. Opens in a popup window
// from the receipt preview page, auto-prints, then closes.
// Query: ?id=<orderId>&type=receipt|kitchen|drinks&eur=1
// ============================================================================
import { usePrinter } from '~/composables/usePrinter.ts'
import { useBusinessInfo } from '~/composables/useBusinessInfo.ts'
import type { Order } from '~/utils/types.ts'

definePageMeta({ layout: false })

const route = useRoute()
const printer = usePrinter()
const businessInfo = useBusinessInfo()

const order = ref<Order | null>(null)
const loading = ref(true)
const error = ref('')

const orderId = route.query.id as string
const receiptType = (route.query.type as string || 'receipt') as 'receipt' | 'kitchen' | 'drinks'
const showEur = route.query.eur !== '0'

onMounted(async () => {
  await businessInfo.fetchSettings()
  if (!orderId) {
    error.value = 'No order ID'
    loading.value = false
    return
  }
  try {
    order.value = await $fetch<Order>(`/api/orders/${orderId}`)
  } catch {
    error.value = 'Order not found'
  } finally {
    loading.value = false
    if (order.value && !error.value) {
      await nextTick()
      // printTicketByType handles both paths:
      // - Android: silent bridge print (no dialog)
      // - Browser: calls window.print() internally
      await printer.printTicketByType(order.value, receiptType)
    }
  }
})
</script>

<template>
  <div class="print-page" :class="receiptType === 'receipt' ? 'width-80' : 'width-58'">
    <p v-if="loading" class="print-loading">Loading receipt…</p>
    <p v-else-if="error" class="print-error">{{ error }}</p>
    <PrintableReceipt
      v-else-if="order && businessInfo.settings.value"
      :order="order"
      :business-info="businessInfo.settings.value"
      :type="receiptType"
      :show-eur="showEur"
    />
  </div>
</template>

<style>
/* Global print-page styles (not scoped — this page has no layout) */
* { margin: 0; padding: 0; box-sizing: border-box; }
body { background: #fff; }

.print-page {
  background: #fff;
  padding: 0.5rem;
}

.width-80 { width: 80mm; }
.width-58 { width: 58mm; }

.print-loading, .print-error {
  font-family: sans-serif;
  padding: 2rem;
  color: #6B6B6B;
}
.print-error { color: #dc2626; }

/* ===== PRINT: exact thermal paper size, no browser scaling ===== */
@media print {
  @page {
    margin: 0;
    size: 80mm 297mm; /* width × tall roll; height truncated to content */
  }

  .width-80 ~ * .printable-receipt,
  .width-80 .printable-receipt {
    width: 80mm !important;
    max-width: 80mm !important;
  }

  .width-58 .printable-receipt {
    width: 58mm !important;
    max-width: 58mm !important;
  }

  /* Override the receipt component's own print width */
  .printable-receipt {
    border: none !important;
    box-shadow: none !important;
    padding: 0 !important;
    margin: 0 auto !important;
  }

  body { margin: 0; padding: 0; }
}

/* 58mm page size variant */
@media print and (max-width: 60mm) {
  @page { size: 58mm 297mm; }
}
</style>
