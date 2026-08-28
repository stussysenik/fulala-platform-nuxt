// PATCH /api/customizer/:id/toggle — toggle an item's availability
import { getMenuItem, updateMenuItem } from "../../../utils/db.ts";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  const item = getMenuItem(id);
  if (!item) throw createError({ statusCode: 404, message: "Item not found" });
  updateMenuItem(id, { isAvailable: !item.isAvailable });
  return { ok: true, isAvailable: !item.isAvailable };
});
