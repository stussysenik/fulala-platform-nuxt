// POST /api/canvas/:slug/publish — publish (or unpublish) a doc to the TV.
// Body: { publish: boolean }. Publishing does not re-write the doc; it only
// flips the live flag, so the TV swaps to the canvas renderer.
import { readBody } from "h3";
import { publishCanvasDoc } from "../../../utils/db.ts";

export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, "slug") ?? "";
  const body = await readBody(event);
  const publish = body && typeof body === "object" && "publish" in body ? Boolean(body.publish) : true;
  publishCanvasDoc(slug, publish);
  return { ok: true, slug, published: publish };
});
