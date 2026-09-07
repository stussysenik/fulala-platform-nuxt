// GET /api/settings/business-info — fiscal entity data for receipts.
import { getCustomerInfo } from '../../utils/db.ts'

export default defineEventHandler(() => {
  return getCustomerInfo()
})
