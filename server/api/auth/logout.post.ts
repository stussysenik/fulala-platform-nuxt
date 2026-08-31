// POST /api/auth/logout — revoke the current session
import { logout } from "../../utils/auth.ts";

export default defineEventHandler(async (event) => {
  const auth = event.node?.req?.headers?.authorization;
  if (typeof auth === "string" && auth.startsWith("Bearer ")) {
    logout(auth.slice(7));
  }
  return { ok: true };
});
