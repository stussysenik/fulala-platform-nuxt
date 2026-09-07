/**
 * usePrinter — unified printing API for Swan2 thermal printer + browser fallback.
 *
 * In the Swan2 Android WebView, window.AndroidBridge is available and tickets
 * print silently on the USB thermal printer. In a regular browser (dev, admin
 * desktop), it falls back to window.print().
 *
 * Usage:
 *   const printer = usePrinter()
 *   await printer.printTicket(order)   // prints however is appropriate
 *   const ok = printer.isAvailable()   // true if thermal printer connected
 */

import type { Order } from '~/utils/types.ts'

/** Shape expected by the Android TicketRenderer (matches core/Model.kt). */
interface TicketOrder {
  orderId: string
  tableName: string
  items: Array<{
    name: string
    qty: number
    price: number
    department: string
    options: string[]
    note: string
  }>
  currency: string
  note: string
  time: string
  // --- fiscal / legal entity data ---
  companyName: string
  bizAddress: string
  bizPhone: string
  ico: string
  dic: string
  vatRegistered: boolean
  exchangeRate: number
  footerNote: string
  orderNumber: string
  channel: string
  customerName: string
  paymentMethod: string
  tax: number
  subtotal: number
}

export interface BusinessInfo {
  name: string
  companyName: string
  address: string
  phone: string
  ico: string
  dic: string
  vatRegistered: boolean
  exchangeRate: number
  footerNote: string
}

const EMPTY_BUSINESS: BusinessInfo = {
  name: 'FULALA',
  companyName: 'EURO-CONSUL, s.r.o.',
  address: 'Kostečná 121/3, Staré Město, Praha 1',
  phone: '',
  ico: '28167007',
  dic: '',
  vatRegistered: false,
  exchangeRate: 24.2,
  footerNote: 'Děkujeme za návštevu!',
}

export function usePrinter() {
  const businessInfo = ref<BusinessInfo>(EMPTY_BUSINESS)
  const businessLoaded = ref(false)

  /** Fetch fiscal/business info from settings (once). */
  async function loadBusinessInfo(): Promise<BusinessInfo> {
    if (businessLoaded.value) return businessInfo.value
    try {
      const data = await $fetch<any>('/api/settings/business-info')
      businessInfo.value = {
        name: data.name ?? EMPTY_BUSINESS.name,
        companyName: data.companyName ?? data.name ?? EMPTY_BUSINESS.companyName,
        address: data.address ?? EMPTY_BUSINESS.address,
        phone: data.phone ?? '',
        ico: data.ico ?? '',
        dic: data.dic ?? '',
        vatRegistered: data.vatRegistered ?? false,
        exchangeRate: data.exchangeRate ?? 24.2,
        footerNote: data.footerNote ?? '',
      }
    } catch {
      businessInfo.value = EMPTY_BUSINESS
    } finally {
      businessLoaded.value = true
    }
    return businessInfo.value
  }

  /** Whether we're running inside the Swan2 Android WebView with a printer bridge. */
  const isAndroidBridge = computed(() => {
    if (typeof window === 'undefined') return false
    return !!window.AndroidBridge
  })

  /** Whether the thermal printer is connected and ready (Android only). */
  const isPrinterReady = computed(() => {
    if (!isAndroidBridge.value) return false
    try {
      return window.AndroidBridge!.getStatus() === 'ready'
    } catch {
      return false
    }
  })

  /** Human-readable printer name or "browser". */
  const printerName = computed(() => {
    if (!isAndroidBridge.value) return 'browser'
    try {
      return window.AndroidBridge!.getPrinterName()
    } catch {
      return 'unknown'
    }
  })

  /**
   * Print an order ticket.
   * → Android WebView: sends to USB thermal printer (silent, no dialog).
   * → Browser: triggers the OS print dialog via window.print().
   * Returns true on success.
   */
  async function printTicket(order: Order): Promise<boolean> {
    const biz = businessLoaded.value ? businessInfo.value : await loadBusinessInfo()
    // --- Android thermal printer path ---
    if (isAndroidBridge.value) {
      const ticket = buildTicketJson(order, biz)
      const result = window.AndroidBridge!.printTicket(JSON.stringify(ticket))
      if (result === 'ok') {
        console.log('[printer] thermal print ok:', order.id)
        return true
      }
      console.warn('[printer] thermal print failed:', result)
      // Fall through to browser print on failure (graceful degradation)
    }

    // --- Browser fallback ---
    triggerBrowserPrint()
    return true
  }

  /**
   * Print a department-specific ticket.
   * type: "kitchen" | "drinks" | "receipt"
   */
  async function printTicketByType(order: Order, type: 'kitchen' | 'drinks' | 'receipt'): Promise<boolean> {
    // Ensure business info is loaded before sending to the bridge
    const biz = businessLoaded.value ? businessInfo.value : await loadBusinessInfo()
    if (isAndroidBridge.value) {
      const ticket = buildTicketJson(order, biz)
      const result = window.AndroidBridge!.printTicketByType(JSON.stringify(ticket), type)
      if (result === 'ok') {
        console.log(`[printer] ${type} ticket printed:`, order.id)
        return true
      }
      console.warn(`[printer] ${type} ticket failed:`, result)
    }
    triggerBrowserPrint()
    return true
  }

  /** Print a test page (Android only — no-op in browser). */
  async function printTestPage(): Promise<boolean> {
    if (!isAndroidBridge.value) {
      console.warn('[printer] test page only available on Swan2')
      return false
    }
    const result = window.AndroidBridge!.printRaw(
      btoa(String.fromCharCode(...testPageBytes)),
    )
    return result === 'ok'
  }

  return {
    isAndroidBridge,
    isPrinterReady,
    printerName,
    businessInfo,
    loadBusinessInfo,
    printTicket,
    printTicketByType,
    printTestPage,
  }
}

