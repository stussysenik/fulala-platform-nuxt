// GET /api/admin/layouts — all layouts + the active layout per page type.

import { getActiveLayout, listLayouts } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

export default defineEventHandler(
  handle(() => {
    const all = listLayouts()
    return {
      layouts: all,
      activeDisplay: getActiveLayout('display'),
      activeOrder: getActiveLayout('order'),
    }
  }),
)
