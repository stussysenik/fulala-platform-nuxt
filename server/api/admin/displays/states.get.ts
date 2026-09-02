// GET /api/admin/displays/states — bulk read display-active flags + canvas published
// status for every screen. Powers the visual builder dashboard at once.
import { listTvScreens, getDisplayStates, getCanvasDoc } from "../../../utils/db.ts";

export default defineEventHandler(() => {
  const screens = listTvScreens();
  const slugs = screens.map((s) => s.slug);
  const states = getDisplayStates(slugs);
  const screensWithState = screens.map((s) => {
    const canvas = getCanvasDoc(s.slug);
    return {
      ...s,
      displayActive: states[s.slug] ?? true,
      hasCanvas: !!canvas,
      published: canvas?.published ?? false,
    };
  });
  return { screens: screensWithState };
});
