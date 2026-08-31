// PUT /api/canvas/:slug — save a draft canvas doc (published flag unchanged).
import { readBody } from "h3";
import { saveCanvasDoc } from "../../utils/db.ts";

export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, "slug") ?? "";
  const body = await readBody(event);
  if (!body || typeof body !== "object" || !("doc" in body)) {
    throw createError({ statusCode: 400, message: "body.doc (CanvasDoc) required" });
  }
  saveCanvasDoc(slug, body.doc);
  return { ok: true, slug };
});
