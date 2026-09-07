// POST /api/dev/test-order — create a test order against seeded menu items
// for receipt/print testing. Guarded: only works outside production.
import { defineEventHandler } from 'h3'
import { Effect } from 'effect'
import type { Order } from '~/utils/types.ts'
import { Database, DatabaseLive } from '../../services/Database.ts'
import { DbError, ValidationError } from '../../services/errors.ts'
import { effectHandle } from '../../services/handle.ts'
import { appendLedger, setLedgerHead } from '../../utils/db.ts'
import { appendEvent, computeTotals, lineUnitPrice } from '../../utils/domain.ts'

const appLayer = DatabaseLive

export default defineEventHandler(
  effectHandle(
    () =>
      Effect.gen(function* () {
        // --- guard: never in production ---
        if (process.env.NODE_ENV === 'production') {
          return yield* Effect.fail(
            new ValidationError({ message: 'disabled in production' }),
          )
        }

        const now = Date.now()
        const db = yield* Database

        // Pick real menu items across departments for a realistic ticket
        const allItems = yield* db.listMenuItems(true)
        if (allItems.length === 0) {
          return yield* Effect.fail(
            new ValidationError({ message: 'no menu items — run seed first' }),
          )
        }

        // Grab a mix: one kitchen, one drink, one with options if possible
        const kitchen = allItems.find(i => i.department === 'kitchen') ?? allItems[0]
        const drink = allItems.find(i => i.department === 'drinks') ?? allItems[1] ?? allItems[0]
        const withOptions = allItems.find(i => (i.optionGroups?.length ?? 0) > 0) ?? allItems[2] ?? allItems[0]

        const lines = [
          {
            id: crypto.randomUUID(),
            menuItemId: kitchen.id,
            name: kitchen.name,
            unitPrice: lineUnitPrice(kitchen, 2),
            quantity: 2,
            options: [],
            note: '',
            department: kitchen.department ?? 'kitchen',
          },
          {
            id: crypto.randomUUID(),
            menuItemId: drink.id,
            name: drink.name,
            unitPrice: lineUnitPrice(drink, 1),
            quantity: 1,
            options: [],
            note: '',
            department: drink.department ?? 'drinks',
          },
          {
            id: crypto.randomUUID(),
            menuItemId: withOptions.id,
            name: withOptions.name,
            unitPrice: lineUnitPrice(withOptions, 1),
            quantity: 1,
            options: (withOptions.optionGroups?.[0]?.values?.[0])
              ? [{ groupKey: withOptions.optionGroups[0].key, value: withOptions.optionGroups[0].values[0] }]
              : [],
            note: 'Extra pork',
            department: withOptions.department ?? 'kitchen',
          },
        ]

        const totals = computeTotals(lines)
        const dayKey = yield* db.dayKeyNow()
        const dailyNumber = yield* db.nextOrderNumber(dayKey, 'walkin')

        const order: Order = {
          id: crypto.randomUUID(),
          orderType: 'dine_in',
          fulfilment: 'eat_in',
          status: 'confirmed',
          channel: 'walkin',
          customerName: 'Test Customer',
          lines,
          payments: [{
            id: crypto.randomUUID(),
            tender: 'cash',
            amount: totals.total,
            status: 'captured',
            createdAt: now,
          }],
          ...totals,
          createdBy: 'waiter',
          createdAt: now,
          dueAt: now,
          dailyNumber,
          dayKey,
        }

        yield* db.insertOrder(order)

        // Genesis ledger event
        const head = yield* db.getLedgerHead(order.id)
        const ev = yield* Effect.tryPromise({
          try: () =>
            appendEvent({
              orderId: order.id,
              type: 'order_created',
              actor: 'waiter' as const,
              at: now,
              prevHash: head,
            }),
          catch: cause => new DbError({ message: `ledger error: ${cause}` }),
        })
        yield* Effect.try({
          try: () => appendLedger(ev),
          catch: cause => new DbError({ message: `appendLedger failed: ${cause}` }),
        })
        yield* Effect.try({
          try: () => setLedgerHead(order.id, ev.hash),
          catch: cause => new DbError({ message: `setLedgerHead failed: ${cause}` }),
        })

        return { ok: true, orderId: order.id, dailyNumber, total: totals.total }
      }),
    appLayer,
  ),
)
