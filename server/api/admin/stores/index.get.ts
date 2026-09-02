// List all active stores (for store switcher).
import { listStores } from "~/server/utils/db.ts";

export default defineEventHandler(() => {
  const stores = listStores(true);
  return {
    stores: stores.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      timezone: s.timezone,
      currency: s.currency,
      isActive: s.isActive,
      settings: JSON.parse(s.settings || "{}"),
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    })),
  };
});
