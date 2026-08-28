// GET /api/menu — menu data grouped by category
import { listMenuByCategory } from "../utils/db.ts";

export default defineEventHandler(() => {
  return listMenuByCategory();
});
