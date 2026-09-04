// POST /api/admin/layouts — create a new layout for a page type.

import type { LayoutPageType, LayoutType } from '../../../utils/db.ts'
import { createLayout } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

const VALID_TYPES: LayoutType[] = [
  'standard-list',
  'dim-sum-grid',
  'card-grid',
  'traditional-chinese',
]

export default defineEventHandler(
  handle(async event => {
    const body = await readBody(event)
    const pageType = (body?.pageType === 'order' ? 'order' : 'display') as LayoutPageType
    const layoutType = (
      VALID_TYPES.includes(body?.layoutType) ? body.layoutType : 'standard-list'
    ) as LayoutType
    return createLayout(pageType, layoutType)
  }),
)
