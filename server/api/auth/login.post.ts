// POST /api/auth/login — exchange credentials for a session token
import { login } from "../../utils/auth.ts";
import { parseLoginInput } from "../../utils/validate.ts";
import { handle } from "../../utils/handle.ts";

export default defineEventHandler(handle(async (event) => {
  const input = parseLoginInput(await readBody(event));
  const result = login(input.email, input.password);
  return { user: result.user, token: result.sessionToken };
}));
