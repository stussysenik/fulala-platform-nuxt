// ============================================================================
// Error helpers — map known error types to proper HTTP status codes so the
// client can distinguish client errors (4xx) from real server faults (500).
// ============================================================================

import { ValidationError } from './validate.ts'

export function toHttpError(e: unknown): {
  statusCode: number
  statusMessage: string
  message: string
} {
  if (e instanceof ValidationError || (e as { isValidationError?: boolean })?.isValidationError) {
    return { statusCode: 422, statusMessage: 'Unprocessable Entity', message: (e as Error).message }
  }
  if (e instanceof Error) {
    // h3 createError carries statusCode
    const sc = (e as { statusCode?: number }).statusCode
    if (sc && sc >= 400 && sc < 500)
      return { statusCode: sc, statusMessage: e.message, message: e.message }
  }
  return {
    statusCode: 500,
    statusMessage: 'Internal Server Error',
    message: 'internal server error',
  }
}
