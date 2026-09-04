// POST /api/admin/layouts/init — seed default layouts for a page type (idempotent).

import type { LayoutPageType } from '../../../utils/db.ts'
import { initializeDefaultLayouts } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const body = await readBody(event)
    const pageType = (body?.pageType === 'order' ? 'order' : 'display') as LayoutPageType
    return initializeDefaultLayouts(pageType)
  }),
)
