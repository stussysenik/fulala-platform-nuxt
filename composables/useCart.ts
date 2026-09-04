// ============================================================================
// Cart store — client-side order draft. Server computes every price.
// ============================================================================

import type { OrderLineOption } from '~/utils/types.ts'

export interface CartLine {
  id: string
  menuItemId: string
  name: string
  unitPrice: number
  quantity: number
  options: OrderLineOption[]
  note?: string
  signatureEmoji?: string
}

const lines = ref<CartLine[]>([])

export function useCart() {
  function add(
    item: { id: string; name: string; price: number; signatureEmoji?: string },
    options: OrderLineOption[] = [],
  ) {
    const existing = lines.value.find(
      l =>
        l.menuItemId === item.id &&
        JSON.stringify(l.options) === JSON.stringify(options) &&
        !l.note,
    )
    if (existing) {
      existing.quantity += 1
    } else {
      lines.value.push({
        id: crypto.randomUUID(),
        menuItemId: item.id,
        name: item.name,
        unitPrice: item.price,
        quantity: 1,
        options,
        signatureEmoji: item.signatureEmoji,
      })
    }
  }

  function remove(id: string) {
    lines.value = lines.value.filter(l => l.id !== id)
  }

  function setQuantity(id: string, q: number) {
    if (q <= 0) {
      remove(id)
      return
    }
    const line = lines.value.find(l => l.id === id)
    if (line) line.quantity = q
  }

  function setLineNote(id: string, note: string) {
    const line = lines.value.find(l => l.id === id)
    if (line) line.note = note.trim() || undefined
  }

  function clear() {
    lines.value = []
  }

  return {
    lines: computed(() => lines.value),
    count: computed(() => lines.value.reduce((s, l) => s + l.quantity, 0)),
    subtotal: computed(() => lines.value.reduce((s, l) => s + l.unitPrice * l.quantity, 0)),
    add,
    remove,
    setQuantity,
    setLineNote,
    clear,
  }
}
