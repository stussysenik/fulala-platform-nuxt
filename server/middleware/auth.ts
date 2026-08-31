// ============================================================================
// Auth middleware — gates /api/admin/** routes by session + role.
// /api/** public routes (menu, order) stay open; admin routes require a
// valid session and a minimum role.
// ============================================================================

import { resolveUser, hasRole } from "../utils/auth.ts";
import type { Role } from "~/utils/types.ts";

// prefix -> minimum role required
const GUARDS: { prefix: string; minRole: Role }[] = [
  { prefix: "/api/admin", minRole: "manager" },
  { prefix: "/api/board", minRole: "waiter" },
  { prefix: "/api/order/", minRole: "waiter" }, // PATCH /api/order/:id (staff actions)
];

function parseToken(event: { node?: { req?: { headers: Record<string, unknown> } } }): string | null {
  // 1. Check Authorization header (client-side fetch with Bearer token)
  const auth = event.node?.req?.headers?.authorization;
  if (typeof auth === "string" && auth.startsWith("Bearer ")) return auth.slice(7);

  // 2. Check cookie (SSR / initial page load — token stored in cookie by login)
  const cookie = event.node?.req?.headers?.cookie;
  if (typeof cookie === "string") {
    const match = cookie.match(/(?:^|;\s*)fulala_token=([^;]+)/);
    if (match) return decodeURIComponent(match[1]);
  }

  return null;
}

export default defineEventHandler((event) => {
  const path = event.path ?? "";
  const guard = GUARDS.find((g) => path.startsWith(g.prefix));
  if (!guard) return; // public route

  const token = parseToken(event);
  const user = token ? resolveUser(token) : null;

  if (!user) {
    throw createError({ statusCode: 401, message: "authentication required" });
  }
  if (!hasRole(user, guard.minRole)) {
    throw createError({ statusCode: 403, message: "insufficient role" });
  }

  // expose to downstream handlers
  event.context.user = user;
});
