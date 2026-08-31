// GET /api/canvas/:slug — load the saved canvas doc (draft or published). Public:
// the TV reads the *published* doc; the editor reads whatever is saved.
import { getCanvasDoc } from "../../utils/db.ts";

export default defineEventHandler((event) => {
  const slug = getRouterParam(event, "slug") ?? "";
  const row = getCanvasDoc(slug);
  if (!row) return { slug, doc: null, published: false, updatedAt: null };
  return { slug, doc: JSON.parse(row.doc), published: row.published, updatedAt: row.updatedAt };
});
