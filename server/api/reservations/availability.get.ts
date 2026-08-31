// GET /api/reservations/availability?date=YYYY-MM-DD&partySize=N
// Live table-slot availability — ports the reference getAvailableSlots.
import { getAvailableSlots } from "../../utils/db.ts";

export default defineEventHandler((event) => {
  const q = getQuery(event);
  const date = q.date as string | undefined;
  const partySize = Number(q.partySize ?? 2);
  if (!date) return { slots: [] };
  return { slots: getAvailableSlots(date, partySize) };
});
