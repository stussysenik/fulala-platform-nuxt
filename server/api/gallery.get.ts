// GET /api/gallery — list gallery images + categories (public).
import { getGalleryCategories, listGalleryImages } from '../utils/db.ts'

export default defineEventHandler(() => {
  return { images: listGalleryImages(), categories: getGalleryCategories() }
})
