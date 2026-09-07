// POST /api/payments/comgate/create — create a Comgate payment intent.
// For now this is a stub that simulates payment success. Replace with real
// Comgate API integration when merchant credentials are available.
// Comgate docs: https://www.comgate.cz/docs/
import { defineEventHandler, readBody, createError } from 'h3'

export default defineEventHandler(async event => {
  const body = await readBody(event)
  const { amount, currency, orderIds, lineIds } = body

  if (!amount || amount <= 0) {
    throw createError({ statusCode: 422, message: 'amount must be positive' })
  }
  if (!orderIds || !Array.isArray(orderIds) || orderIds.length === 0) {
    throw createError({ statusCode: 422, message: 'orderIds required' })
  }

  // TODO: Integrate real Comgate API
  // 1. Build transaction with Comgate (merchant, secret, amount, currency, refId)
  // 2. Comgate returns redirect URL for customer
  // 3. Customer pays on Comgate page
  // 4. Comgate webhook confirms → mark order as paid → print receipt

  // Stub: simulate successful payment
  console.log(`[comgate] payment stub: ${amount} ${currency} for orders: ${orderIds.join(', ')}`)
  if (lineIds?.length) {
    console.log(`[comgate] split payment — line items: ${lineIds.join(', ')}`)
  }

  return { ok: true, message: 'Payment processed (stub)' }
})
