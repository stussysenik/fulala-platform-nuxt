// PATCH /api/customizer/:id — update a menu item's editable fields
import { updateMenuItem } from "../../utils/db.ts";
import { parseCustomizerPatch } from "../../utils/validate.ts";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  const patch = parseCustomizerPatch(await readBody(event));
  updateMenuItem(id, patch);
  return { ok: true };
});
