// GET /api/tv/:slug — screen metadata + composed sections + menu items (public).
// Also surfaces the published canvas doc (if any) so the TV can swap to the
// live-canvas render, and the per-screen display-active flag for standby mode.
import { getTvScreen, getDisplaySections, listMenuByCategory, getCanvasDoc, getSetting } from "../../utils/db.ts";

export default defineEventHandler((event) => {
  const slug = getRouterParam(event, "slug") ?? "";
  const screen = getTvScreen(slug);
  if (!screen) throw createError({ statusCode: 404, message: "screen not found" });
  const sections = getDisplaySections(slug);
  // Resolve menu-category sections against the live menu.
  const menu = listMenuByCategory();
  const resolved = sections.map((s) => {
    if (s.config.type === "menu-category") {
      const cat = menu.find((c) => c.category.name === s.config.category);
      return { ...s, items: cat?.items ?? [] };
    }
    return { ...s, items: [] };
  });

  // Live canvas: only the PUBLISHED doc is rendered on the TV.
  const canvasRow = getCanvasDoc(slug);
  const liveDoc = canvasRow?.published ? JSON.parse(canvasRow.doc) : null;

  // Display master switch (standby mode). Per-screen key, defaults to active.
  const displayActive = (getSetting(`display.active.${slug}`) ?? "1") !== "0";

  return { screen, sections: resolved, liveDoc, displayActive };
});
