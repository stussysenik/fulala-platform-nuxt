// Create a new store.
import { createStore } from '~/server/utils/db.ts'

export default defineEventHandler(async event => {
  const body = await readBody(event)
  const { name, slug, address, phone, timezone, currency } = body

  if (!name || !slug) {
    throw createError({ statusCode: 400, statusMessage: 'name and slug required' })
  }

  const store = createStore(name, slug, { address, phone, timezone, currency })
  return {
    store: {
      id: store.id,
      name: store.name,
      slug: store.slug,
      timezone: store.timezone,
      currency: store.currency,
      isActive: store.isActive,
      createdAt: store.createdAt,
    },
  }
})
