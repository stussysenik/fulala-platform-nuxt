// POST /api/payments/intent — create a payment intent for an order.
// Body: { orderId: string }
// Returns: { clientSecret, paymentIntentId, amount, provider }.
//
// Effect-native: composes Database + Payment services. Errors are typed and
// tagged — effectHandle maps them to HTTP (404 for missing order, 502/503 for
// payment failures). No thrown exceptions, no stringly-typed results.
import { Effect, Layer } from 'effect'
import { defineEventHandler, readBody } from 'h3'
import { Database, DatabaseLive } from '../../services/Database.ts'
import { ValidationError } from '../../services/errors.ts'
import { effectHandle } from '../../services/handle.ts'
import { PaymentService, PaymentServiceLive } from '../../services/Payment.ts'

// App-wide dependency layer — every service a route might need, composed once.
const appLayer = Layer.mergeAll(DatabaseLive, PaymentServiceLive)

export default defineEventHandler(
  effectHandle(
    event =>
      Effect.gen(function* () {
        const body = yield* Effect.tryPromise({
          try: () => readBody(event) as Promise<{ orderId?: string }>,
          catch: () => new ValidationError({ message: 'invalid request body', field: 'body' }),
        })

        const orderId = body?.orderId
        if (!orderId) {
          return yield* Effect.fail(
            new ValidationError({ message: 'orderId required', field: 'orderId' }),
          )
        }

        const db = yield* Database
        const order = yield* db.getOrder(orderId)

        const payment = yield* PaymentService
        const intent = yield* payment.createIntent({
          tender: 'stripe',
          amount: order.total,
          orderId: order.id,
          metadata: { dailyNumber: String(order.dailyNumber ?? '') },
        })

        return {
          clientSecret: intent.clientSecret,
          paymentIntentId: intent.id,
          amount: intent.amount,
          provider: intent.tender,
        }
      }),
    appLayer,
  ),
)
