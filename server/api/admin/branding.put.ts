import { getWhiteLabelSettings, updateWhiteLabelSettings } from "~/server/utils/db.ts";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  // Merge with existing to prevent partial overwrites
  const existing = getWhiteLabelSettings();
  const merged = { ...existing, ...body };
  updateWhiteLabelSettings(merged);
  return merged;
});
