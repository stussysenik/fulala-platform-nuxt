// GET /api/admin/displays — list TV screens + menu categories (staff-only).
import { listTvScreens } from "../../../utils/db.ts";
import { listCategories } from "../../../utils/db.ts";

export default defineEventHandler(() => {
  return { screens: listTvScreens(), categories: listCategories() };
});
