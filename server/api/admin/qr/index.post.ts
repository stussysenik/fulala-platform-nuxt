// POST /api/admin/qr — provision a QR code for a table (admin/manager only)

import { handle } from '../../../utils/handle.ts'
import { provisionQr } from '../../../utils/qr.ts'

export default defineEventHandler(
  handle(async event => {
    const body = await readBody(event)
    const tableId = body?.tableId as string | undefined
    if (!tableId) throw new Error('tableId is required')
    return { qr: provisionQr(tableId, useRuntimeConfig(event).public.siteUrl) }
  }),
)
