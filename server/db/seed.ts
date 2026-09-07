// ============================================================================
// Seed the database with live menu data from menu.fulala.cz (Convex backend).
// Run with: pnpm db:seed
// ============================================================================

import { getDb, closeDb, ensureDefaultStore } from "../utils/db.ts";
import { hashPassword } from "../utils/auth.ts";
import { TEMPLATES } from "~/utils/canvas/templates.ts";
import { defaultDoc, createNode } from "~/utils/canvas/document.ts";
import { SEED_CATEGORIES, SEED_MENU_ITEMS } from "./full-menu.ts";

export function seedCoreData(): void {
  const now = Date.now();

  // ── Default store (multi-store foundation) ──────────────────────────────
  ensureDefaultStore();

  // ── Categories (from full production menu) ───────────────────────────
  const categories = SEED_CATEGORIES.map(c => ({ ...c, isActive: 1 }))

  // ── Menu items (full production menu — 60+ items with departments) ──
  const items = SEED_MENU_ITEMS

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
    "INSERT INTO categories (id, name, displayName, displayNameLocal, subtitle, sortOrder, isActive) VALUES (@id, @name, @displayName, @displayNameLocal, @subtitle, @sortOrder, @isActive)"
  );
  for (const c of categories) catStmt.run({ ...c, subtitle: c.subtitle ?? null });

  // Insert items
  const itemStmt = db.prepare(
    `INSERT INTO menu_items (id, name, description, price, categoryId, isAvailable, sortOrder, signatureEmoji, nameLocal, nameChinese, nameGerman, isFeatured, dietaryTags, imageUrl, optionGroups, allergens, isSweet, isGlutenFree, quantity, department, itemCode, variants, createdAt, updatedAt)
     VALUES (@id, @name, @description, @price, @categoryId, @isAvailable, @sortOrder, @signatureEmoji, @nameLocal, @nameChinese, @nameGerman, @isFeatured, @dietaryTags, @imageUrl, @optionGroups, @allergens, @isSweet, @isGlutenFree, @quantity, @department, @itemCode, @variants, @createdAt, @updatedAt)`
  );
  for (const it of items) {
    const { code, variants, ...rest } = it
    itemStmt.run({ ...rest, isAvailable: 1, sortOrder: rest.sortOrder ?? 0, description: rest.description ?? null, nameChinese: rest.nameChinese ?? null, nameGerman: rest.nameGerman ?? null, dietaryTags: rest.dietaryTags ? JSON.stringify(rest.dietaryTags) : null, optionGroups: rest.optionGroups ? JSON.stringify(rest.optionGroups) : null, allergens: rest.allergens ? JSON.stringify(rest.allergens) : null, isFeatured: rest.isFeatured ?? 0, isSweet: rest.isSweet ? 1 : 0, isGlutenFree: rest.isGlutenFree ? 1 : 0, quantity: rest.quantity ?? null, department: rest.department ?? 'none', itemCode: code ?? null, variants: variants ? JSON.stringify(variants) : null, createdAt: now, updatedAt: now })
  }

  // --- gallery seed (featured items from live menu) -------------------------
  const galleryImages = [
    { id: "g-1", title: "Shrimp Har Gow", category: "food", url: "/food/kg225xv0rvfxrsqy67hq2h2nr588vekg.webp", sortOrder: 1 },
    { id: "g-2", title: "Pork & Cabbage Dumplings", category: "food", url: "/food/kg28mw3jh58twq18r6kfn2dgk988tads.webp", sortOrder: 2 },
    { id: "g-3", title: "Beef & Onion Dumplings", category: "food", url: "/food/kg2d29y0t9n3epmvh6572n4jxn88vx4z.webp", sortOrder: 3 },
    { id: "g-4", title: "Chicken Dumplings", category: "food", url: "/food/kg2fz83g24dm7wnf9j2k6f4k4n88v54j.webp", sortOrder: 4 },
    { id: "g-5", title: "Beef Brisket Noodles", category: "food", url: "/food/kg26r4yy41ptmx2vs6x6c85gm589aghw.webp", sortOrder: 5 },
    { id: "g-6", title: "Wangza Noodles", category: "food", url: "/food/kg21fbb5rczayqdx8ppwptm7m988kf6j.webp", sortOrder: 6 },
    { id: "g-7", title: "Minced Pork Noodles", category: "food", url: "/food/kg20fmzsn9fhmd6a94bhz2m2bn88tpcy.webp", sortOrder: 7 },
    { id: "g-8", title: "Chicken Pepper Noodles", category: "food", url: "/food/kg252k00kxf58182kftdf2qa5d88txxh.webp", sortOrder: 8 },
    { id: "g-9", title: "Eggplant Noodles", category: "food", url: "/food/kg2adn79299anmphffbqcjcndx88v9gv.webp", sortOrder: 9 },
    { id: "g-10", title: "Herbal Tea", category: "drinks", url: "/food/kg27k88zjhchq3tx1f0f5p03jd89bq8q.webp", sortOrder: 10 },
    { id: "g-11", title: "House Lemonade", category: "drinks", url: "/food/kg2cz9049qg6d59f2p1asvhazh89baqs.webp", sortOrder: 11 },
    { id: "g-12", title: "Coffee", category: "drinks", url: "/food/kg239v8qfvbzrzrf7ketbwwczd89bn2a.webp", sortOrder: 12 },
    { id: "g-13", title: "Tsingtao Beer", category: "drinks", url: "/food/kg293nzqq3hg9jb5235cm0n2nn89b9m6.webp", sortOrder: 13 },
    { id: "g-14", title: "Sweet Bao Custard", category: "food", url: "/food/kg2b475791v8xt5n07n9qw02t188j7st.webp", sortOrder: 14 },
    { id: "g-15", title: "Cantonese Wontons", category: "food", url: "/food/kg22wzmdwshp9kaxcnye5y0qmh88kzst.webp", sortOrder: 15 },
    { id: "g-16", title: "Golden Milk Bao", category: "food", url: "/food/kg2bxn1y6nydynnyenem2cbyex88j9j0.webp", sortOrder: 16 },
  ];
  const galStmt = db.prepare(
    "INSERT INTO gallery_images (id, title, category, url, sortOrder, createdAt) VALUES (@id, @title, @category, @url, @sortOrder, @createdAt)"
  );
  for (const g of galleryImages) galStmt.run({ ...g, createdAt: now });

  // --- TV screens seed -----------------------------------------------------
  // Seasons group screens so the visual builder shows clear separation:
  // evergreen = always-relevant, seasonal = time-limited campaigns.
  const tvScreens = [
    { slug: "tv-info", title: "Welcome · FULALA", subtitle: "Info board · always on", defaultCategory: null, isTvScreen: 1, archived: 0, season: "evergreen" },
    { slug: "tv-dumplings", title: "Steamed Dumplings", subtitle: "Předkrmy · Starters", defaultCategory: "dumplings", isTvScreen: 1, archived: 0, season: "evergreen" },
    { slug: "tv-mains", title: "Main Dishes", subtitle: "Hlavní jídla", defaultCategory: "mains", isTvScreen: 1, archived: 0, season: "evergreen" },
    { slug: "tv-drinks", title: "Drinks & Beverages", subtitle: "Nápoje", defaultCategory: "drinks", isTvScreen: 1, archived: 0, season: "evergreen" },
    { slug: "tv-desserts", title: "Desserts & Snacks", subtitle: "Dezerty · Snacky", defaultCategory: "desserts", isTvScreen: 1, archived: 0, season: "evergreen" },
    { slug: "tv-valentines", title: "Valentine's Special", subtitle: "Den sv. Valentýna", defaultCategory: "dumplings", isTvScreen: 1, archived: 0, season: "valentines" },
  ];
  const tvStmt = db.prepare(
    "INSERT INTO tv_screens (slug, title, subtitle, defaultCategory, isTvScreen, archived, season, createdAt) VALUES (@slug, @title, @subtitle, @defaultCategory, @isTvScreen, @archived, @season, @createdAt)"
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

  // --- canvas docs seed (one published live canvas per screen) ------------
  function buildCanvas(slug: string, categoryName: string, title: string): string {
    const t = TEMPLATES.find((x) => x.id === "list-menu") ?? TEMPLATES[0];
    const doc = t.build(slug);
    doc.slug = slug;
    doc.name = title;
    const grid = doc.nodes.find((n) => n.type === "foodGrid");
    if (grid && grid.type === "foodGrid") grid.categoryName = categoryName;
    return JSON.stringify(doc);
  }
  const canvasStmt = db.prepare(
    "INSERT INTO canvas_docs (slug, doc, published, updatedAt) VALUES (@slug, @doc, @published, @updatedAt)"
  );
  function buildInfoCanvas(slug: string): string {
    const doc = defaultDoc(slug, "tv-portrait");
    doc.name = "Welcome";
    const brand = createNode("text", { id: "brand", h: 160 });
    if (brand.type === "text") { brand.text = "FULALA.CZ"; brand.role = "display"; }
    const welcome = createNode("text", { id: "welcome", h: 120 });
    if (welcome.type === "text") { welcome.text = "Welcome · Vítejte · 欢迎"; welcome.role = "headline"; }
    const sub = createNode("text", { id: "sub", h: 80 });
    if (sub.type === "text") { sub.text = "Scan your table QR to order"; sub.role = "subhead"; }
    doc.nodes = [brand, welcome, sub];
    return JSON.stringify(doc);
  }
  function buildValentinesCanvas(slug: string): string {
    const doc = defaultDoc(slug, "tv-portrait");
    doc.name = "Valentine's";
    doc.theme = { accent: "#e8366d", paper: "#fff0f5" };
    const banner = createNode("banner", { id: "banner", h: 160 });
    if (banner.type === "banner") { banner.text = "♥ Valentine's Day ♥"; banner.variant = "accent"; }
    const title = createNode("text", { id: "title", h: 120 });
    if (title.type === "text") { title.text = "Special Menu"; title.role = "display"; }
    const grid = createNode("foodGrid", { id: "grid", h: 600 });
    if (grid.type === "foodGrid") { grid.categoryName = "dumplings"; grid.showPhotos = true; grid.showPrices = true; }
    doc.nodes = [banner, title, grid];
    return JSON.stringify(doc);
  }
  canvasStmt.run({ slug: "tv-mains", doc: buildCanvas("tv-mains", "mains", "Main Dishes — live canvas"), published: 1, updatedAt: now });
  canvasStmt.run({ slug: "tv-dumplings", doc: buildCanvas("tv-dumplings", "dumplings", "Steamed Dumplings — live canvas"), published: 1, updatedAt: now });
  canvasStmt.run({ slug: "tv-info", doc: buildInfoCanvas("tv-info"), published: 1, updatedAt: now });
  canvasStmt.run({ slug: "tv-valentines", doc: buildValentinesCanvas("tv-valentines"), published: 1, updatedAt: now });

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

  // --- business info (fiscal data for receipts) ----------------------------
  db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(
    'customer_info',
    JSON.stringify({
      name: 'FULALA',
      companyName: 'EURO-CONSUL, s.r.o.',
      address: 'Kostečná 121/3, Staré Město, Praha 1',
      phone: '+420 123 456 789',
      email: 'hello@fulala.cz',
      hours: 'Mon–Sun 11:00–22:00',
      ico: '28167007',
      dic: '',
      vatRegistered: false,
      bankAccount: '',
      footerNote: 'Děkujeme za návštevu! / Thank you for visiting!',
      exchangeRate: 24.2,
    }),
  )

  // --- test orders (blackbox testing: kitchen board, dashboard stats) ----
  const orderStmt = db.prepare(
    `INSERT INTO orders (id, orderType, fulfilment, status, channel, tableToken, dayKey, dailyNumber, customerName, subtotal, tax, total, note, createdBy, createdAt, dueAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const lineStmt = db.prepare(
    `INSERT INTO order_lines (id, orderId, menuItemId, name, unitPrice, quantity, options, note, sortOrder)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  // Look up real QR tokens per table so the area dashboard can link orders → tables → floors.
  const tokensByTable = db.prepare("SELECT tableId, token FROM qr_codes WHERE isActive = 1").all() as { tableId: string; token: string }[];
  const tokenFor = (tableId: string) => tokensByTable.find((r) => r.tableId === tableId)?.token ?? null;
  const testOrders = [
    { id: "ord-1", type: "dine_in", fulfilment: "eat_in", status: "confirmed", tableId: "table-1", customer: "Tereza N.", lines: [{ id: "l-1a", itemId: "m-d1", name: "Har Gow with shrimp", price: 179, qty: 2 }, { id: "l-1b", itemId: "m-h1", name: "Passion Fruit (House-crafted)", price: 89, qty: 1 }], note: "Allergy: shellfish" },
    { id: "ord-2", type: "dine_in", fulfilment: "eat_in", status: "preparing", tableId: "table-2", customer: "Max M.", lines: [{ id: "l-2a", itemId: "m-nu2", name: "Fresh Beef Noodles in House Broth", price: 319, qty: 1 }, { id: "l-2b", itemId: "m-d3", name: "Steamed Beef & Onion Dumplings", price: 209, qty: 1 }] },
    { id: "ord-3", type: "dine_in", fulfilment: "eat_in", status: "ready", tableId: "table-3", customer: "Anna K.", lines: [{ id: "l-3a", itemId: "m-nu1", name: "Fresh Noodles with Minced Pork in Broth", price: 289, qty: 2 }] },
    { id: "ord-4", type: "preorder", fulfilment: "takeaway", status: "pending", tableId: null, customer: "Petr S.", lines: [{ id: "l-4a", itemId: "m-d4", name: "Chicken, Spinach & Corn Dumplings with Cheese", price: 199, qty: 1 }, { id: "l-4b", itemId: "m-a1", name: "Coca-Cola", price: 39, qty: 2 }], note: "Pickup at 12:30" },
    { id: "ord-5", type: "dine_in", fulfilment: "eat_in", status: "served", tableId: "table-4", customer: "Klára V.", lines: [{ id: "l-5a", itemId: "m-nu3", name: "Spicy Chicken Noodles in House Broth", price: 279, qty: 1 }, { id: "l-5b", itemId: "m-a2", name: "Wanglaoji Herbal Drink (310ml)", price: 89, qty: 1 }] },
    { id: "ord-6", type: "dine_in", fulfilment: "eat_in", status: "collected", tableId: "table-1", customer: "Lukáš P.", lines: [{ id: "l-6a", itemId: "m-nu4", name: "Fresh Chongqing Wanza Noodles", price: 309, qty: 1 }, { id: "l-6b", itemId: "m-h8", name: "Chinese Beer (Tsingtao)", price: 79, qty: 2 }] },
    { id: "ord-7", type: "dine_in", fulfilment: "eat_in", status: "served", tableId: "table-2", customer: "Martina K.", lines: [{ id: "l-7a", itemId: "m-d2", name: "Steamed Pork & Chinese Cabbage Dumplings", price: 179, qty: 2 }, { id: "l-7b", itemId: "m-ct1", name: "Black Tea (500ml)", price: 79, qty: 1 }] },
  ];
  for (const o of testOrders) {
    const subtotal = o.lines.reduce((s, l) => s + l.price * l.qty, 0);
    const tax = Math.round(subtotal * 0.15);
    const total = subtotal + tax;
    const created = now - Math.floor(Math.random() * 3600000);
    const tableToken = o.tableId ? tokenFor(o.tableId) : null;
    const dayKey = new Date(created).toISOString().slice(0, 10);
    const dailyNum = testOrders.indexOf(o) + 1;
    orderStmt.run(o.id, o.type, o.fulfilment, o.status, "main", tableToken, dayKey, dailyNum, o.customer, subtotal, tax, total, o.note ?? null, "waiter", created, created + 1800000);
    o.lines.forEach((l, i) => lineStmt.run(l.id, o.id, l.itemId, l.name, l.price, l.qty, "[]", null, i));
  }

  console.log(`✓ Seeded ${users.length} users, ${categories.length} categories, ${items.length} items, ${galleryImages.length} gallery images, ${tvScreens.length} TV screens, ${tables.length} tables, ${qrCount} QR codes, ${testOrders.length} test orders`);

  // --- test reservations (blackbox: reservations page) ----------------------
  const resStmt = db.prepare(
    `INSERT INTO reservations (id, reservationType, guestName, phone, email, partySize, date, timeSlot, endTime, eventType, specialRequests, status, tableId, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const today = new Date().toISOString().split("T")[0];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];
  const testReservations = [
    { id: "res-1", guest: "Familie Müller", phone: "+420 777 111 222", email: "mueller@example.de", size: 4, date: today, slot: "12:00", status: "confirmed", tableId: "table-2" },
    { id: "res-2", guest: "Tereza Nováková", phone: "+420 777 333 444", email: "tereza@cz.eu", size: 2, date: today, slot: "13:00", status: "pending", tableId: null },
    { id: "res-3", guest: "John Smith", phone: "+420 777 555 666", email: "john@uk.co", size: 6, date: tomorrow, slot: "19:00", status: "confirmed", tableId: "table-4" },
  ];
  for (const r of testReservations) {
    resStmt.run(r.id, "table", r.guest, r.phone, r.email, r.size, r.date, r.slot, null, null, null, r.status, r.tableId, now, now);
  }
}

// CLI entry point — runs when executed directly (pnpm db:seed).
if (import.meta.url === `file://${process.argv[1]}`) {
  seedCoreData();
  closeDb();
}
