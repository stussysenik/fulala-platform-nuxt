// ============================================================================
// Service error types — the vocabulary every Effect service speaks.
//
// Every failure in a service is a *typed, tagged* error (Stripe-style), not a
// thrown exception or a string. That means callers handle them exhaustively:
// the compiler forces you to account for `card_declined` differently from
// `provider_unavailable`. No string-matching, no leaky 500s.
//
// Stripe's real SDK does exactly this — every error carries a `type` and
// `code` you branch on. We mirror that discipline with Data.TaggedError so the
// tag is both a runtime discriminant and a compile-time type.
// ============================================================================

import { Data } from 'effect'

// --- Payment ---------------------------------------------------------------

export type PaymentErrorCode =
  | 'intent_creation_failed'
  | 'intent_not_found'
  | 'intent_confirmation_failed'
  | 'provider_unavailable'

export class PaymentError extends Data.TaggedError('PaymentError')<{
  readonly code: PaymentErrorCode
  readonly message: string
  readonly cause?: unknown
}> {
  override toString() {
    return `PaymentError(${this.code}): ${this.message}`
  }
}

// --- Database / domain ------------------------------------------------------

export class NotFoundError extends Data.TaggedError('NotFoundError')<{
  readonly entity: string
  readonly id?: string
}> {
  override toString() {
    return `NotFoundError: ${this.entity}${this.id ? ` '${this.id}'` : ''}`
  }
}

export class DbError extends Data.TaggedError('DbError')<{
  readonly message: string
  readonly cause?: unknown
}> {}

// --- Validation -------------------------------------------------------------

export class ValidationError extends Data.TaggedError('ValidationError')<{
  readonly message: string
  readonly field?: string
}> {
  readonly isValidationError = true
}
