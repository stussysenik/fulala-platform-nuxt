// GET /api/tv/accent — holiday accent colour for the TV signage surface. The
// reference swaps --color-accent per enabled holiday; the port models one
// settings key (tv.holidayAccent) holding a hex string. Empty → default accent.
import { getSetting } from "../../utils/db.ts";

export default defineEventHandler(() => {
  const accent = getSetting("tv.holidayAccent");
  return { accent: accent && accent.length > 0 ? accent : "" };
});
