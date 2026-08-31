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
  DROP TABLE IF EXISTS ledger_head;
  DROP TABLE IF EXISTS orders;
  DROP TABLE IF EXISTS print_jobs;
  DROP TABLE IF EXISTS order_counters;
  DROP TABLE IF EXISTS table_sessions;
  DROP TABLE IF EXISTS qr_codes;
  DROP TABLE IF EXISTS dining_tables;
  DROP TABLE IF EXISTS floor_plans;
  DROP TABLE IF EXISTS login_attempts;
  DROP TABLE IF EXISTS sessions;
  DROP TABLE IF EXISTS users;
  DROP TABLE IF EXISTS menu_items;
  DROP TABLE IF EXISTS categories;
  DROP TABLE IF EXISTS game_profiles;
`);

closeDb();
console.log("✓ Database reset. Run `pnpm db:seed` to populate.");
