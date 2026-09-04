// GET /api/admin/qr/image?token=xxx&label=xxx&s=4 — generate a scannable QR code PNG data URL.
// Encodes table label + seats in the URL so the landing page works offline.
import QRCode from 'qrcode'
import { handle } from '../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const query = getQuery(event)
    const token = query?.token as string | undefined
    if (!token) throw createError({ statusCode: 400, message: 'token is required' })

    const label = query?.label as string | undefined
    const seats = query?.s as string | undefined

    const origin = useRuntimeConfig(event).public.siteUrl
    const params = new URLSearchParams()
    if (label) params.set('t', label)
    if (seats) params.set('s', seats)
    const qs = params.toString()
    const url = `${origin}/t/${token}${qs ? `?${qs}` : ''}`

    const dataUrl = await QRCode.toDataURL(url, {
      width: 600,
      margin: 2,
      color: { dark: '#2C2C2C', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })

    return { dataUrl, url }
  }),
)
