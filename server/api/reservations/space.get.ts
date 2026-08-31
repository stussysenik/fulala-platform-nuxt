// GET /api/reservations/space?date=YYYY-MM-DD
// Live space-block availability — ports the reference getSpaceAvailability.
import { getSpaceAvailability } from "../../utils/db.ts";

export default defineEventHandler((event) => {
  const q = getQuery(event);
  const date = q.date as string | undefined;
  if (!date) return { blocks: [] };
  return { blocks: getSpaceAvailability(date) };
});
