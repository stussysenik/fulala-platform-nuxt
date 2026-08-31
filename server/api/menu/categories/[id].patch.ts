// PATCH /api/menu/categories/:id — update a category
import { updateCategory } from "../../../utils/db.ts";
import { parseCreateCategory } from "../../../utils/validate.ts";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  const input = parseCreateCategory(await readBody(event));
  updateCategory(id, input);
  return { ok: true };
});
