// PATCH /api/menu/categories/:id/toggle — toggle category visibility (isActive)
import { setCategoryActive } from "../../../../utils/db.ts";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  const body = await readBody(event);
  const isActive = body.isActive;
  if (typeof isActive !== "boolean") {
    throw createError({ statusCode: 400, message: "isActive must be a boolean" });
  }
  setCategoryActive(id, isActive);
  return { ok: true };
});
