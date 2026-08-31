// ============================================================================
// Seed the database with sample menu data.
// Run with: pnpm db:seed
// ============================================================================

import { getDb, closeDb } from "../utils/db.ts";
import { hashPassword } from "../utils/auth.ts";
import { TEMPLATES } from "~/utils/canvas/templates.ts";

export function seedCoreData(): void {
  const now = Date.now();

  const categories = [
    { id: "cat-dimsum", name: "dim-sum", displayName: "Dim Sum", displayNameLocal: "Dim Sum", sortOrder: 1, isActive: 1 },
    { id: "cat-dumplings", name: "dumplings", displayName: "Dumplings", displayNameLocal: "Knedlíčky", sortOrder: 2, isActive: 1 },
    { id: "cat-noodles", name: "noodles", displayName: "Noodles", displayNameLocal: "Nudle", sortOrder: 3, isActive: 1 },
    { id: "cat-buns", name: "buns", displayName: "Buns", displayNameLocal: "Baotsy", sortOrder: 4, isActive: 1 },
    { id: "cat-sides", name: "sides", displayName: "Sides", displayNameLocal: "Přílohy", sortOrder: 5, isActive: 1 },
    { id: "cat-drinks", name: "drinks", displayName: "Drinks", displayNameLocal: "Nápoje", sortOrder: 6, isActive: 1 },
  ];

  // Food photography — copied from the reference web-menu (apps/web-menu/static/images/menu).
  // Named by their original storage ID; mapped to the dish they depict.
  const FOOD_IMAGES: Record<string, string> = {
    "item-1": "/food/0684_MQ.webp",   // Har Gow — translucent shrimp dumpling
    "item-2": "/food/0625_MQ.webp",   // Siu Mai — open-topped pork & shrimp
    "item-4": "/food/0560_MQ.webp",   // Pork Dumplings — pan-fried, golden
    "item-5": "/food/0759_MQ.webp",   // Veggie Dumplings — mushroom & cabbage
    "item-6": "/food/0642_MQ.webp",   // Chicken Dumplings — ginger chicken
    "item-7": "/food/0659_MQ.webp",   // Beef Noodle Soup — rich broth, beef
    "item-8": "/food/0723_MQ.webp",   // Dan Dan Noodles — spicy Sichuan
    "item-9": "/food/0579_MQ.webp",   // Vegetable Lo Mein — stir-fried noodles
    "item-10": "/food/0697_MQ.webp",  // Gua Bao — braised pork belly bun
    "item-12": "/food/0704_MQ.webp",  // Spring Rolls — crispy, golden
    "item-14": "/food/0622_MQ.webp",  // Kimchi — fermented cabbage
    "item-16": "/food/0779_MQ.webp",  // Thai Iced Tea — sweet, orange
    "item-17": "/food/0795_MQ.webp",  // Bubble Tea — milk tea, tapioca
  };

  const items = [
    // Dim Sum
    { id: "item-1", name: "Har Gow", description: "Classic shrimp dumpling, translucent wrapper", price: 120, categoryId: "cat-dimsum", isAvailable: 1, sortOrder: 1, signatureEmoji: "🦐", nameLocal: "Krevety", nameChinese: "蝦餃", isFeatured: 1, dietaryTags: JSON.stringify(["contains-seafood"]), imageUrl: FOOD_IMAGES["item-1"] },
    { id: "item-2", name: "Siu Mai", description: "Open-topped pork & shrimp dumpling", price: 110, categoryId: "cat-dimsum", isAvailable: 1, sortOrder: 2, signatureEmoji: "🐖", nameLocal: "Vepřové", nameChinese: "燒賣", dietaryTags: JSON.stringify(["contains-pork"]), imageUrl: FOOD_IMAGES["item-2"] },
    { id: "item-3", name: "Char Siu Bao", description: "BBQ pork steamed bun", price: 95, categoryId: "cat-dimsum", isAvailable: 1, sortOrder: 3, signatureEmoji: "🐖", nameLocal: "BBQ vepřové", nameChinese: "叉燒包", dietaryTags: JSON.stringify(["contains-pork"]), imageUrl: null },
    // Dumplings
    { id: "item-4", name: "Pork Dumplings", description: "Pan-fried pork dumplings, 6 pieces", price: 140, categoryId: "cat-dumplings", isAvailable: 1, sortOrder: 1, signatureEmoji: "🥟", nameLocal: "Vepřové knedlíčky", nameChinese: "鍋貼", isFeatured: 1, dietaryTags: JSON.stringify(["contains-pork"]), imageUrl: FOOD_IMAGES["item-4"] },
    { id: "item-5", name: "Veggie Dumplings", description: "Mushroom & cabbage dumplings, 6 pieces", price: 120, categoryId: "cat-dumplings", isAvailable: 1, sortOrder: 2, signatureEmoji: "🥬", nameLocal: "Zeleninové", nameChinese: "素餃", dietaryTags: JSON.stringify(["vegetarian"]), imageUrl: FOOD_IMAGES["item-5"] },
    { id: "item-6", name: "Chicken Dumplings", description: "Ginger chicken dumplings, 6 pieces", price: 130, categoryId: "cat-dumplings", isAvailable: 1, sortOrder: 3, signatureEmoji: "🐔", nameLocal: "Kuřecí", nameChinese: "雞肉餃", dietaryTags: JSON.stringify(["contains-chicken"]), imageUrl: FOOD_IMAGES["item-6"] },
    // Noodles
    { id: "item-7", name: "Beef Noodle Soup", description: "Rich bone broth, braised beef, hand-pulled noodles. Choose your broth, noodle type & spice level.", price: 180, categoryId: "cat-noodles", isAvailable: 1, sortOrder: 1, signatureEmoji: "🐂", nameLocal: "Hovězí nudle", nameChinese: "牛肉麵", isFeatured: 1, dietaryTags: JSON.stringify(["contains-beef"]), imageUrl: FOOD_IMAGES["item-7"], optionGroups: JSON.stringify([
      { key: "broth", label: "Broth", values: ["Bone broth", "Clear broth", "Coconut broth", "Spicy broth", "Tomato broth"], required: true },
      { key: "noodle", label: "Noodle type", values: ["Hand-pulled", "Egg noodles", "Rice noodles", "Flat noodles", "Thin noodles"], required: true },
      { key: "spice", label: "Spice level", values: ["Mild", "Medium spicy", "Hot", "Extra hot"], required: false },
    ]) },
    { id: "item-8", name: "Dan Dan Noodles", description: "Spicy Sichuan sesame noodles with minced pork", price: 150, categoryId: "cat-noodles", isAvailable: 1, sortOrder: 2, signatureEmoji: "🌶️", nameLocal: "Pálivé nudle", nameChinese: "擔擔麵", dietaryTags: JSON.stringify(["contains-pork"]), imageUrl: FOOD_IMAGES["item-8"], optionGroups: JSON.stringify([
      { key: "spice", label: "Spice level", values: ["Mild", "Medium spicy", "Hot", "Extra hot"], required: true },
      { key: "noodle", label: "Noodle type", values: ["Egg noodles", "Rice noodles", "Flat noodles"], required: false },
    ]) },
    { id: "item-9", name: "Vegetable Lo Mein", description: "Stir-fried egg noodles with seasonal vegetables", price: 130, categoryId: "cat-noodles", isAvailable: 1, sortOrder: 3, signatureEmoji: "🥬", nameLocal: "Zeleninové nudle", nameChinese: "蔬菜炒麵", dietaryTags: JSON.stringify(["vegetarian"]), imageUrl: FOOD_IMAGES["item-9"], optionGroups: JSON.stringify([
      { key: "noodle", label: "Noodle type", values: ["Egg noodles", "Rice noodles", "Flat noodles"], required: true },
      { key: "crisp", label: "Vegetable style", values: ["Light crisp", "Extra crispy"], required: false },
    ]) },
    // Buns
    { id: "item-10", name: "Gua Bao", description: "Taiwanese braised pork belly bun with pickled mustard greens", price: 120, categoryId: "cat-buns", isAvailable: 1, sortOrder: 1, signatureEmoji: "🐖", nameLocal: "Tchaj-wan", nameChinese: "割包", dietaryTags: JSON.stringify(["contains-pork"]), imageUrl: FOOD_IMAGES["item-10"] },
    { id: "item-11", name: "Chicken Bao", description: "Steamed bun with hoisin chicken & cucumber", price: 110, categoryId: "cat-buns", isAvailable: 1, sortOrder: 2, signatureEmoji: "🐔", nameLocal: "Kuřecí bao", nameChinese: "雞肉包", dietaryTags: JSON.stringify(["contains-chicken"]), imageUrl: null },
    // Sides
    { id: "item-12", name: "Spring Rolls", description: "Crispy vegetable spring rolls, 4 pieces, sweet chili dip", price: 80, categoryId: "cat-sides", isAvailable: 1, sortOrder: 1, signatureEmoji: "🥢", nameLocal: "Jarní rolky", nameChinese: "春捲", dietaryTags: JSON.stringify(["vegetarian"]), imageUrl: FOOD_IMAGES["item-12"] },
    { id: "item-13", name: "Edamame", description: "Steamed soybeans with sea salt", price: 60, categoryId: "cat-sides", isAvailable: 1, sortOrder: 2, signatureEmoji: "🫛", nameLocal: "Edamame", nameChinese: "毛豆", dietaryTags: JSON.stringify(["vegan", "gluten-free"]), imageUrl: null },
    { id: "item-14", name: "Kimchi", description: "Fermented Korean cabbage, spicy", price: 50, categoryId: "cat-sides", isAvailable: 1, sortOrder: 3, signatureEmoji: "🥬", nameLocal: "Kimchi", nameChinese: "辛奇", dietaryTags: JSON.stringify(["vegan", "gluten-free"]), imageUrl: FOOD_IMAGES["item-14"] },
    // Drinks
    { id: "item-15", name: "Jasmine Tea", description: "Hot jasmine green tea", price: 45, categoryId: "cat-drinks", isAvailable: 1, sortOrder: 1, signatureEmoji: "🍵", nameLocal: "Jasmínový čaj", nameChinese: "茉莉花茶", dietaryTags: JSON.stringify(["vegan", "gluten-free"]), imageUrl: null },
    { id: "item-16", name: "Thai Iced Tea", description: "Sweet Thai tea with condensed milk, served iced", price: 65, categoryId: "cat-drinks", isAvailable: 1, sortOrder: 2, signatureEmoji: "🧋", nameLocal: "Thajský ledový čaj", nameChinese: "泰式冰茶", dietaryTags: JSON.stringify(["vegetarian"]), imageUrl: FOOD_IMAGES["item-16"] },
    { id: "item-17", name: "Bubble Tea", description: "Classic milk tea with tapioca pearls", price: 75, categoryId: "cat-drinks", isAvailable: 1, sortOrder: 3, signatureEmoji: "🧋", nameLocal: "Bubble tea", nameChinese: "珍珠奶茶", dietaryTags: JSON.stringify(["vegetarian"]), imageUrl: FOOD_IMAGES["item-17"] },
  ];

  const db = getDb();

  // Clear existing data — disable FKs so the wipe order doesn't matter.
  db.exec("PRAGMA foreign_keys = OFF");
  db.exec(`
  DELETE FROM order_ledger; DELETE FROM payments; DELETE FROM order_lines;
  DELETE FROM orders; DELETE FROM sessions; DELETE FROM login_attempts;
  DELETE FROM users; DELETE FROM game_profiles; DELETE FROM menu_items;
  DELETE FROM categories; DELETE FROM gallery_images; DELETE FROM display_sections;
  DELETE FROM tv_screens; DELETE FROM qr_codes; DELETE FROM table_sessions;
  DELETE FROM dining_tables; DELETE FROM floor_plans; DELETE FROM reservations;
  DELETE FROM order_counters; DELETE FROM print_jobs; DELETE FROM ledger_head;
  DELETE FROM settings; DELETE FROM canvas_docs;
`);
  db.exec("PRAGMA foreign_keys = ON");

  // --- users seed ----------------------------------------------------------
  // Test staff accounts. Password for all: fulala123.
  const userStmt = db.prepare(
    `INSERT INTO users (id, email, name, passwordHash, role, isActive, createdAt, updatedAt)
     VALUES (@id, @email, @name, @passwordHash, @role, @isActive, @createdAt, @updatedAt)`,
  );
  const users = [
    { id: "u-admin", email: "admin@fulala.cz", name: "Admin", role: "owner", password: "admin123" },
    { id: "u-owner", email: "owner@fulala.local", name: "Owner", role: "owner", password: "fulala123" },
    { id: "u-mgr", email: "mgr@fulala.local", name: "Manager", role: "manager", password: "fulala123" },
    { id: "u-waiter", email: "waiter@fulala.local", name: "Waiter", role: "waiter", password: "fulala123" },
    { id: "u-kitchen", email: "kitchen@fulala.local", name: "Kitchen", role: "kitchen", password: "fulala123" },
  ];
  for (const u of users) userStmt.run({ id: u.id, email: u.email, name: u.name, passwordHash: hashPassword(u.password), role: u.role, isActive: 1, createdAt: now, updatedAt: now });

  // Insert categories
  const catStmt = db.prepare(
    "INSERT INTO categories (id, name, displayName, displayNameLocal, sortOrder, isActive) VALUES (@id, @name, @displayName, @displayNameLocal, @sortOrder, @isActive)"
  );
  for (const c of categories) catStmt.run(c);

  // Insert items
  const itemStmt = db.prepare(
    `INSERT INTO menu_items (id, name, description, price, categoryId, isAvailable, sortOrder, signatureEmoji, nameLocal, nameChinese, isFeatured, dietaryTags, imageUrl, optionGroups, createdAt, updatedAt)
     VALUES (@id, @name, @description, @price, @categoryId, @isAvailable, @sortOrder, @signatureEmoji, @nameLocal, @nameChinese, @isFeatured, @dietaryTags, @imageUrl, @optionGroups, @createdAt, @updatedAt)`
  );
  for (const it of items) itemStmt.run({ ...it, nameChinese: it.nameChinese ?? null, optionGroups: it.optionGroups ?? null, createdAt: now, updatedAt: now });

  // --- gallery seed --------------------------------------------------------
  const galleryImages = [
    { id: "g-1", title: "Har Gow", category: "food", url: "/food/0684_MQ.webp", sortOrder: 1 },
    { id: "g-2", title: "Siu Mai", category: "food", url: "/food/0625_MQ.webp", sortOrder: 2 },
    { id: "g-3", title: "Pork Dumplings", category: "food", url: "/food/0560_MQ.webp", sortOrder: 3 },
    { id: "g-4", title: "Beef Noodle Soup", category: "food", url: "/food/0659_MQ.webp", sortOrder: 4 },
    { id: "g-5", title: "Dan Dan Noodles", category: "food", url: "/food/0723_MQ.webp", sortOrder: 5 },
    { id: "g-6", title: "Spring Rolls", category: "food", url: "/food/0704_MQ.webp", sortOrder: 6 },
    { id: "g-7", title: "Dining Room", category: "interior", url: "/food/0579_MQ.webp", sortOrder: 7 },
    { id: "g-8", title: "Open Kitchen", category: "interior", url: "/food/0622_MQ.webp", sortOrder: 8 },
    { id: "g-9", title: "The Team", category: "team", url: "/food/0642_MQ.webp", sortOrder: 9 },
    { id: "g-10", title: "Bubble Tea", category: "drinks", url: "/food/0795_MQ.webp", sortOrder: 10 },
    { id: "g-11", title: "Thai Iced Tea", category: "drinks", url: "/food/0779_MQ.webp", sortOrder: 11 },
    { id: "g-12", title: "Gua Bao", category: "food", url: "/food/0697_MQ.webp", sortOrder: 12 },
  ];
  const galStmt = db.prepare(
    "INSERT INTO gallery_images (id, title, category, url, sortOrder, createdAt) VALUES (@id, @title, @category, @url, @sortOrder, @createdAt)"
  );
  for (const g of galleryImages) galStmt.run({ ...g, createdAt: now });

  // --- TV screens seed -----------------------------------------------------
  const tvScreens = [
    { slug: "tv-dumplings", title: "Dumplings", subtitle: "Handmade daily", defaultCategory: "dumplings", isTvScreen: 1, archived: 0 },
    { slug: "tv-noodles", title: "Noodles", subtitle: "Hand-pulled", defaultCategory: "noodles", isTvScreen: 1, archived: 0 },
    { slug: "tv-info", title: "Specials", subtitle: "Today's picks", defaultCategory: "dim-sum", isTvScreen: 1, archived: 0 },
  ];
  const tvStmt = db.prepare(
    "INSERT INTO tv_screens (slug, title, subtitle, defaultCategory, isTvScreen, archived, createdAt) VALUES (@slug, @title, @subtitle, @defaultCategory, @isTvScreen, @archived, @createdAt)"
  );
  for (const s of tvScreens) tvStmt.run({ ...s, createdAt: now });

  // --- display sections seed (one menu-category section per screen) ---------
  const dispStmt = db.prepare(
    "INSERT INTO display_sections (id, slug, sortOrder, config) VALUES (@id, @slug, @sortOrder, @config)"
  );
  for (const s of tvScreens) {
    dispStmt.run({ id: `${s.slug}-sec-1`, slug: s.slug, sortOrder: 1,
      config: JSON.stringify({ type: "menu-category", title: s.title, category: s.defaultCategory }) });
  }

  // --- canvas docs seed (one published live canvas for tv-noodles) --------
  function seedCanvasSlug(): string {
    const t = TEMPLATES.find((x) => x.id === "list-menu") ?? TEMPLATES[0];
    const doc = t.build("tv-noodles");
    doc.slug = "tv-noodles";
    doc.name = "Noodles — live canvas";
    const grid = doc.nodes.find((n) => n.type === "foodGrid");
    if (grid && grid.type === "foodGrid") grid.categoryName = "noodles";
    return JSON.stringify(doc);
  }
  db.prepare(
    "INSERT INTO canvas_docs (slug, doc, published, updatedAt) VALUES (@slug, @doc, @published, @updatedAt)"
  ).run({ slug: "tv-noodles", doc: seedCanvasSlug(), published: 1, updatedAt: now });

  // --- floor plans + dining tables + QR codes seed -----------------------
  const floorStmt = db.prepare(
    "INSERT INTO floor_plans (id, name, level, sortOrder, isActive, createdAt) VALUES (@id, @name, @level, @sortOrder, @isActive, @createdAt)"
  );
  const floors = [
    { id: "floor-main", name: "Main Hall", level: "1", sortOrder: 1, isActive: 1 },
    { id: "floor-patio", name: "Patio", level: "1", sortOrder: 2, isActive: 1 },
  ];
  for (const f of floors) floorStmt.run({ ...f, createdAt: now });

  const tableStmt = db.prepare(
    `INSERT INTO dining_tables (id, floorId, label, seats, status, posX, posY, sortOrder, isActive, createdAt)
     VALUES (@id, @floorId, @label, @seats, @status, @posX, @posY, @sortOrder, @isActive, @createdAt)`
  );
  const tables = [
    { id: "table-1", floorId: "floor-main", label: "1", seats: 2, posX: 1, posY: 1, sortOrder: 1 },
    { id: "table-2", floorId: "floor-main", label: "2", seats: 4, posX: 2, posY: 1, sortOrder: 2 },
    { id: "table-3", floorId: "floor-main", label: "3", seats: 4, posX: 3, posY: 1, sortOrder: 3 },
    { id: "table-4", floorId: "floor-patio", label: "P1", seats: 6, posX: 1, posY: 2, sortOrder: 4 },
  ];
  for (const t of tables) tableStmt.run({ ...t, status: "free", isActive: 1, createdAt: now });

  // Provision one active QR code per table (real token -> /t/<token>).
  const qrStmt = db.prepare(
    `INSERT INTO qr_codes (id, tableId, token, url, isActive, createdAt, rotatedAt)
     VALUES (@id, @tableId, @token, @url, @isActive, @createdAt, @rotatedAt)`
  );
  let qrCount = 0;
  for (const t of tables) {
    const token = crypto.randomUUID().replace(/-/g, "").slice(0, 24);
    qrStmt.run({ id: `qr-${t.id}`, tableId: t.id, token, url: `/t/${token}`, isActive: 1, createdAt: now, rotatedAt: null });
    qrCount++;
  }

  console.log(`✓ Seeded ${users.length} users, ${categories.length} categories, ${items.length} items, ${galleryImages.length} gallery images, ${tvScreens.length} TV screens, ${tables.length} tables, ${qrCount} QR codes`);
}

// CLI entry point — runs when executed directly (pnpm db:seed).
if (import.meta.url === `file://${process.argv[1]}`) {
  seedCoreData();
  closeDb();
}
