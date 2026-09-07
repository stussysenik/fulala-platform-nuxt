// GET /api/print/:orderId — print history for an order
import { defineEventHandler, createError } from 'h3'
import { getOrderPrintHistory } from '../../utils/printQueue.ts'

export default defineEventHandler(event => {
  const orderId = getRouterParam(event, 'orderId')
  if (!orderId) throw createError({ statusCode: 400, message: 'orderId required' })
  return { jobs: getOrderPrintHistory(orderId) }
})
