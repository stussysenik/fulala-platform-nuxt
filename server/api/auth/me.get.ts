// GET /api/auth/me — return the current session's user (or 401)
import { resolveUser } from "../../utils/auth.ts";

export default defineEventHandler((event) => {
  const auth = event.node?.req?.headers?.authorization;
  const token = typeof auth === "string" && auth.startsWith("Bearer ") ? auth.slice(7) : null;
  const user = token ? resolveUser(token) : null;
  if (!user) throw createError({ statusCode: 401, message: "authentication required" });
  return { user };
});
