// GET /api/settings/schedule — active menu schedule (settings-backed).
import { getMenuSchedule } from "../../utils/db.ts";

export default defineEventHandler(() => getMenuSchedule());
