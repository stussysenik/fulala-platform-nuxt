// PATCH /api/order/:id — advance an order's status (kitchen/waiter action).
// Uses the order state machine: enforces valid transitions per channel + actor.
// Records every transition on the hash-chained ledger.
import {
  appendLedger,
  getLedgerHead,
  getOrder,
  setLedgerHead,
  updateOrderStatus,
} from '../../utils/db.ts'
import { appendEvent } from '../../utils/domain.ts'
import { handle } from '../../utils/handle.ts'
import type { OrderActor } from '../../utils/orderStateMachine.ts'
import { canTransition, getTransition } from '../../utils/orderStateMachine.ts'
import { parseTransitionInput } from '../../utils/validate.ts'

export default defineEventHandler(
  handle(async event => {
    const id = getRouterParam(event, 'id') ?? ''
    const order = getOrder(id)
    if (!order) throw createError({ statusCode: 404, message: 'order not found' })

    const input = parseTransitionInput(await readBody(event))
    const from = order.status
    const to = input.status

    // Resolve actor from request (staff role or customer via token).
    const actor = resolveActor(event, order)

    // Validate transition via state machine.
    if (!canTransition(from, to, order.channel, actor)) {
      throw createError({
        statusCode: 409,
        message: `Illegal transition: ${from} → ${to} for ${order.channel} order as ${actor}`,
      })
    }

    // Cancellations need a reason.
    if (to === 'cancelled' && !input.reason) {
      throw createError({ statusCode: 422, message: 'a reason is required when cancelling' })
    }

    // Apply transition.
    updateOrderStatus(id, to)

    // Record on ledger.
    const head = getLedgerHead(id)
    const ev = await appendEvent({
      orderId: id,
      type: to === 'cancelled' ? 'cancelled' : 'status_changed',
      status: to,
      note: input.reason,
      actor: order.createdBy,
      at: Date.now(),
      prevHash: head,
    })
    appendLedger(ev)
    setLedgerHead(id, ev.hash)

    // Return the transition's side effects so the caller can trigger them.
    const transition = getTransition(from, to)

    return { id, status: to, hash: ev.hash, effects: transition?.effect ?? 'none' }
  }),
)

/**
 * Resolve who is making this request: staff (from session) or customer (from order token).
 * For now, all API callers are staff. Customer-facing transitions go through a separate endpoint.
 */
function resolveActor(_event: any, _order: any): OrderActor {
  // TODO: distinguish customer vs staff via auth token vs session
  // For now, default to "staff" — kitchen/waiter/manager all use this endpoint.
  return 'staff'
}
