// GET /api/admin/qr/all-images — generate QR codes for all active tables (print sheet)
import QRCode from 'qrcode'
import { getDb, listDiningTables } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const origin = useRuntimeConfig(event).public.siteUrl
    const tables = listDiningTables(true)

    const results = await Promise.all(
      tables.map(async t => {
        const qr = getDb()
          .prepare('SELECT token FROM qr_codes WHERE tableId = ? AND isActive = 1')
          .get(t.id) as { token: string } | undefined
        if (!qr) return null
        const url = `${origin}/t/${qr.token}?t=${encodeURIComponent(t.label)}&s=${t.seats}`
        const dataUrl = await QRCode.toDataURL(url, {
          width: 400,
          margin: 2,
          color: { dark: '#2C2C2C', light: '#FFFFFF' },
          errorCorrectionLevel: 'M',
        })
        return { tableId: t.id, label: t.label, seats: t.seats, token: qr.token, url, dataUrl }
      }),
    )

    return { codes: results.filter(Boolean) }
  }),
)
