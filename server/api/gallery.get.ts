// GET /api/gallery — list gallery images + categories (public).
import { listGalleryImages, getGalleryCategories } from "../utils/db.ts";

export default defineEventHandler(() => {
  return { images: listGalleryImages(), categories: getGalleryCategories() };
});
