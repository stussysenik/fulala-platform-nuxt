// POST /api/auth/register — create a staff account (dev/bootstrap convenience)
import { register } from "../../utils/auth.ts";
import { parseRegisterInput } from "../../utils/validate.ts";
import { handle } from "../../utils/handle.ts";

export default defineEventHandler(handle(async (event) => {
  const input = parseRegisterInput(await readBody(event));
  const result = register(input);
  return { user: result.user, token: result.sessionToken };
}));
