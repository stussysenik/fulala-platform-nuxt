// ============================================================================
// Stub payment provider — instant-settle for localhost/dev. No network.
// Mirrors the Stripe provider's interface so the order flow is identical.
// ============================================================================

import type {
  ApplyOutcomeInput,
  CreateIntentInput,
  PaymentIntent,
  PaymentProvider,
  PayResult,
} from './types.ts'

let _counter = 0

export const stubProvider: PaymentProvider = {
  name: 'stub',

  async createIntent(input: CreateIntentInput): Promise<PayResult<PaymentIntent>> {
    _counter += 1
    const id = `stub_pi_${Date.now()}_${_counter}`
    return {
      ok: true,
      value: {
        id,
        tender: input.tender,
        amount: input.amount,
        currency: input.currency ?? 'czk',
        status: 'succeeded',
        clientSecret: `${id}_secret`,
        createdAt: Date.now(),
      },
    }
  },

  async confirmIntent(intentId: string): Promise<PayResult<PaymentIntent>> {
    return {
      ok: true,
      value: {
        id: intentId,
        tender: 'cash',
        amount: 0,
        currency: 'czk',
        status: 'succeeded',
        createdAt: Date.now(),
      },
    }
  },

  async getIntent(intentId: string): Promise<PayResult<PaymentIntent>> {
    return {
      ok: true,
      value: {
        id: intentId,
        tender: 'cash',
        amount: 0,
        currency: 'czk',
        status: 'succeeded',
        createdAt: Date.now(),
      },
    }
  },

  async applyOutcome(input: ApplyOutcomeInput): Promise<PayResult<PaymentIntent>> {
    return {
      ok: true,
      value: {
        id: input.intentId,
        tender: 'cash',
        amount: 0,
        currency: 'czk',
        status: input.success ? 'succeeded' : 'failed',
        createdAt: Date.now(),
      },
    }
  },
}
