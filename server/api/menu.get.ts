// GET /api/menu — menu data grouped by category. ?all=1 includes unavailable items.
import { listMenuByCategory } from "../utils/db.ts";

export default defineEventHandler((event) => {
  const query = getQuery(event);
  const includeUnavailable = query.all === "1" || query.all === "true";
  return listMenuByCategory(includeUnavailable);
});
