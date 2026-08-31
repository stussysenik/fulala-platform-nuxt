// GET /api/tv/screens — list TV display screens (public, for signage routing).
import { listTvScreens } from "../../utils/db.ts";

export default defineEventHandler(() => {
  return listTvScreens().filter((s) => !s.archived);
});
