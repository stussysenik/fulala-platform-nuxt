// GET /api/admin/reservations/free-tables — tables free for a date/slot/party.
// Powers the table-assignment picker in reservation management.
import { listFreeTables } from "../../../utils/db.ts";

export default defineEventHandler((event) => {
  const q = getQuery(event);
  const date = (q.date as string) ?? "";
  const timeSlot = (q.timeSlot as string) ?? "";
  const partySize = Number(q.partySize ?? 1);
  if (!date || !timeSlot) return { tables: [] };
  return { tables: listFreeTables(date, timeSlot, partySize) };
});
