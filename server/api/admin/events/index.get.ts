// GET /api/admin/events — all event data for the 3-tab page: packages,
// catering menus, school meals, and the full menu (feeds every dish picker).
import {
  listCateringMenus,
  listEventPackages,
  listMenuByCategory,
  listSchoolMeals,
} from '../../../utils/db.ts'

export default defineEventHandler(() => {
  return {
    packages: listEventPackages(),
    catering: listCateringMenus(),
    schools: listSchoolMeals(),
    menu: listMenuByCategory(),
  }
})
