// POST /api/admin/layouts/migrate — backfill pageType on legacy layout rows.
import { migrateLayoutsToPageType } from '../../../utils/db.ts'
import { handle } from '../../../utils/handle.ts'

export default defineEventHandler(
  handle(() => {
    return migrateLayoutsToPageType()
  }),
)
