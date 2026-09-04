// GET /api/admin/displays — list TV screens + menu categories (staff-only).
import { listCategories, listTvScreens } from '../../../utils/db.ts'

export default defineEventHandler(() => {
  return { screens: listTvScreens(), categories: listCategories() }
})
