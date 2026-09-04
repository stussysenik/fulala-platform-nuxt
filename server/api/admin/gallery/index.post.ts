// POST /api/admin/gallery — add a gallery image (staff-only).
import { insertGalleryImage, listGalleryImages } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const body = (await readBody(event)) as {
      title?: string | null
      category?: string
      url?: string
    }
    if (!body.url) throw createError({ statusCode: 422, message: 'url is required' })
    const maxOrder = listGalleryImages().reduce((m, i) => Math.max(m, i.sortOrder), 0)
    insertGalleryImage({
      id: crypto.randomUUID(),
      title: body.title ?? null,
      category: body.category ?? 'food',
      url: body.url,
      sortOrder: maxOrder + 1,
      createdAt: Date.now(),
    })
    return { ok: true }
  }),
)
