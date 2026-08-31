// GET /api/game/profile — get the authenticated user's game profile
import { resolveUser } from "../../utils/auth.ts";
import { getGameProfile } from "../../utils/db.ts";


export default defineEventHandler((event) => {
  const auth = event.node?.req?.headers?.authorization;
  const token = typeof auth === "string" && auth.startsWith("Bearer ") ? auth.slice(7) : null;
  const user = token ? resolveUser(token) : null;
  if (!user) throw createError({ statusCode: 401, message: "authentication required" });

  const profile = getGameProfile(user.id);
  return { profile };
});
