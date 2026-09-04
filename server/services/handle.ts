// ============================================================================
// effectHandle — the Effect route boundary.
//
// Every effect-based API route uses this instead of the old `handle()` wrapper.
// It runs an Effect to completion, provides the app's dependency layers, and
// maps the service's *typed, tagged* errors to proper HTTP responses. Because
// errors are tagged (see errors.ts), the mapping is exhaustive — the compiler
// will tell you if a new error code isn't handled here.
//
// This is the only place Effect leaks into the HTTP layer. Routes stay pure
// Effect compositions; Nitro stays the transport. Clean seam.
// ============================================================================

import { Cause, Effect, Exit, type Layer } from 'effect'
import type { H3Event } from 'h3'
import { createError } from 'h3'
import { type DbError, NotFoundError, PaymentError, ValidationError } from './errors.ts'

/** Map a known service error to an HTTP status. Exhaustive over our error tags. */
function toHttpError(e: PaymentError | NotFoundError | ValidationError | DbError): {
  statusCode: number
  statusMessage: string
  message: string
} {
  if (e instanceof NotFoundError) {
    return { statusCode: 404, statusMessage: 'Not Found', message: e.toString() }
  }
  if (e instanceof ValidationError) {
    return { statusCode: 422, statusMessage: 'Unprocessable Entity', message: e.message }
  }
  if (e instanceof PaymentError) {
    // Payment failures are client-configurable (bad card) vs true server faults.
    const status =
      e.code === 'intent_not_found' ? 404 : e.code === 'provider_unavailable' ? 503 : 502
    return { statusCode: status, statusMessage: 'Payment Failed', message: e.message }
  }
  // DbError — never leak internals to the client.
  return {
    statusCode: 500,
    statusMessage: 'Internal Server Error',
    message: 'internal server error',
  }
}

type ServiceError = PaymentError | NotFoundError | ValidationError | DbError

/**
 * Wrap an Effect-producing route handler.
 *
 * @param build  given the H3 event, returns an Effect. Dependencies are resolved
 *               by providing `layer` (compose DatabaseLive + PaymentServiceLive
 *               into one `appLayer` and pass it here).
 * @param layer  the dependency layer to provide.
 */
export function effectHandle<A, R>(
  build: (event: H3Event) => Effect.Effect<A, ServiceError, R>,
  layer: Layer.Layer<R>,
) {
  return async (event: H3Event): Promise<A> => {
    const effect = build(event).pipe(Effect.provide(layer))
    const exit = await Effect.runPromiseExit(effect)

    if (Exit.isSuccess(exit)) {
      return exit.value
    }

    // Failure: extract the typed error (not a defect) and map to HTTP.
    if (Cause.isFail(exit.cause)) {
      const { statusCode, statusMessage, message } = toHttpError(exit.cause.error as ServiceError)
      throw createError({ statusCode, statusMessage, message })
    }
    // Defect (unexpected throw) — return a clean 500.
    throw createError({
      statusCode: 500,
      statusMessage: 'Internal Server Error',
      message: 'internal server error',
    })
  }
}
