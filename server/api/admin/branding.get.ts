import { getWhiteLabelSettings } from "~/server/utils/db.ts";

export default defineEventHandler(() => {
  return getWhiteLabelSettings();
});
