// POST /api/menu/categories/reorder — persist a full category reorder
import { reorderCategories } from "../../../utils/db.ts";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const orderedIds = body.orderedIds as string[];
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    throw createError({ statusCode: 400, message: "orderedIds must be a non-empty array" });
  }
  reorderCategories(orderedIds);
  return { ok: true };
});
