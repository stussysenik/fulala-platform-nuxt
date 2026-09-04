// PATCH /api/reservations/:id — update status (admin: confirm/cancel).
import { listReservations, updateReservationStatus } from '../../utils/db.ts'
import { handle } from '../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const id = getRouterParam(event, 'id') ?? ''
    const body = (await readBody(event)) as { status?: string }
    const allowed = ['pending', 'confirmed', 'cancelled', 'completed']
    if (!body.status || !allowed.includes(body.status)) {
      throw createError({ statusCode: 422, message: 'invalid status' })
    }
    const match = listReservations().find(r => r.id === id)
    if (!match) throw createError({ statusCode: 404, message: 'reservation not found' })
    updateReservationStatus(id, body.status)
    return { id, status: body.status }
  }),
)
