// POST /api/print — trigger a print job from the web app.
// Logs the print request. On Swan2, the actual print happens client-side
// via AndroidBridge. This endpoint tracks history.
import { defineEventHandler, readBody, createError } from 'h3'
import { createPrintJob } from '../utils/printQueue.ts'
import { getOrder } from '../utils/db.ts'

export default defineEventHandler(async event => {
  const body = await readBody(event)
  const { orderId, type } = body as { orderId: string; type?: string }

  if (!orderId) throw createError({ statusCode: 400, message: 'orderId required' })

  const order = getOrder(orderId)
  if (!order) throw createError({ statusCode: 404, message: 'order not found' })

  const ticketType = (type as 'kitchen' | 'drinks' | 'receipt') || 'receipt'
  const job = createPrintJob(orderId, ticketType, 'manual', body.actor)

  return { ok: true, jobId: job.id }
})
