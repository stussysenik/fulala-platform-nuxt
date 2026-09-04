// GET /api/qr/table?token=<sessionToken> — resolve an open table session

import { handle } from '../../utils/handle.ts'
import { resolveTableSession } from '../../utils/qr.ts'

export default defineEventHandler(
  handle(event => {
    const token = getQuery(event).token as string | undefined
    if (!token) throw new Error('token is required')
    const session = resolveTableSession(token)
    if (!session) throw createError({ statusCode: 404, message: 'session not found' })
    return { session }
  }),
)
