// POST /api/payments/webhook — Stripe webhook handler.
// Verifies the signature and updates the order payment status.
import { readRawBody } from 'h3'
import { getDb } from '../../utils/db.ts'
import { handle } from '../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const sig = getRequestHeader(event, 'stripe-signature')
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

    if (!sig || !webhookSecret) {
      throw createError({ statusCode: 400, message: 'Missing signature or webhook secret' })
    }

    const rawBody = await readRawBody(event)
    if (!rawBody) throw createError({ statusCode: 400, message: 'Missing body' })

    // Verify signature via Stripe SDK
    const key = process.env.STRIPE_SECRET_KEY
    if (!key) throw createError({ statusCode: 500, message: 'Stripe not configured' })

    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const Stripe = require('stripe')
      const stripe = new Stripe(key, { apiVersion: '2025-02-24.acacia' })
      const stripeEvent = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret)

      if (stripeEvent.type === 'payment_intent.succeeded') {
        const intent = stripeEvent.data.object
        const orderId = intent.metadata?.orderId
        if (orderId) {
          const db = getDb()
          db.prepare(
            "UPDATE payments SET status = 'captured', externalRef = ? WHERE orderId = ? AND status = 'pending'",
          ).run(intent.id, orderId)
          db.prepare(
            "UPDATE orders SET status = 'confirmed' WHERE id = ? AND status = 'pending'",
          ).run(orderId)
        }
      }

      return { received: true }
    } catch (e: any) {
      throw createError({ statusCode: 400, message: `Webhook error: ${e.message}` })
    }
  }),
)
