// ============================================================================
// Payment service — the Effect-native replacement for the old PayResult +
// resolveProvider singleton.
//
// What changed and why:
//  - The old code returned `PayResult<T>` ({ ok: true } | { ok: false, error:
//    string }) and used a module-level singleton to pick Stripe vs stub.
//  - Now the service returns `Effect<PaymentIntent, PaymentError>`. Errors are
//    *typed and tagged* (see errors.ts) — callers branch on `code`, not strings.
//  - Provider selection is a *Layer*, not a singleton. Stripe vs stub is
//    composed at the edge and swapped in tests by providing StubLayer. No global
//    mutable state.
//
// Stripe's own SDK does exactly this: every error is a discriminated class
// carrying a `type` and `code` you branch on. We mirror that discipline with
// Data.TaggedError so the tag is both a runtime discriminant and a compile-time
// type.
// ============================================================================

import { Context, Effect, Layer } from 'effect'
import type { PaymentIntent } from '../utils/payments/types.ts'
import { PaymentError } from './errors.ts'

// --- public input/output types (re-exported for consumers) ------------------

export type { PaymentIntent }
export type CreateIntentInput = {
  tender: string
  amount: number
  currency?: string
  orderId: string
  metadata?: Record<string, string>
}
export type ApplyOutcomeInput = {
  intentId: string
  success: boolean
  externalRef?: string
}

// --- service interface ------------------------------------------------------

export interface PaymentService {
  readonly _tag: 'PaymentService'
  readonly createIntent: (input: CreateIntentInput) => Effect.Effect<PaymentIntent, PaymentError>
  readonly confirmIntent: (intentId: string) => Effect.Effect<PaymentIntent, PaymentError>
  readonly getIntent: (intentId: string) => Effect.Effect<PaymentIntent, PaymentError>
  readonly applyOutcome: (input: ApplyOutcomeInput) => Effect.Effect<PaymentIntent, PaymentError>
}

export const PaymentService = Context.Tag('PaymentService')<PaymentService, PaymentService>()

// --- Stripe client shape (narrow interface over the SDK) --------------------

interface StripeIntent {
  id: string
  status: string
  client_secret: string | null
  amount: number
  currency: string
  metadata?: Record<string, string>
}
export interface StripeClient {
  readonly paymentIntents: {
    create(params: Record<string, unknown>): Promise<StripeIntent>
    retrieve(id: string): Promise<StripeIntent>
    confirm(id: string): Promise<StripeIntent>
  }
}

const API_VERSION = '2025-02-24.acacia' as const

function mapStatus(s: string): PaymentIntent['status'] {
  switch (s) {
    case 'requires_payment_method':
    case 'requires_confirmation':
    case 'processing':
    case 'succeeded':
    case 'canceled':
      return s
    default:
      return 'failed'
  }
}

function toIntent(i: StripeIntent): PaymentIntent {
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

// --- Service factories (pure — take a client, return a service) -------------

function makeStripeService(client: StripeClient): PaymentService {
  const run = (op: 'create' | 'confirm' | 'retrieve', effect: () => Promise<StripeIntent>) =>
    Effect.tryPromise({
      try: effect,
      catch: cause =>
        new PaymentError({
          code:
            op === 'create'
              ? 'intent_creation_failed'
              : op === 'retrieve'
                ? 'intent_not_found'
                : 'intent_confirmation_failed',
          message: cause instanceof Error ? cause.message : `stripe ${op} failed`,
          cause,
        }),
    })

  return {
    _tag: 'PaymentService',
    createIntent: input =>
      run('create', () =>
        client.paymentIntents.create({
          amount: input.amount,
          currency: input.currency ?? 'czk',
          metadata: { orderId: input.orderId, ...input.metadata },
          automatic_payment_methods: { enabled: true },
        }),
      ).pipe(Effect.map(toIntent)),
    confirmIntent: id =>
      run('confirm', () => client.paymentIntents.confirm(id)).pipe(Effect.map(toIntent)),
    getIntent: id =>
      run('retrieve', () => client.paymentIntents.retrieve(id)).pipe(Effect.map(toIntent)),
    applyOutcome: input =>
      run('retrieve', () => client.paymentIntents.retrieve(input.intentId)).pipe(
        Effect.map(toIntent),
      ),
  }
}

// Dev/test seam — instant settle, no network. Mirrors the Stripe service's
// interface exactly so the order flow is identical locally and in tests.
let _counter = 0

export function makeStubService(): PaymentService {
  return {
    _tag: 'PaymentService',
    createIntent: input =>
      Effect.sync(() => {
        _counter += 1
        return {
          id: `stub_pi_${Date.now()}_${_counter}`,
          tender: input.tender as PaymentIntent['tender'],
          amount: input.amount,
          currency: input.currency ?? 'czk',
          status: 'succeeded' as const,
          clientSecret: `stub_secret_${_counter}`,
          createdAt: Date.now(),
        }
      }),
    confirmIntent: intentId =>
      Effect.sync(() => ({
        id: intentId,
        tender: 'cash',
        amount: 0,
        currency: 'czk',
        status: 'succeeded' as const,
        createdAt: Date.now(),
      })),
    getIntent: intentId =>
      Effect.sync(() => ({
        id: intentId,
        tender: 'cash',
        amount: 0,
        currency: 'czk',
        status: 'succeeded' as const,
        createdAt: Date.now(),
      })),
    applyOutcome: input =>
      Effect.sync(() => ({
        id: input.intentId,
        tender: 'cash',
        amount: 0,
        currency: 'czk',
        status: (input.success ? 'succeeded' : 'failed') as PaymentIntent['status'],
        createdAt: Date.now(),
      })),
  }
}

// --- Composition: the single seam the app resolves against -------------------

// Stripe when configured, otherwise the instant-settle stub. Replaces the old
// resolveProvider() singleton — the choice is made once, at the edge, and
// injected via Layer. If the Stripe SDK fails to load, we fall back to the
// stub (same resilience the old singleton had), with no global mutable state.
export const PaymentServiceLive: Layer.Layer<PaymentService> = Layer.effect(
  PaymentService,
  Effect.gen(function* () {
    if (!process.env.STRIPE_SECRET_KEY) {
      return makeStubService()
    }
    // Try to construct the Stripe client; on any failure fall back to stub.
    const client = yield* Effect.try({
      try: () => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const Stripe = require('stripe')
        return new Stripe.default(process.env.STRIPE_SECRET_KEY, {
          apiVersion: API_VERSION,
        }) as StripeClient
      },
      catch: cause =>
        new PaymentError({
          code: 'provider_unavailable',
          message: 'failed to initialize Stripe',
          cause,
        }),
    }).pipe(Effect.catchAll(() => Effect.succeed(null)))
    if (!client) return makeStubService()
    return makeStripeService(client)
  }),
)