// --- internals ---------------------------------------------------------------

/** Convert a Nuxt Order into the JSON shape the Kotlin TicketRenderer expects. */
function buildTicketJson(order: Order, biz: BusinessInfo): TicketOrder {
  // Payment method label (localized)
  const paymentMethod = order.payments?.length
    ? [...new Set(order.payments.map(p => {
        const map: Record<string, string> = { cash: 'Hotovost', stripe: 'Karta', qerko: 'Qerko' }
        return map[p.tender] ?? p.tender
      }))].join(', ')
    : ''

  return {
    orderId: order.id,
    tableName: order.customerName ?? order.channel ?? '',
    items: order.lines.map(l => ({
      name: l.name,
      qty: l.quantity,
      price: l.unitPrice,
      department: l.department ?? 'kitchen',
      options: l.options?.map(o => o.value) ?? [],
      note: l.note ?? '',
    })),
    currency: 'Kč',
    note: order.note ?? '',
    time: new Date(order.createdAt).toLocaleString('cs-CZ', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }),
    // --- fiscal data ---
    companyName: biz.companyName,
    bizAddress: biz.address,
    bizPhone: biz.phone,
    ico: biz.ico,
    dic: biz.dic,
    vatRegistered: biz.vatRegistered,
    exchangeRate: biz.exchangeRate,
    footerNote: biz.footerNote,
    orderNumber: order.dailyNumber ? String(order.dailyNumber) : order.id.slice(0, 8).toUpperCase(),
    channel: order.channel,
    customerName: order.customerName ?? '',
    paymentMethod,
    tax: order.tax,
    subtotal: order.subtotal,
  }
}

/** Trigger the browser's print dialog. Assumes the page has @media print rules. */
function triggerBrowserPrint() {
  if (typeof window !== 'undefined') {
    window.print()
  }
}

/**
 * Hard-coded test page bytes for the thermal printer. When the JS bridge is
 * available we send these directly; otherwise render a test page server-side
 * via the /api/render-test-page endpoint.
 */
const testPageBytes = [
  0x1b, 0x40, 0x1b, 0x61, 0x01, 0x1d, 0x21, 0x11, 0x46, 0x55, 0x4c, 0x41, 0x4c, 0x41, 0x20, 0x54,
  0x45, 0x53, 0x54, 0x0a, 0x1d, 0x21, 0x00, 0x1b, 0x61, 0x00,
]
