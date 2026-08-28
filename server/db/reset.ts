// ============================================================================
// Reset the database — wipe all data, re-apply schema.
// Run with: pnpm db:reset
// ============================================================================

import { getDb, closeDb } from "../utils/db.ts";

const db = getDb();
db.exec(`
  DROP TABLE IF EXISTS order_lines;
  DROP TABLE IF EXISTS payments;
  DROP TABLE IF EXISTS order_ledger;
  DROP TABLE IF EXISTS orders;
  DROP TABLE IF EXISTS menu_items;
  DROP TABLE IF EXISTS categories;
  DROP TABLE IF EXISTS game_profiles;
  DROP TABLE IF EXISTS staff;
  DROP TABLE IF EXISTS reservations;
  DROP TABLE IF EXISTS customers;
`);

closeDb();
console.log("✓ Database reset. Run `pnpm db:seed` to populate.");
