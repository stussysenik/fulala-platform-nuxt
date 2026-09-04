// PUT /api/admin/displays/:slug/sections — save section composition (staff-only).
import { saveDisplaySections } from '../../../../utils/db.ts'
import { handle } from '../../../../utils/handle.ts'

interface Section {
  id: string
  slug: string
  sortOrder: number
  config: Record<string, unknown>
}

export default defineEventHandler(
  handle(async event => {
    const slug = getRouterParam(event, 'slug') ?? ''
    const body = (await readBody(event)) as Section[]
    if (!Array.isArray(body)) throw createError({ statusCode: 422, message: 'expected array' })
    saveDisplaySections(
      slug,
      body.map((s, i) => ({ ...s, slug, sortOrder: i + 1 })),
    )
    return { ok: true }
  }),
)
