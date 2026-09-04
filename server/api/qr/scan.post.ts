// POST /api/qr/scan — guest scans a table QR. Idempotently opens a session.
// Distinguishes an unknown token (invalid) from a rotated-out one (inactive) so
// the landing page can tell a guest to ask staff for a fresh code vs. a new one.

import { getDb } from '../../utils/db.ts'
import { handle } from '../../utils/handle.ts'
import { openSessionFromScan, type ScanResult } from '../../utils/qr.ts'
import { ValidationError } from '../../utils/validate.ts'

export default defineEventHandler(
  handle(async event => {
    const body = await readBody(event)
    const token = body?.token as string | undefined
    if (!token) throw new ValidationError('token is required')

    // A token that exists but was rotated out is "inactive"; one that never
    // existed (or was never provisioned) is "invalid".
    const existing = getDb()
      .prepare('SELECT id, isActive FROM qr_codes WHERE token = ?')
      .get(token) as { id: string; isActive: number } | undefined
    if (existing && !existing.isActive) {
      throw createError({ statusCode: 422, statusMessage: 'QR code inactive', message: 'inactive' })
    }

    const result: ScanResult = openSessionFromScan(token)
    return result
  }),
)
