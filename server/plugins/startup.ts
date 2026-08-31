// ============================================================================
// Nitro startup plugin — seeds default data that must exist for the app to
// function. Idempotent: every initializer guards against double-seeding, so
// this is safe to run on every boot.
// ============================================================================
import { initializeDefaultLayouts, getDb } from "../utils/db.ts";
import type { LayoutPageType } from "../utils/db.ts";
import { seedCoreData } from "../db/seed.ts";

export default defineNitroPlugin(() => {
  // On serverless (Vercel) the DB lives in /tmp and starts empty on each cold
  // start — detect an empty database and seed core data so the app functions.
  const db = getDb();
  const catCount = (db.prepare("SELECT COUNT(*) AS n FROM categories").get() as { n: number }).n;
  if (catCount === 0) {
    console.log("[startup] empty database — seeding core data");
    seedCoreData();
  }

  const pageTypes: LayoutPageType[] = ["display", "order"];
  let total = 0;
  for (const pt of pageTypes) {
    const { created } = initializeDefaultLayouts(pt);
    total += created;
  }
  if (total > 0) console.log(`[startup] seeded ${total} default layouts`);
});
