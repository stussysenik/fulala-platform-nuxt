// POST /api/reservations — the binding mutation. Ports the reference
// createReservation: finds a free table (capacity guard), holds it, and seeds
// an active pre-order from the guest's pre-order lines (re-priced server-side
// off the menu — client prices are discarded). Returns the held reservation +
// the order the PaymentIntent keys to. No payable total (no pre-order) is
// allowed and just holds the table.

import { findFreeTable, getMenuItem, insertOrder, insertReservation } from '../utils/db.ts'
import { handle } from '../utils/handle.ts'
import type { Order, OrderLine } from '../utils/types.ts'

interface ReserveBody {
  date?: string
  timeSlot?: string
  partySize?: number
  guestName?: string
  phone?: string
  email?: string
  notes?: string
  items?: { menuItemId: string; quantity: number }[]
}

export default defineEventHandler(
  handle(async event => {
    const b = (await readBody(event)) as ReserveBody
    const date = (b.date ?? '').trim()
    const timeSlot = (b.timeSlot ?? '').trim()
    const partySize = Number(b.partySize ?? 2)
    const guestName = (b.guestName ?? '').trim()
    const phone = (b.phone ?? '').trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
      throw createError({ statusCode: 422, message: 'date must be YYYY-MM-DD' })
    if (!/^\d{2}:\d{2}$/.test(timeSlot))
      throw createError({ statusCode: 422, message: 'timeSlot must be HH:MM' })
    if (!guestName || !phone)
      throw createError({ statusCode: 422, message: 'guestName and phone are required' })
    if (!(partySize >= 1)) throw createError({ statusCode: 422, message: 'partySize must be >= 1' })

    // Capacity guard: a fitting, unheld table for the slot — or the slot filled up.
    const tableId = findFreeTable(date, timeSlot, partySize)
    if (!tableId) {
      throw createError({ statusCode: 409, message: 'slot_full', data: { code: 'slot_full' } })
    }

    const now = Date.now()
    const reservationId = crypto.randomUUID()
    insertReservation({
      id: reservationId,
      reservationType: 'table',
      guestName,
      phone,
      email: b.email?.trim() || null,
      partySize,
      date,
      timeSlot,
      endTime: null,
      eventType: null,
      specialRequests: b.notes?.trim() || null,
      status: 'held',
      tableId,
      createdAt: now,
      updatedAt: now,
    })

    // Seed the pre-order (server-repriced). Empty cart → no order, total 0.
    let orderId: string | null = null
    let total = 0
    const items = Array.isArray(b.items) ? b.items : []
    if (items.length > 0) {
      const lines: OrderLine[] = items.map((it, _i) => {
        const mi = getMenuItem(it.menuItemId)
        if (!mi)
          throw createError({ statusCode: 422, message: `unknown menu item: ${it.menuItemId}` })
        const quantity = Math.max(1, Math.round(it.quantity || 1))
        return {
          id: crypto.randomUUID(),
          menuItemId: mi.id,
          name: mi.name,
          unitPrice: mi.price,
          quantity,
          options: [],
          note: undefined,
        }
      })
      total = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0)
      orderId = crypto.randomUUID()
      const order: Order = {
        id: orderId,
        orderType: 'preorder',
        fulfilment: 'eat_in',
        status: 'active',
        channel: 'main',
        tableToken: null,
        customerName: guestName,
        customerPhone: phone,
        deliveryAddress: null,
        fulfilAt: null,
        lines,
        payments: [],
        subtotal: total,
        tax: 0,
        total,
        note: b.notes?.trim() || undefined,
        createdBy: 'waiter',
        createdAt: now,
        dueAt: now,
      }
      insertOrder(order)
    }

    return { reservationId, orderId, total, tableId, status: 'held' }
  }),
)
