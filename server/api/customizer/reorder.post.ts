// POST /api/customizer/reorder — persist a full reorder
import { reorderItems } from "../../utils/db.ts";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  reorderItems(body.orderedIds as string[]);
  return { ok: true };
});
