// GET /api/orders?status=confirmed — list orders by status
import { listOrdersByStatus } from "../utils/db.ts";

export default defineEventHandler((event) => {
  const query = getQuery(event);
  const status = (query.status as string) || "confirmed";
  return listOrdersByStatus(status);
});
