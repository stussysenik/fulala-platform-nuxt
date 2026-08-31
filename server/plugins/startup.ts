// ============================================================================
// Nitro startup plugin — seeds default data that must exist for the app to
// function. Idempotent: every initializer guards against double-seeding, so
// this is safe to run on every boot.
// ============================================================================
import { initializeDefaultLayouts } from "../utils/db.ts";
import type { LayoutPageType } from "../utils/db.ts";

export default defineNitroPlugin(() => {
  const pageTypes: LayoutPageType[] = ["display", "order"];
  let total = 0;
  for (const pt of pageTypes) {
    const { created } = initializeDefaultLayouts(pt);
    total += created;
  }
  if (total > 0) console.log(`[startup] seeded ${total} default layouts`);
});
