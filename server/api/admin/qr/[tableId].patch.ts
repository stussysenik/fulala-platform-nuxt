// PATCH /api/admin/qr/:tableId — rotate (revoke + reissue) a table's QR
import { rotateQr } from "../../../utils/qr.ts";
import { handle } from "../../../utils/handle.ts";

export default defineEventHandler(handle(async (event) => {
  const tableId = getRouterParam(event, "tableId")!;
  return { qr: rotateQr(tableId, useRuntimeConfig(event).public.siteUrl) };
}));
