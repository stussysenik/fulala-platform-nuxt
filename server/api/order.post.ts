// POST /api/order — place an order (server-authoritative pricing + ledger).
// Session-aware, payment-aware, channel-aware (qr/preorder/walkin).
// Uses the order state machine for initial status + transitions.
//
// Effect-native rewrite: the whole handler is one Effect.gen that composes the
// Database and Payment services. No try/catch, no thrown exceptions — every
// failure is a typed, tagged value that effectHandle maps to HTTP. The pure
// bits (state machine, pricing, ledger hashing) stay synchronous Effects.
import { Effect, Layer } from 'effect'
import type { H3Event } from 'h3'
import { defineEventHandler, readBody } from 'h3'
import { levelForXp, xpForOrder } from '~/utils/game.ts'
import type { Order, OrderLine } from '~/utils/types.ts'
import { Database, DatabaseLive } from '../services/Database.ts'
import { DbError, ValidationError } from '../services/errors.ts'
import { effectHandle } from '../services/handle.ts'
import { PaymentService, PaymentServiceLive } from '../services/Payment.ts'
import { resolveUser } from '../utils/auth.ts'
import { appendLedger, setLedgerHead } from '../utils/db.ts'
import { appendEvent, computeTotals, lineUnitPrice } from '../utils/domain.ts'
import { getInitialStatus } from '../utils/orderStateMachine.ts'
import { parseOrderInput } from '../utils/validate.ts'

const appLayer = Layer.mergeAll(DatabaseLive, PaymentServiceLive)

export default defineEventHandler(
  effectHandle(
    (event: H3Event) =>
      Effect.gen(function* () {
        const body = yield* readBodyEffect(event)
        const input = yield* Effect.try({
          try: () => parseOrderInput(body),
          catch: cause =>
            cause instanceof ValidationError
              ? cause
              : new ValidationError({
                  message: cause instanceof Error ? cause.message : 'invalid input',
                }),
        })

        const now = Date.now()

        // 1. Resolve every line's price from the live menu (never trust client).
        const db = yield* Database
        const orderLines: OrderLine[] = yield* Effect.all(
          input.lines.map(l =>
            Effect.gen(function* () {
              const item = yield* db.getMenuItem(l.menuItemId)
              if (!item.isAvailable || item.archivedAt) {
                return yield* Effect.fail(
                  new ValidationError({
                    message: `Item unavailable: ${item.name}`,
                    field: 'lines',
                  }),
                )
              }
              return {
                id: crypto.randomUUID(),
                menuItemId: item.id,
                name: item.name,
                unitPrice: lineUnitPrice(item, l.quantity),
                quantity: l.quantity,
                options: l.options ?? [],
                note: l.note,
                department: item.department ?? 'kitchen',
              } satisfies OrderLine
            }),
          ),
        )

        const totals = computeTotals(orderLines)

        // 2. Resolve table session (optional) → daily number for kitchen tickets.
        let dailyNumber: number | undefined
        if (input.tableToken) {
          const session = yield* db.getTableSession(input.tableToken)
          if (session) {
            const dayKey = yield* db.dayKeyNow()
            dailyNumber = yield* db.nextOrderNumber(dayKey, 'main')
          }
        }

        // 3. Initial status from the state machine based on channel.
        const initialStatus = getInitialStatus(input.channel)

        const order: Order = {
          id: crypto.randomUUID(),
          orderType: input.orderType,
          fulfilment: input.fulfilment,
          status: initialStatus,
          channel: input.channel,
          tableToken: input.tableToken,
          customerName: input.customerName,
          lines: orderLines,
          payments: [],
          note: input.note,
          ...totals,
          createdBy: 'waiter',
          createdAt: now,
          dueAt: now,
        }

        // 4. Persist order.
        yield* db.insertOrder(order)

        // 5. Append genesis ledger event.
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
          catch: cause => new ValidationError({ message: `ledger error: ${cause}` }),
        })
        yield* withLedger(order.id, ev)

        // 6. Auto-confirm for walk-in / pre-order (QR stays pending).
        if (initialStatus === 'confirmed') {
          const head2 = yield* db.getLedgerHead(order.id)
          const ev2 = yield* Effect.tryPromise({
            try: () =>
              appendEvent({
                orderId: order.id,
                type: 'status_changed',
                status: 'confirmed',
                actor: 'waiter' as const,
                at: now + 1,
                prevHash: head2,
              }),
            catch: cause => new ValidationError({ message: `ledger error: ${cause}` }),
          })
          yield* withLedger(order.id, ev2)
        }

        // 7. Create a payment intent (stub by default, Stripe when configured).
        const paymentSvc = yield* PaymentService
        const intent = yield* paymentSvc.createIntent({
          tender: 'stripe',
          amount: totals.total,
          orderId: order.id,
          metadata: { dailyNumber: String(dailyNumber ?? '') },
        })
        const payment = {
          id: intent.id,
          tender: intent.tender,
          amount: intent.amount,
          status: 'pending' as const,
          createdAt: now,
        }

        // 8. Award game XP — authenticated user or guest_anon.
        const authHeader = event.node?.req?.headers?.authorization
        const token =
          typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
            ? authHeader.slice(7)
            : null
        const user = token ? resolveUser(token) : null
        const profileId = user?.id ?? 'guest_anon'
        const profileKind = user ? 'staff' : 'guest'
        const existing = yield* db.getGameProfile(profileId)
        const xp = xpForOrder(orderLines.length)
        yield* db.upsertGameProfile({
          id: profileId,
          kind: profileKind,
          xp: (existing?.xp ?? 0) + xp,
          level: levelForXp((existing?.xp ?? 0) + xp),
          streak: (existing?.streak ?? 0) + 1,
          ordersPlaced: (existing?.ordersPlaced ?? 0) + 1,
          achievements: existing?.achievements ?? [],
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        })

        return { orderId: order.id, total: totals.total, xp, payment, provider: intent.tender }
      }),
    appLayer,
  ),
)

// --- local helpers ----------------------------------------------------------

function readBodyEffect(event: H3Event) {
  return Effect.tryPromise({
    try: () => readBody(event) as Promise<unknown>,
    catch: () => new ValidationError({ message: 'invalid body' }),
  })
}

/** Append a ledger event and advance the head, as one Effect. */
function withLedger(orderId: string, ev: Awaited<ReturnType<typeof appendEvent>>) {
  return Effect.gen(function* () {
    yield* Effect.try({
      try: () => appendLedger(ev),
      catch: cause => new DbError({ message: `appendLedger failed: ${cause}` }),
    })
    yield* Effect.try({
      try: () => setLedgerHead(orderId, ev.hash),
      catch: cause => new DbError({ message: `setLedgerHead failed: ${cause}` }),
    })
  })
}
