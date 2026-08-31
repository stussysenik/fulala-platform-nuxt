// GET /api/admin/displays/:slug/sections — list composed sections (staff-only).
import { getDisplaySections } from "../../../../utils/db.ts";

export default defineEventHandler((event) => {
  const slug = getRouterParam(event, "slug") ?? "";
  return getDisplaySections(slug);
});
