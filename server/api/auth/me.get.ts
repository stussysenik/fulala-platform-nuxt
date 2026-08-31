// GET /api/auth/me — return the current session's user (or 401).
// Reads token from Bearer header (client fetch) or cookie (SSR / initial load).
import { resolveUser } from "../../utils/auth.ts";

export default defineEventHandler((event) => {
  let token: string | null = null;

  // 1. Bearer header (client-side $fetch)
  const auth = event.node?.req?.headers?.authorization;
  if (typeof auth === "string" && auth.startsWith("Bearer ")) {
    token = auth.slice(7);
  }

  // 2. Cookie (SSR / initial page load)
  if (!token) {
    const cookie = event.node?.req?.headers?.cookie;
    if (typeof cookie === "string") {
      const match = cookie.match(/(?:^|;\s*)fulala_token=([^;]+)/);
      if (match) token = decodeURIComponent(match[1]);
    }
  }

  const user = token ? resolveUser(token) : null;
  if (!user) throw createError({ statusCode: 401, message: "authentication required" });
  return { user };
});
