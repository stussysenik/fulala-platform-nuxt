// GET /api/reservations — list reservations (admin). Filter by date/phone/status.
import { listReservations } from "../utils/db.ts";

export default defineEventHandler((event) => {
  const q = getQuery(event);
  return listReservations({
    date: q.date as string | undefined,
    phone: q.phone as string | undefined,
    status: q.status as string | undefined,
  });
});
