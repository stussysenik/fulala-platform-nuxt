// ============================================================================
// Menu domain errors — typed, explicit, never silent.
// Every failure the builder can surface carries a tag + payload so the UI can
// render a meaningful message instead of an empty state.
// ============================================================================
import { Data } from "effect";

/** A network / API call failed. `endpoint` names the route; `cause` is the raw error. */
export class MenuApiError extends Data.TaggedError("MenuApiError")<{
  readonly endpoint: string;
  readonly cause: unknown;
}> {}

/** A mutation referenced a category or item that does not exist locally. */
export class MenuNotFoundError extends Data.TaggedError("MenuNotFoundError")<{
  readonly id: string;
  readonly kind: "category" | "item";
}> {}

/** A caller passed a structurally-invalid payload (e.g. NaN price). */
export class MenuValidationError extends Data.TaggedError("MenuValidationError")<{
  readonly message: string;
}> {}

export type MenuError = MenuApiError | MenuNotFoundError | MenuValidationError;

/** Render any thrown value (including non-MenuError) to a user-facing string. */
export function describeErrorSafe(e: unknown): string {
  if (e instanceof MenuApiError) {
    const c = e.cause;
    const detail = c instanceof Error ? c.message : String(c);
    return `Request to ${e.endpoint} failed: ${detail}`;
  }
  if (e instanceof MenuNotFoundError) {
    return `No ${e.kind} found with id "${e.id}".`;
  }
  if (e instanceof MenuValidationError) return e.message;
  if (e instanceof Error) return e.message;
  return String(e);
}
