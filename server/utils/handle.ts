// ============================================================================
// Route handler wrapper — every validated API route uses this so ValidationError
// -> 422 and unexpected errors -> 500 with a clean message (never a leaky stack).
// ============================================================================

import type { H3Event } from "h3";
import { toHttpError } from "./error.ts";

type Handler<T> = (event: H3Event) => Promise<T> | T;

export function handle<T>(fn: Handler<T>): Handler<T> {
  return async (event: H3Event) => {
    try {
      return await fn(event);
    } catch (e) {
      const { statusCode, statusMessage, message } = toHttpError(e);
      throw createError({ statusCode, statusMessage, message });
    }
  };
}
