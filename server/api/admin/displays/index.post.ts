// POST /api/admin/displays — register a new TV screen + seed a draft section.
import {
  getDisplaySections,
  saveDisplaySections,
  type TvScreen,
  upsertTvScreen,
} from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const body = (await readBody(event)) as {
      slug?: string
      title?: string
      subtitle?: string | null
      defaultCategory?: string | null
    }
    if (!body.slug || !body.title)
      throw createError({ statusCode: 422, message: 'slug and title required' })
    const screen: TvScreen = {
      slug: body.slug,
      title: body.title,
      subtitle: body.subtitle ?? null,
      defaultCategory: body.defaultCategory ?? null,
      isTvScreen: true,
      archived: false,
      createdAt: Date.now(),
    }
    upsertTvScreen(screen)
    // Seed a draft menu-category section if none exist.
    if (getDisplaySections(body.slug).length === 0 && body.defaultCategory) {
      saveDisplaySections(body.slug, [
        {
          id: `${body.slug}-sec-1`,
          slug: body.slug,
          sortOrder: 1,
          config: { type: 'menu-category', title: body.title, category: body.defaultCategory },
        },
      ])
    }
    return { ok: true, slug: body.slug }
  }),
)
