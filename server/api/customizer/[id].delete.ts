// DELETE /api/customizer/:id — soft-delete (archive) a menu item
import { archiveMenuItem } from "../../utils/db.ts";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  archiveMenuItem(id);
  return { ok: true };
});
