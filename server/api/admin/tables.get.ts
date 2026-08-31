// GET /api/admin/tables — list active dining tables (staff order entry).
import { listDiningTables } from "../../utils/db.ts";

export default defineEventHandler(() => {
  return listDiningTables(true);
});
