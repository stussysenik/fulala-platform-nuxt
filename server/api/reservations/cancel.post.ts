// POST /api/reservations/cancel — release a held reservation. Idempotent: a held
// reservation that fails payment is cancelled immediately so the table does not
// sit tied up for the whole TTL window (ports cancelReservation).
import { listReservations, updateReservationStatus } from '../../utils/db.ts'
import { handle } from '../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const b = (await readBody(event)) as { reservationId?: string }
    const id = (b.reservationId ?? '').trim()
    if (!id) throw createError({ statusCode: 422, message: 'reservationId is required' })
    const match = listReservations().find(r => r.id === id)
    if (!match) return { id, status: 'cancelled' } // idempotent no-op if already gone
    updateReservationStatus(id, 'cancelled')
    return { id, status: 'cancelled' }
  }),
)
