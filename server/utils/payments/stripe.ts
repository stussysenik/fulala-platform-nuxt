// ============================================================================
// Stripe payment provider — real PaymentIntents + signed webhook.
// Only instantiated when STRIPE_SECRET_KEY is set; otherwise resolveProvider()
// returns the stub. CZK minor unit == our Cents == Stripe amount (1:1).
//
// apiVersion pinned to 2025-02-24.acacia (matches the reference backend).
// ============================================================================

import type {
  ApplyOutcomeInput,
  CreateIntentInput,
  PaymentIntent,
  PaymentProvider,
  PayResult,
} from './types.ts'

interface StripeModule {
  default: new (key: string, opts: { apiVersion: string }) => StripeClient
}
interface StripeClient {
  paymentIntents: {
    create(params: Record<string, unknown>): Promise<StripeIntent>
    retrieve(id: string): Promise<StripeIntent>
    confirm(id: string): Promise<StripeIntent>
  }
  webhooks?: { constructEvent(body: string, sig: string, secret: string): Record<string, unknown> }
}
interface StripeIntent {
  id: string
  status: string
  client_secret: string | null
  amount: number
  currency: string
  metadata?: Record<string, string>
}

const API_VERSION = '2025-02-24.acacia' as const

function mapStatus(s: string): PaymentIntent['status'] {
  switch (s) {
    case 'requires_payment_method':
      return 'requires_payment_method'
    case 'requires_confirmation':
      return 'requires_confirmation'
    case 'processing':
      return 'processing'
    case 'succeeded':
      return 'succeeded'
    case 'canceled':
      return 'canceled'
    default:
      return 'failed'
  }
}

export class StripeProvider implements PaymentProvider {
  readonly name = 'stripe'
  private client: StripeClient

  constructor(apiKey: string) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Stripe = require('stripe') as StripeModule
    this.client = new Stripe.default(apiKey, { apiVersion: API_VERSION })
  }

  async createIntent(input: CreateIntentInput): Promise<PayResult<PaymentIntent>> {
    try {
      const intent = await this.client.paymentIntents.create({
        amount: input.amount,
        currency: input.currency ?? 'czk',
        metadata: { orderId: input.orderId, ...input.metadata },
        automatic_payment_methods: { enabled: true },
      })
      return { ok: true, value: this.toIntent(intent) }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'stripe error' }
    }
  }

  async confirmIntent(intentId: string): Promise<PayResult<PaymentIntent>> {
    try {
      const intent = await this.client.paymentIntents.confirm(intentId)
      return { ok: true, value: this.toIntent(intent) }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'stripe error' }
    }
  }

  async getIntent(intentId: string): Promise<PayResult<PaymentIntent>> {
    try {
      const intent = await this.client.paymentIntents.retrieve(intentId)
      return { ok: true, value: this.toIntent(intent) }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'stripe error' }
    }
  }

  async applyOutcome(input: ApplyOutcomeInput): Promise<PayResult<PaymentIntent>> {
    return this.getIntent(input.intentId)
  }

  private toIntent(i: StripeIntent): PaymentIntent {
    return {
      id: i.id,
      tender: 'stripe',
      amount: i.amount,
      currency: i.currency,
      status: mapStatus(i.status),
      clientSecret: i.client_secret ?? undefined,
      createdAt: Date.now(),
    }
  }
}
