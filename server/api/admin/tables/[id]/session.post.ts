// POST /api/admin/tables/:id/session — open (or reuse) a table session for staff
// order entry, returning the session token that binds orders to this table.
import { openTableSession } from '../../../../utils/db.ts'

export default defineEventHandler(event => {
  const id = getRouterParam(event, 'id') ?? ''
  if (!id) throw createError({ statusCode: 400, message: 'table id required' })
  const session = openTableSession(id)
  return {
    token: session.token,
    tableId: session.tableId,
    status: session.status,
    openedAt: session.openedAt,
  }
})
