// POST /api/auth/logout — revoke the current session
import { logout } from "../../utils/auth.ts";

export default defineEventHandler(async (event) => {
  // Revoke via Bearer header or cookie
  const auth = event.node?.req?.headers?.authorization;
  let token: string | null = null;
  if (typeof auth === "string" && auth.startsWith("Bearer ")) {
    token = auth.slice(7);
  } else {
    const cookie = event.node?.req?.headers?.cookie;
    if (typeof cookie === "string") {
      const match = cookie.match(/(?:^|;\s*)fulala_token=([^;]+)/);
      if (match) token = decodeURIComponent(match[1]);
    }
  }
  if (token) logout(token);
  // Clear cookie
  deleteCookie(event, "fulala_token", { path: "/" });
  return { ok: true };
});
