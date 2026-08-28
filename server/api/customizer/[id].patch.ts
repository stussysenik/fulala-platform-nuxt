// PATCH /api/customizer/:id — update a menu item's editable fields
import { updateMenuItem } from "../../utils/db.ts";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  const body = await readBody(event);
  updateMenuItem(id, { name: body.name, price: body.price });
  return { ok: true };
});
