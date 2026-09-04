// Patch a store (update fields, toggle active).
import { getDb, getStore } from '~/server/utils/db.ts'

export default defineEventHandler(async event => {
  const id = event.context.params?.id
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing store id' })

  const body = await readBody(event)
  const store = getStore(id)
  if (!store) throw createError({ statusCode: 404, statusMessage: 'Store not found' })

  // Build dynamic update
  const sets: string[] = []
  const vals: unknown[] = []
  for (const key of ['name', 'slug', 'address', 'phone', 'timezone', 'currency']) {
    if (body[key] !== undefined) {
      sets.push(`${key} = ?`)
      vals.push(body[key])
    }
  }
  if (body.isActive !== undefined) {
    sets.push('isActive = ?')
    vals.push(body.isActive ? 1 : 0)
  }
  if (sets.length === 0) return { store }

  vals.push(Date.now(), id)
  getDb()
    .prepare(`UPDATE stores SET ${sets.join(', ')}, updatedAt = ? WHERE id = ?`)
    .run(...vals)

  const updated = getStore(id)!
  return {
    store: {
      id: updated.id,
      name: updated.name,
      slug: updated.slug,
      timezone: updated.timezone,
      currency: updated.currency,
      isActive: updated.isActive,
    },
  }
})
