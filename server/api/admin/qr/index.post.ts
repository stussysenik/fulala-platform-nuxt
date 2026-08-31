// POST /api/admin/qr — provision a QR code for a table (admin/manager only)
import { provisionQr } from "../../../utils/qr.ts";
import { handle } from "../../../utils/handle.ts";

export default defineEventHandler(handle(async (event) => {
  const body = await readBody(event);
  const tableId = body?.tableId as string | undefined;
  if (!tableId) throw new Error("tableId is required");
  const baseUrl = getRequestURL(event).origin;
  return { qr: provisionQr(tableId, baseUrl) };
}));
