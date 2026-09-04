// POST /api/admin/displays/toggle — flip a screen's display-active flag.
// Body: { slug: string, active: boolean }. No deployment — the TV page reads
// this setting on each poll, so the change is live in seconds.
import { readBody } from 'h3'
import { getTvScreen, setDisplayActive } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const body = (await readBody(event)) as { slug?: string; active?: boolean }
    if (!body.slug) throw createError({ statusCode: 422, message: 'slug required' })
    const existing = getTvScreen(body.slug)
    if (!existing) throw createError({ statusCode: 404, message: 'screen not found' })
    setDisplayActive(body.slug, body.active ?? true)
    return { ok: true, slug: body.slug, active: body.active ?? true }
  }),
)
