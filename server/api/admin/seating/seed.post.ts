// POST /api/admin/seating/seed — idempotent seed of floors + tables + QR codes.
import { seedSeatingIfEmpty } from "../../../utils/db.ts";

export default defineEventHandler(() => {
  const result = seedSeatingIfEmpty();
  return { ok: true, ...result };
});
