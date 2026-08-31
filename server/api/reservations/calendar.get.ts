// GET /api/reservations/calendar?start=YYYY-MM-DD&end=YYYY-MM-DD
// Reserve calendar projection — ports the reference getAvailability. Returns the
// schedule config + committed counts for the range; the client runs the pure
// calendarForRange projection (utils/slots.ts) so picker and planner agree.
import { getReserveAvailability } from "../../utils/db.ts";

export default defineEventHandler((event) => {
  const q = getQuery(event);
  const start = q.start as string | undefined;
  const end = q.end as string | undefined;
  if (!start || !end) return { cfg: null, reservations: [], orders: [] };
  return getReserveAvailability(start, end);
});
