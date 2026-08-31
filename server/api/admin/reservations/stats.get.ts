// GET /api/admin/reservations/stats — reservation counts for a day (default today).
import { getReservationStats } from "../../../utils/db.ts";

export default defineEventHandler((event) => {
  const date = getQuery(event).date as string | undefined;
  return getReservationStats(date);
});
