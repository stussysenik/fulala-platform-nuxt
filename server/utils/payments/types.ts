// ============================================================================
// Payment provider seam — shared types. Provider-agnostic so the order flow
// never knows whether it's talking to Stripe or the local stub.
// ============================================================================

import type { Tender } from '~/utils/types.ts'

export type PaymentIntentStatus =
  | 'requires_payment_method'
  | 'requires_confirmation'
  | 'processing'
  | 'succeeded'
  | 'failed'
  | 'canceled'

export interface PaymentIntent {
  id: string
  tender: Tender
  amount: number // minor units (CZK haléř == Stripe amount 1:1)
  currency: string // "czk"
  status: PaymentIntentStatus
  clientSecret?: string // for Stripe Elements, if applicable
  createdAt: number
}

export interface CreateIntentInput {
  tender: Tender
  amount: number
  currency?: string
  orderId: string
  metadata?: Record<string, string>
}

export interface ApplyOutcomeInput {
  intentId: string
  success: boolean
  externalRef?: string
}
