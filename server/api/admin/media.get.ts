// GET /api/admin/media — list all managed image assets (staff-only).
import { listGalleryImages } from "../../utils/db.ts";

export default defineEventHandler(() => listGalleryImages());
