// ============================================================================
// SQLite — connection, schema, repository. Single file, single restaurant.
// ============================================================================

import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { Category, GameProfile, LedgerEvent, MenuItem, Order, Role } from '~/utils/types.ts'
import { resolveUser } from './auth.ts'
import { GENESIS_HASH } from './domain.ts'

// --- connection ----------------------------------------------------------

function dbPath(): string {
  if (process.env.DATA_DIR) return resolve(process.env.DATA_DIR, 'fulala.db')
  // On serverless platforms (Vercel) the read-only filesystem prevents writing
  // to cwd — use /tmp for the ephemeral DB. DATA_DIR env var overrides.
  if (process.env.VERCEL) return resolve('/tmp/data', 'fulala.db')
  return resolve(process.cwd(), 'data/fulala.db')
}

let _db: DatabaseSync | null = null

export function getDb(): DatabaseSync {
  if (_db) return _db
  const p = dbPath()
  mkdirSync(dirname(p), { recursive: true })
  _db = new DatabaseSync(p)
  _db.exec('PRAGMA journal_mode = WAL')
  _db.exec('PRAGMA foreign_keys = ON')
  _db.exec(SCHEMA)
  migrateColumns(_db)
  return _db
}

/**
 * Add columns that are missing from tables created by an older schema.
 * `CREATE TABLE IF NOT EXISTS` won't alter existing tables, so every new
 * column added since launch must be reconciled here. Safe to run repeatedly.
 */
function migrateColumns(db: DatabaseSync): void {
  const ensureColumn = (table: string, column: string, definition: string): void => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]
    if (!cols.some(c => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
    }
  }

  // menu_items — columns added incrementally after launch
  ensureColumn('menu_items', 'department', 'TEXT')
  ensureColumn('menu_items', 'variants', 'TEXT')
  ensureColumn('order_lines', 'department', "TEXT NOT NULL DEFAULT 'kitchen'")
  ensureColumn('menu_items', 'nameGerman', 'TEXT')
  ensureColumn('menu_items', 'portionGrams', 'INTEGER')
  ensureColumn('menu_items', 'servingSize', 'TEXT')
  ensureColumn('menu_items', 'priceTiers', 'TEXT')
  ensureColumn('menu_items', 'itemCode', 'TEXT')
  ensureColumn('tv_screens', 'season', 'TEXT')
  // multi-store: every entity belongs to a store
  ensureColumn('categories', 'storeId', 'TEXT REFERENCES stores(id)')
  ensureColumn('menu_items', 'storeId', 'TEXT REFERENCES stores(id)')
  ensureColumn('orders', 'storeId', 'TEXT REFERENCES stores(id)')
  ensureColumn('floor_plans', 'storeId', 'TEXT REFERENCES stores(id)')
  ensureColumn('dining_tables', 'storeId', 'TEXT REFERENCES stores(id)')
  ensureColumn('reservations', 'storeId', 'TEXT REFERENCES stores(id)')
  ensureColumn('tv_screens', 'storeId', 'TEXT REFERENCES stores(id)')
  ensureColumn('canvas_docs', 'storeId', 'TEXT REFERENCES stores(id)')
  ensureColumn('users', 'storeId', 'TEXT REFERENCES stores(id)')
}

export function closeDb(): void {
  if (_db) {
    _db.close()
    _db = null
  }
}

// --- schema --------------------------------------------------------------

const SCHEMA = `
CREATE TABLE IF NOT EXISTS stores (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
  address TEXT, phone TEXT, timezone TEXT NOT NULL DEFAULT 'Europe/Prague',
  currency TEXT NOT NULL DEFAULT 'CZK', isActive INTEGER NOT NULL DEFAULT 1,
  settings TEXT NOT NULL DEFAULT '{}', createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL
);

/* --- Membership card system (NFC tap → identity → gamified ordering) --- */
CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY, cardUid TEXT NOT NULL UNIQUE, storeId TEXT REFERENCES stores(id),
  name TEXT, email TEXT, phone TEXT, avatarEmoji TEXT DEFAULT '🥟',
  points INTEGER NOT NULL DEFAULT 0, lifetimePoints INTEGER NOT NULL DEFAULT 0,
  tier TEXT NOT NULL DEFAULT 'dough', visits INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0, lastVisit INTEGER,
  achievements TEXT NOT NULL DEFAULT '[]', preferences TEXT NOT NULL DEFAULT '{}',
  paymentMethodId TEXT, nfcToken TEXT, isActive INTEGER NOT NULL DEFAULT 1,
  createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_members_card ON members(cardUid);
CREATE INDEX IF NOT EXISTS idx_members_store ON members(storeId);
CREATE TABLE IF NOT EXISTS member_transactions (
  id TEXT PRIMARY KEY, memberId TEXT NOT NULL REFERENCES members(id),
  storeId TEXT REFERENCES stores(id), type TEXT NOT NULL,
  pointsDelta INTEGER NOT NULL DEFAULT 0, amount INTEGER, orderId TEXT,
  description TEXT, actor TEXT NOT NULL, at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tx_member ON member_transactions(memberId);
CREATE INDEX IF NOT EXISTS idx_tx_at ON member_transactions(at);
CREATE TABLE IF NOT EXISTS achievements (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT,
  icon TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'ordering',
  threshold INTEGER NOT NULL, metric TEXT NOT NULL,
  pointsReward INTEGER NOT NULL DEFAULT 0, isActive INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, displayName TEXT NOT NULL,
  displayNameLocal TEXT, subtitle TEXT, sortOrder INTEGER NOT NULL DEFAULT 0,
  isActive INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT, price INTEGER NOT NULL,
  categoryId TEXT NOT NULL REFERENCES categories(id), isAvailable INTEGER NOT NULL DEFAULT 1,
  archivedAt INTEGER, sortOrder INTEGER NOT NULL DEFAULT 0, imageUrl TEXT,
  allergens TEXT, nameLocal TEXT, nameChinese TEXT, nameGerman TEXT, signatureEmoji TEXT,
  quantity TEXT, isSweet INTEGER, isFeatured INTEGER, isGlutenFree INTEGER,
  portionGrams INTEGER, servingSize TEXT, priceTiers TEXT, itemCode TEXT,
  optionGroups TEXT, dietaryTags TEXT, department TEXT, variants TEXT,
  createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_menu_category ON menu_items(categoryId);
CREATE INDEX IF NOT EXISTS idx_menu_available ON menu_items(isAvailable, archivedAt);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY, orderType TEXT NOT NULL, fulfilment TEXT, status TEXT NOT NULL DEFAULT 'pending',
  channel TEXT NOT NULL DEFAULT 'main', tableToken TEXT, tableSessionId TEXT REFERENCES table_sessions(id),
  dayKey TEXT, dailyNumber INTEGER,
  customerName TEXT, customerPhone TEXT, deliveryAddress TEXT,
  fulfilAt INTEGER, subtotal INTEGER NOT NULL DEFAULT 0, tax INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0, note TEXT, createdBy TEXT NOT NULL, createdAt INTEGER NOT NULL, dueAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_due ON orders(dueAt);
CREATE INDEX IF NOT EXISTS idx_orders_session ON orders(tableSessionId);
CREATE INDEX IF NOT EXISTS idx_orders_day ON orders(dayKey, dailyNumber);
CREATE INDEX IF NOT EXISTS idx_orders_type_due ON orders(orderType, dueAt);
CREATE TABLE IF NOT EXISTS order_lines (
  id TEXT PRIMARY KEY, orderId TEXT NOT NULL REFERENCES orders(id), menuItemId TEXT NOT NULL,
  name TEXT NOT NULL, unitPrice INTEGER NOT NULL, quantity INTEGER NOT NULL,
  options TEXT NOT NULL DEFAULT '[]', note TEXT, sortOrder INTEGER NOT NULL DEFAULT 0,
  department TEXT NOT NULL DEFAULT 'kitchen'
);
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY, orderId TEXT NOT NULL REFERENCES orders(id), tender TEXT NOT NULL,
  amount INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', externalRef TEXT, createdAt INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS order_ledger (
  id TEXT PRIMARY KEY, orderId TEXT NOT NULL REFERENCES orders(id), type TEXT NOT NULL,
  status TEXT, tender TEXT, amount INTEGER, note TEXT, actor TEXT NOT NULL,
  at INTEGER NOT NULL, prevHash TEXT NOT NULL, hash TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ledger_order ON order_ledger(orderId);
CREATE TABLE IF NOT EXISTS game_profiles (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, xp INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1, streak INTEGER NOT NULL DEFAULT 0,
  ordersPlaced INTEGER NOT NULL DEFAULT 0, achievements TEXT NOT NULL DEFAULT '[]',
  createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  passwordHash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'waiter',
  isActive INTEGER NOT NULL DEFAULT 1, createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role, isActive);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id),
  token TEXT NOT NULL UNIQUE, expiresAt INTEGER NOT NULL, createdAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(userId);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expiresAt);

CREATE TABLE IF NOT EXISTS login_attempts (
  id TEXT PRIMARY KEY, email TEXT, ip TEXT, success INTEGER NOT NULL DEFAULT 0, createdAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_login_email ON login_attempts(email, createdAt);

CREATE TABLE IF NOT EXISTS floor_plans (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, level TEXT,
  sortOrder INTEGER NOT NULL DEFAULT 0, isActive INTEGER NOT NULL DEFAULT 1, createdAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_floor_active ON floor_plans(isActive);

CREATE TABLE IF NOT EXISTS dining_tables (
  id TEXT PRIMARY KEY, floorId TEXT REFERENCES floor_plans(id),
  label TEXT NOT NULL, seats INTEGER NOT NULL DEFAULT 2, status TEXT NOT NULL DEFAULT 'free',
  posX REAL, posY REAL, sortOrder INTEGER NOT NULL DEFAULT 0, isActive INTEGER NOT NULL DEFAULT 1, createdAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tables_floor ON dining_tables(floorId, label);
CREATE INDEX IF NOT EXISTS idx_tables_status ON dining_tables(status);
CREATE INDEX IF NOT EXISTS idx_tables_active ON dining_tables(isActive);

CREATE TABLE IF NOT EXISTS qr_codes (
  id TEXT PRIMARY KEY, tableId TEXT REFERENCES dining_tables(id),
  token TEXT NOT NULL UNIQUE, url TEXT, isActive INTEGER NOT NULL DEFAULT 1,
  createdAt INTEGER NOT NULL, rotatedAt INTEGER
);
CREATE INDEX IF NOT EXISTS idx_qr_token ON qr_codes(token);
CREATE INDEX IF NOT EXISTS idx_qr_table ON qr_codes(tableId, isActive);

CREATE TABLE IF NOT EXISTS table_sessions (
  id TEXT PRIMARY KEY, tableId TEXT REFERENCES dining_tables(id),
  token TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'open',
  dayKey TEXT, openedAt INTEGER NOT NULL, closedAt INTEGER
);
CREATE INDEX IF NOT EXISTS idx_tbsession_table ON table_sessions(tableId, status);
CREATE INDEX IF NOT EXISTS idx_tbsession_day ON table_sessions(dayKey);

CREATE TABLE IF NOT EXISTS order_counters (
  id TEXT PRIMARY KEY, dayKey TEXT NOT NULL, channel TEXT NOT NULL DEFAULT 'main',
  counter INTEGER NOT NULL DEFAULT 0, UNIQUE(dayKey, channel)
);
CREATE INDEX IF NOT EXISTS idx_counter_day_channel ON order_counters(dayKey, channel);

CREATE TABLE IF NOT EXISTS print_jobs (
  id TEXT PRIMARY KEY, orderId TEXT REFERENCES orders(id),
  jobType TEXT NOT NULL DEFAULT 'receipt', status TEXT NOT NULL DEFAULT 'pending',
  payload TEXT, attempts INTEGER NOT NULL DEFAULT 0, createdAt INTEGER NOT NULL, completedAt INTEGER
);
CREATE INDEX IF NOT EXISTS idx_print_status ON print_jobs(status, createdAt);
CREATE INDEX IF NOT EXISTS idx_print_order ON print_jobs(orderId);

CREATE TABLE IF NOT EXISTS ledger_head (
  orderId TEXT PRIMARY KEY REFERENCES orders(id), hash TEXT NOT NULL, updatedAt INTEGER NOT NULL
);

/* --- menu audit log --- */
CREATE TABLE IF NOT EXISTS menu_audit (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  actorId TEXT NOT NULL,
  actorRole TEXT NOT NULL,
  actorName TEXT,
  entityType TEXT NOT NULL,  -- 'item' | 'category'
  entityId TEXT NOT NULL,
  action TEXT NOT NULL,      -- 'create' | 'update' | 'delete' | 'toggle' | 'reorder'
  beforeJson TEXT,
  afterJson TEXT,
  prevHash TEXT NOT NULL,
  hash TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_menu_audit_entity ON menu_audit(entityType, entityId);
CREATE INDEX IF NOT EXISTS idx_menu_audit_actor ON menu_audit(actorId);
CREATE INDEX IF NOT EXISTS idx_menu_audit_at ON menu_audit(at);

CREATE TABLE IF NOT EXISTS menu_audit_head (
  singleton INTEGER PRIMARY KEY DEFAULT 1 CHECK (singleton = 1),
  hash TEXT NOT NULL,
  updatedAt INTEGER NOT NULL
);

/* --- reservations --- */
CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY, reservationType TEXT NOT NULL DEFAULT 'table',
  guestName TEXT NOT NULL, phone TEXT NOT NULL, email TEXT,
  partySize INTEGER NOT NULL DEFAULT 2, date TEXT NOT NULL, timeSlot TEXT NOT NULL,
  endTime TEXT, eventType TEXT, specialRequests TEXT,
  status TEXT NOT NULL DEFAULT 'pending', tableId TEXT,
  createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_res_date ON reservations(date, status);
CREATE INDEX IF NOT EXISTS idx_res_phone ON reservations(phone);

/* --- gallery --- */
CREATE TABLE IF NOT EXISTS gallery_images (
  id TEXT PRIMARY KEY, title TEXT, category TEXT NOT NULL DEFAULT 'food',
  url TEXT NOT NULL, sortOrder INTEGER NOT NULL DEFAULT 0,
  createdAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gallery_cat ON gallery_images(category);

/* --- TV display screens + sections --- */
CREATE TABLE IF NOT EXISTS tv_screens (
  slug TEXT PRIMARY KEY, title TEXT NOT NULL, subtitle TEXT,
  defaultCategory TEXT, isTvScreen INTEGER NOT NULL DEFAULT 1,
  archived INTEGER NOT NULL DEFAULT 0, createdAt INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS display_sections (
  id TEXT PRIMARY KEY, slug TEXT NOT NULL, sortOrder INTEGER NOT NULL DEFAULT 0,
  config TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_disp_sections_slug ON display_sections(slug, sortOrder);

/* --- canvas docs (the deliverable that powers editor preview + live TV + export) --- */
CREATE TABLE IF NOT EXISTS canvas_docs (
  slug TEXT PRIMARY KEY, doc TEXT NOT NULL, published INTEGER NOT NULL DEFAULT 0,
  updatedAt INTEGER NOT NULL
);

/* --- settings (key-value: schedule, customer info, theme, presets) --- */
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY, value TEXT NOT NULL
);

/* --- events & catering --- */
CREATE TABLE IF NOT EXISTS event_packages (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT,
  minGuests INTEGER NOT NULL DEFAULT 10, maxGuests INTEGER NOT NULL DEFAULT 50,
  pricePerPerson INTEGER NOT NULL DEFAULT 0, depositRequired INTEGER NOT NULL DEFAULT 0,
  includedItems TEXT NOT NULL DEFAULT '[]', isActive INTEGER NOT NULL DEFAULT 1,
  createdAt INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS catering_menus (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT,
  minOrderAmount INTEGER NOT NULL DEFAULT 0, deliveryRadius INTEGER,
  items TEXT NOT NULL DEFAULT '[]', isActive INTEGER NOT NULL DEFAULT 1,
  createdAt INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS school_meals (
  id TEXT PRIMARY KEY, weekNumber INTEGER NOT NULL, year INTEGER NOT NULL,
  dayOfWeek TEXT NOT NULL, items TEXT NOT NULL DEFAULT '[]',
  pricePerMeal INTEGER NOT NULL DEFAULT 0, isActive INTEGER NOT NULL DEFAULT 1,
  createdAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_school_meals_week ON school_meals(year, weekNumber);

/* --- layouts (per-page-type menu layouts) --- */
CREATE TABLE IF NOT EXISTS layouts (
  id TEXT PRIMARY KEY, pageType TEXT NOT NULL DEFAULT 'display',
  layoutType TEXT NOT NULL DEFAULT 'standard-list',
  config TEXT NOT NULL DEFAULT '{}', isActive INTEGER NOT NULL DEFAULT 0,
  createdAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_layouts_page_type ON layouts(pageType);
`

// --- mappers -------------------------------------------------------------

const j = (v: unknown) => (v == null ? [] : JSON.parse(v as string))

function rowToCategory(r: Record<string, unknown>): Category {
  return {
    id: r.id as string,
    name: r.name as string,
    displayName: r.displayName as string,
    displayNameLocal: r.displayNameLocal as string | undefined,
    subtitle: r.subtitle as string | undefined,
    sortOrder: r.sortOrder as number,
    isActive: Boolean(r.isActive),
  }
}

function rowToMenuItem(r: Record<string, unknown>): MenuItem {
  return {
    id: r.id as string,
    name: r.name as string,
    description: r.description as string | undefined,
    price: r.price as number,
    categoryId: r.categoryId as string,
    isAvailable: Boolean(r.isAvailable),
    archivedAt: r.archivedAt as number | undefined,
    sortOrder: r.sortOrder as number,
    imageUrl: r.imageUrl as string | undefined,
    allergens: j(r.allergens) as string[],
    nameLocal: r.nameLocal as string | undefined,
    nameChinese: r.nameChinese as string | undefined,
    nameGerman: r.nameGerman as string | undefined,
    signatureEmoji: r.signatureEmoji as string | undefined,
    quantity: r.quantity as string | undefined,
    isSweet: Boolean(r.isSweet),
    isFeatured: Boolean(r.isFeatured),
    isGlutenFree: Boolean(r.isGlutenFree),
    portionGrams: r.portionGrams as number | undefined,
    servingSize: r.servingSize as string | undefined,
    priceTiers: j(r.priceTiers) as MenuItem['priceTiers'],
    itemCode: r.itemCode as string | undefined,
    optionGroups: j(r.optionGroups) as MenuItem['optionGroups'],
    dietaryTags: j(r.dietaryTags) as MenuItem['dietaryTags'],
    department: (r.department as string | undefined) ?? 'kitchen',
  }
}

// --- menu repo -----------------------------------------------------------

export function listCategories(): Category[] {
  return getDb()
    .prepare('SELECT * FROM categories WHERE isActive = 1 ORDER BY sortOrder')
    .all()
    .map(rowToCategory)
}

export function getCategoryById(id: string): Category | undefined {
  const row = getDb().prepare('SELECT * FROM categories WHERE id = ?').get(id)
  return row ? rowToCategory(row) : undefined
}

export function listMenuItems(activeOnly = true): MenuItem[] {
  const where = activeOnly ? 'WHERE isAvailable = 1 AND archivedAt IS NULL' : ''
  return getDb()
    .prepare(`SELECT * FROM menu_items ${where} ORDER BY categoryId, sortOrder`)
    .all()
    .map(rowToMenuItem)
}

export function getMenuItem(id: string): MenuItem | undefined {
  const row = getDb().prepare('SELECT * FROM menu_items WHERE id = ?').get(id)
  return row ? rowToMenuItem(row) : undefined
}

export function listMenuByCategory(
  includeUnavailable = false,
): { category: Category; items: MenuItem[] }[] {
  const categories = listCategories()
  const items = listMenuItems(!includeUnavailable)
  const byCat = new Map<string, MenuItem[]>()
  for (const it of items) {
    const arr = byCat.get(it.categoryId) ?? []
    arr.push(it)
    byCat.set(it.categoryId, arr)
  }
  return categories.map(c => ({ category: c, items: byCat.get(c.id) ?? [] }))
}

export function updateMenuItem(
  id: string,
  patch: Partial<
    Pick<
      MenuItem,
      | 'name'
      | 'price'
      | 'isAvailable'
      | 'sortOrder'
      | 'description'
      | 'isFeatured'
      | 'imageUrl'
      | 'nameLocal'
      | 'nameChinese'
      | 'nameGerman'
      | 'signatureEmoji'
      | 'quantity'
      | 'isSweet'
      | 'isGlutenFree'
      | 'categoryId'
      | 'allergens'
      | 'dietaryTags'
      | 'portionGrams'
      | 'servingSize'
    >
  >,
): void {
  const sets: string[] = []
  const vals: unknown[] = []
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue
    sets.push(`${k} = ?`)
    // JSON-encode arrays
    if (Array.isArray(v)) {
      vals.push(JSON.stringify(v))
    } else if (typeof v === 'boolean') {
      vals.push(v ? 1 : 0)
    } else {
      vals.push(v)
    }
  }
  if (sets.length === 0) return
  vals.push(Date.now(), id)
  getDb()
    .prepare(`UPDATE menu_items SET ${sets.join(', ')}, updatedAt = ? WHERE id = ?`)
    .run(...vals)
}

export function createMenuItem(item: Omit<MenuItem, 'createdAt' | 'updatedAt'>): MenuItem {
  const now = Date.now()
  const full: MenuItem = { ...item, createdAt: now, updatedAt: now }
  getDb()
    .prepare(
      `INSERT INTO menu_items (id, name, description, price, categoryId, isAvailable, archivedAt, sortOrder, imageUrl, allergens, nameLocal, nameChinese, nameGerman, signatureEmoji, quantity, isSweet, isFeatured, isGlutenFree, portionGrams, servingSize, priceTiers, itemCode, optionGroups, dietaryTags, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      full.id,
      full.name,
      full.description ?? null,
      full.price,
      full.categoryId,
      full.isAvailable ? 1 : 0,
      full.archivedAt ?? null,
      full.sortOrder,
      full.imageUrl ?? null,
      full.allergens ? JSON.stringify(full.allergens) : null,
      full.nameLocal ?? null,
      full.nameChinese ?? null,
      full.nameGerman ?? null,
      full.signatureEmoji ?? null,
      full.quantity ?? null,
      full.isSweet ? 1 : 0,
      full.isFeatured ? 1 : 0,
      full.isGlutenFree ? 1 : 0,
      full.portionGrams ?? null,
      full.servingSize ?? null,
      full.priceTiers ? JSON.stringify(full.priceTiers) : null,
      full.itemCode ?? null,
      full.optionGroups ? JSON.stringify(full.optionGroups) : null,
      full.dietaryTags ? JSON.stringify(full.dietaryTags) : null,
      full.createdAt,
      full.updatedAt,
    )
  return full
}

/** Soft-delete: set archivedAt timestamp. Item disappears from menus but stays in DB. */
export function archiveMenuItem(id: string): void {
  getDb()
    .prepare('UPDATE menu_items SET archivedAt = ?, updatedAt = ? WHERE id = ?')
    .run(Date.now(), Date.now(), id)
}

export function createCategory(cat: Omit<Category, 'isActive'> & { isActive?: boolean }): Category {
  const full: Category = { ...cat, isActive: cat.isActive ?? true }
  getDb()
    .prepare(
      `INSERT INTO categories (id, name, displayName, displayNameLocal, subtitle, sortOrder, isActive)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      full.id,
      full.name,
      full.displayName,
      full.displayNameLocal ?? null,
      full.subtitle ?? null,
      full.sortOrder,
      full.isActive ? 1 : 0,
    )
  return full
}

export function updateCategory(
  id: string,
  patch: Partial<
    Pick<
      Category,
      'name' | 'displayName' | 'displayNameLocal' | 'subtitle' | 'sortOrder' | 'isActive'
    >
  >,
): void {
  const sets: string[] = []
  const vals: unknown[] = []
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue
    sets.push(`${k} = ?`)
    vals.push(typeof v === 'boolean' ? (v ? 1 : 0) : v)
  }
  if (sets.length === 0) return
  vals.push(id)
  getDb()
    .prepare(`UPDATE categories SET ${sets.join(', ')} WHERE id = ?`)
    .run(...vals)
}

export function listCategoriesIncludingInactive(): Category[] {
  return getDb().prepare('SELECT * FROM categories ORDER BY sortOrder').all().map(rowToCategory)
}

export function reorderItems(orderedIds: string[]): void {
  const stmt = getDb().prepare('UPDATE menu_items SET sortOrder = ? WHERE id = ?')
  for (let i = 0; i < orderedIds.length; i++) stmt.run(i, orderedIds[i])
}

export function reorderCategories(orderedIds: string[]): void {
  const stmt = getDb().prepare('UPDATE categories SET sortOrder = ? WHERE id = ?')
  for (let i = 0; i < orderedIds.length; i++) stmt.run(i, orderedIds[i])
}

export function setCategoryActive(id: string, isActive: boolean): void {
  getDb()
    .prepare('UPDATE categories SET isActive = ? WHERE id = ?')
    .run(isActive ? 1 : 0, id)
}

// --- orders repo ----------------------------------------------------------

export function getOrder(id: string): Order | undefined {
  const row = getDb().prepare('SELECT * FROM orders WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined
  if (!row) return undefined
  const lines = getDb()
    .prepare('SELECT * FROM order_lines WHERE orderId = ? ORDER BY sortOrder')
    .all(id) as Record<string, unknown>[]
  const payments = getDb().prepare('SELECT * FROM payments WHERE orderId = ?').all(id) as Record<
    string,
    unknown
  >[]
  return {
    ...row,
    lines: lines.map(l => ({ ...l, options: JSON.parse(l.options as string) })),
    payments,
  } as unknown as Order
}

export function listOrdersByStatus(status: string): Order[] {
  const rows = getDb()
    .prepare('SELECT * FROM orders WHERE status = ? ORDER BY dueAt')
    .all(status) as Record<string, unknown>[]
  return rows.map(r => getOrder(r.id as string)!).filter(Boolean)
}

/** Live kitchen board: every order in a board column (confirmed/preparing/ready). */
export function listOpenOrders(): Order[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM orders WHERE status IN ('confirmed','preparing','ready') ORDER BY dueAt",
    )
    .all() as Record<string, unknown>[]
  return rows.map(r => getOrder(r.id as string)!).filter(Boolean)
}

/** Get all active orders for a table token (customer QR bill view). */
export function getOrdersByTableToken(tableToken: string): Order[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM orders WHERE tableToken = ? AND status NOT IN ('served','collected','cancelled') ORDER BY createdAt DESC`,
    )
    .all(tableToken) as Record<string, unknown>[]
  return rows.map(r => getOrder(r.id as string)!).filter(Boolean)
}

export type PaymentStatusOf = 'paid' | 'unpaid' | 'partial' | 'refunded'

/**
 * Collapse an order's payments into one board-facing status. An order with no
 * payments is `paid` only when it is terminal (served/collected) — cash tickets
 * settle on hand-off; otherwise it is `unpaid`.
 */
export function paymentStatusOf(orderId: string, terminal: boolean): PaymentStatusOf {
  const rows = getDb()
    .prepare('SELECT amount, status FROM payments WHERE orderId = ?')
    .all(orderId) as { amount: number; status: string }[]
  if (rows.length === 0) return terminal ? 'paid' : 'unpaid'
  const totalPaid = rows.filter(p => p.status === 'captured').reduce((s, p) => s + p.amount, 0)
  const order = getOrder(orderId)
  const total = order?.total ?? 0
  if (totalPaid >= total) return 'paid'
  if (totalPaid > 0) return 'partial'
  if (rows.some(p => p.status === 'refunded')) return 'refunded'
  return 'unpaid'
}

// --- print jobs -----------------------------------------------------------

export interface PrintJob {
  id: string
  orderId: string
  jobType: string
  status: string
  payload: string | null
  attempts: number
  createdAt: number
  completedAt: number | null
}

export function createPrintJob(orderId: string, jobType = 'ticket'): PrintJob {
  const job: PrintJob = {
    id: crypto.randomUUID(),
    orderId,
    jobType,
    status: 'pending',
    payload: null,
    attempts: 0,
    createdAt: Date.now(),
    completedAt: null,
  }
  getDb()
    .prepare(
      `INSERT INTO print_jobs (id, orderId, jobType, status, payload, attempts, createdAt, completedAt)
     VALUES ($id, $orderId, $jobType, $status, $payload, $attempts, $createdAt, $completedAt)`,
    )
    .run({
      $id: job.id,
      $orderId: job.orderId,
      $jobType: job.jobType,
      $status: job.status,
      $payload: job.payload,
      $attempts: job.attempts,
      $createdAt: job.createdAt,
      $completedAt: job.completedAt,
    } as never)
  return job
}

export function insertOrder(order: Order): void {
  const db = getDb()
  db.prepare(
    `INSERT INTO orders (id, orderType, fulfilment, status, channel, tableToken, tableSessionId, dayKey, dailyNumber, customerName, customerPhone, deliveryAddress, fulfilAt, subtotal, tax, total, note, createdBy, createdAt, dueAt)
     VALUES ($id, $orderType, $fulfilment, $status, $channel, $tableToken, $tableSessionId, $dayKey, $dailyNumber, $customerName, $customerPhone, $deliveryAddress, $fulfilAt, $subtotal, $tax, $total, $note, $createdBy, $createdAt, $dueAt)`,
  ).run({
    $id: order.id,
    $orderType: order.orderType,
    $fulfilment: order.fulfilment ?? null,
    $status: order.status,
    $channel: order.channel,
    $tableToken: order.tableToken ?? null,
    $tableSessionId: order.tableSessionId ?? null,
    $dayKey: order.dayKey ?? null,
    $dailyNumber: order.dailyNumber ?? null,
    $customerName: order.customerName ?? null,
    $customerPhone: order.customerPhone ?? null,
    $deliveryAddress: order.deliveryAddress ?? null,
    $fulfilAt: order.fulfilAt ?? null,
    $subtotal: order.subtotal,
    $tax: order.tax,
    $total: order.total,
    $note: order.note ?? null,
    $createdBy: order.createdBy,
    $createdAt: order.createdAt,
    $dueAt: order.dueAt,
  })
  const lineStmt = db.prepare(
    `INSERT INTO order_lines (id, orderId, menuItemId, name, unitPrice, quantity, options, note, sortOrder, department)
     VALUES ($id, $orderId, $menuItemId, $name, $unitPrice, $quantity, $options, $note, $sortOrder, $department)`,
  )
  order.lines.forEach((l, i) => {
    lineStmt.run({
      $id: l.id,
      $orderId: order.id,
      $menuItemId: l.menuItemId,
      $name: l.name,
      $unitPrice: l.unitPrice,
      $quantity: l.quantity,
      $options: JSON.stringify(l.options),
      $note: l.note ?? null,
      $sortOrder: i,
      $department: l.department ?? 'kitchen',
    })
  })
}

export function updateOrderStatus(id: string, status: string): void {
  getDb().prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id)
}

// --- ledger repo ----------------------------------------------------------

export function appendLedger(event: LedgerEvent): void {
  getDb()
    .prepare(
      `INSERT INTO order_ledger (id, orderId, type, status, tender, amount, note, actor, at, prevHash, hash)
     VALUES ($id, $orderId, $type, $status, $tender, $amount, $note, $actor, $at, $prevHash, $hash)`,
    )
    .run({
      $id: event.id,
      $orderId: event.orderId,
      $type: event.type,
      $status: event.status ?? null,
      $tender: event.tender ?? null,
      $amount: event.amount ?? null,
      $note: event.note ?? null,
      $actor: event.actor,
      $at: event.at,
      $prevHash: event.prevHash,
      $hash: event.hash,
    })
}

export function ledgerHead(orderId: string): string | undefined {
  const row = getDb()
    .prepare('SELECT hash FROM order_ledger WHERE orderId = ? ORDER BY at DESC LIMIT 1')
    .get(orderId) as { hash: string } | undefined
  return row?.hash
}

// --- game repo ------------------------------------------------------------

export function getGameProfile(id: string): GameProfile | undefined {
  const row = getDb().prepare('SELECT * FROM game_profiles WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined
  if (!row) return undefined
  return {
    ...row,
    achievements: JSON.parse(row.achievements as string),
    kind: row.kind as GameProfile['kind'],
  } as GameProfile
}

export function upsertGameProfile(p: GameProfile): void {
  getDb()
    .prepare(
      `INSERT INTO game_profiles (id, kind, xp, level, streak, ordersPlaced, achievements, createdAt, updatedAt)
     VALUES ($id, $kind, $xp, $level, $streak, $ordersPlaced, $achievements, $createdAt, $updatedAt)
     ON CONFLICT(id) DO UPDATE SET xp=$xp, level=$level, streak=$streak, ordersPlaced=$ordersPlaced, achievements=$achievements, updatedAt=$updatedAt`,
    )
    .run({
      $id: p.id,
      $kind: p.kind,
      $xp: p.xp,
      $level: p.level,
      $streak: p.streak,
      $ordersPlaced: p.ordersPlaced,
      $achievements: JSON.stringify(p.achievements),
      $createdAt: p.createdAt,
      $updatedAt: p.updatedAt,
    } as never)
}

// --- auth repo -----------------------------------------------------------

export interface User {
  id: string
  email: string
  name: string
  passwordHash: string
  role: Role
  isActive: boolean
  createdAt: number
  updatedAt: number
}
export interface Session {
  id: string
  userId: string
  token: string
  expiresAt: number
  createdAt: number
}

function rowToUser(r: Record<string, unknown>): User {
  return {
    id: r.id as string,
    email: r.email as string,
    name: r.name as string,
    passwordHash: r.passwordHash as string,
    role: r.role as Role,
    isActive: Boolean(r.isActive),
    createdAt: r.createdAt as number,
    updatedAt: r.updatedAt as number,
  }
}

export function getUserByEmail(email: string): User | undefined {
  const row = getDb().prepare('SELECT * FROM users WHERE email = ?').get(email)
  return row ? rowToUser(row) : undefined
}

export function getUserById(id: string): User | undefined {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(id)
  return row ? rowToUser(row) : undefined
}

export function createUser(u: User): void {
  getDb()
    .prepare(
      `INSERT INTO users (id, email, name, passwordHash, role, isActive, createdAt, updatedAt)
     VALUES ($id, $email, $name, $passwordHash, $role, $isActive, $createdAt, $updatedAt)`,
    )
    .run({
      $id: u.id,
      $email: u.email,
      $name: u.name,
      $passwordHash: u.passwordHash,
      $role: u.role,
      $isActive: u.isActive ? 1 : 0,
      $createdAt: u.createdAt,
      $updatedAt: u.updatedAt,
    } as never)
}

export function createSession(s: Session): void {
  getDb()
    .prepare(
      `INSERT INTO sessions (id, userId, token, expiresAt, createdAt) VALUES ($id, $userId, $token, $expiresAt, $createdAt)`,
    )
    .run({
      $id: s.id,
      $userId: s.userId,
      $token: s.token,
      $expiresAt: s.expiresAt,
      $createdAt: s.createdAt,
    } as never)
}

export function getSessionByToken(token: string): Session | undefined {
  const row = getDb().prepare('SELECT * FROM sessions WHERE token = ?').get(token)
  return row
    ? {
        id: row.id as string,
        userId: row.userId as string,
        token: row.token as string,
        expiresAt: row.expiresAt as number,
        createdAt: row.createdAt as number,
      }
    : undefined
}

export function deleteSession(token: string): void {
  getDb().prepare('DELETE FROM sessions WHERE token = ?').run(token)
}

export function purgeExpiredSessions(): void {
  getDb().prepare('DELETE FROM sessions WHERE expiresAt < ?').run(Date.now())
}

// --- floor + tables + QR repo -------------------------------------------

export interface FloorPlan {
  id: string
  name: string
  level?: string
  sortOrder: number
  isActive: boolean
  createdAt: number
}
export interface DiningTable {
  id: string
  floorId?: string
  label: string
  seats: number
  status: string
  posX?: number
  posY?: number
  sortOrder: number
  isActive: boolean
  createdAt: number
}
export interface QrCode {
  id: string
  tableId?: string
  token: string
  url?: string
  isActive: boolean
  createdAt: number
  rotatedAt?: number
}

export function listFloorPlans(activeOnly = true): FloorPlan[] {
  const where = activeOnly ? 'WHERE isActive = 1' : ''
  return getDb()
    .prepare(`SELECT * FROM floor_plans ${where} ORDER BY sortOrder`)
    .all()
    .map(r => ({
      id: r.id as string,
      name: r.name as string,
      level: r.level as string | undefined,
      sortOrder: r.sortOrder as number,
      isActive: Boolean(r.isActive),
      createdAt: r.createdAt as number,
    }))
}

export function listDiningTables(activeOnly = true): DiningTable[] {
  const where = activeOnly ? 'WHERE isActive = 1' : ''
  return getDb()
    .prepare(`SELECT * FROM dining_tables ${where} ORDER BY sortOrder`)
    .all()
    .map(r => ({
      id: r.id as string,
      floorId: r.floorId as string | undefined,
      label: r.label as string,
      seats: r.seats as number,
      status: r.status as string,
      posX: r.posX as number | undefined,
      posY: r.posY as number | undefined,
      sortOrder: r.sortOrder as number,
      isActive: Boolean(r.isActive),
      createdAt: r.createdAt as number,
    }))
}

export function getDiningTableByToken(token: string): DiningTable | undefined {
  const row = getDb()
    .prepare(
      'SELECT t.* FROM dining_tables t JOIN qr_codes q ON q.tableId = t.id WHERE q.token = ? AND q.isActive = 1',
    )
    .get(token)
  return row
    ? {
        id: row.id as string,
        floorId: row.floorId as string | undefined,
        label: row.label as string,
        seats: row.seats as number,
        status: row.status as string,
        posX: row.posX as number | undefined,
        posY: row.posY as number | undefined,
        sortOrder: row.sortOrder as number,
        isActive: Boolean(row.isActive),
        createdAt: row.createdAt as number,
      }
    : undefined
}

export function createQrCode(q: QrCode): void {
  getDb()
    .prepare(
      `INSERT INTO qr_codes (id, tableId, token, url, isActive, createdAt, rotatedAt) VALUES ($id, $tableId, $token, $url, $isActive, $createdAt, $rotatedAt)`,
    )
    .run({
      $id: q.id,
      $tableId: q.tableId ?? null,
      $token: q.token,
      $url: q.url ?? null,
      $isActive: q.isActive ? 1 : 0,
      $createdAt: q.createdAt,
      $rotatedAt: q.rotatedAt ?? null,
    } as never)
}

export function rotateQrCode(tableId: string, token: string, url: string): void {
  const now = Date.now()
  getDb()
    .prepare('UPDATE qr_codes SET isActive = 0, rotatedAt = ? WHERE tableId = ? AND isActive = 1')
    .run(now, tableId)
  createQrCode({ id: crypto.randomUUID(), tableId, token, url, isActive: true, createdAt: now })
}

// --- table sessions + numbering repo ------------------------------------

export interface TableSession {
  id: string
  tableId?: string
  token: string
  status: string
  dayKey?: string
  openedAt: number
  closedAt?: number
}

export function openTableSession(tableId: string): TableSession {
  const existing = getDb()
    .prepare("SELECT * FROM table_sessions WHERE tableId = ? AND status = 'open'")
    .get(tableId) as Record<string, unknown> | undefined
  if (existing)
    return {
      id: existing.id as string,
      tableId: existing.tableId as string | undefined,
      token: existing.token as string,
      status: existing.status as string,
      dayKey: existing.dayKey as string | undefined,
      openedAt: existing.openedAt as number,
      closedAt: existing.closedAt as number | undefined,
    }
  const s: TableSession = {
    id: crypto.randomUUID(),
    tableId,
    token: crypto.randomUUID(),
    status: 'open',
    dayKey: dayKeyNow(),
    openedAt: Date.now(),
  }
  getDb()
    .prepare(
      `INSERT INTO table_sessions (id, tableId, token, status, dayKey, openedAt) VALUES ($id, $tableId, $token, $status, $dayKey, $openedAt)`,
    )
    .run({
      $id: s.id,
      $tableId: s.tableId ?? null,
      $token: s.token,
      $status: s.status,
      $dayKey: s.dayKey ?? null,
      $openedAt: s.openedAt,
    } as never)
  return s
}

export function getTableSession(token: string): TableSession | undefined {
  const row = getDb().prepare('SELECT * FROM table_sessions WHERE token = ?').get(token)
  return row
    ? {
        id: row.id as string,
        tableId: row.tableId as string | undefined,
        token: row.token as string,
        status: row.status as string,
        dayKey: row.dayKey as string | undefined,
        openedAt: row.openedAt as number,
        closedAt: row.closedAt as number | undefined,
      }
    : undefined
}

export function getOpenTableSession(tableId: string): TableSession | undefined {
  const row = getDb()
    .prepare(
      "SELECT * FROM table_sessions WHERE tableId = ? AND status = 'open' ORDER BY openedAt DESC LIMIT 1",
    )
    .get(tableId)
  return row
    ? {
        id: row.id as string,
        tableId: row.tableId as string | undefined,
        token: row.token as string,
        status: row.status as string,
        dayKey: row.dayKey as string | undefined,
        openedAt: row.openedAt as number,
        closedAt: row.closedAt as number | undefined,
      }
    : undefined
}

export function closeTableSession(token: string): void {
  getDb()
    .prepare("UPDATE table_sessions SET status = 'closed', closedAt = ? WHERE token = ?")
    .run(Date.now(), token)
}

export function nextOrderNumber(dayKey: string, channel: string): number {
  const row = getDb()
    .prepare('SELECT counter FROM order_counters WHERE dayKey = ? AND channel = ?')
    .get(dayKey, channel) as { counter: number } | undefined
  const next = (row?.counter ?? 0) + 1
  getDb()
    .prepare(
      `INSERT INTO order_counters (id, dayKey, channel, counter) VALUES ($id, $dayKey, $channel, $counter)
     ON CONFLICT(dayKey, channel) DO UPDATE SET counter = $counter`,
    )
    .run({
      $id: `${dayKey}:${channel}`,
      $dayKey: dayKey,
      $channel: channel,
      $counter: next,
    } as never)
  return next
}

export function dayKeyNow(): string {
  return new Date().toISOString().slice(0, 10)
}

// --- ledger head repo -----------------------------------------------------

export function getLedgerHead(orderId: string): string {
  const row = getDb().prepare('SELECT hash FROM ledger_head WHERE orderId = ?').get(orderId) as
    | { hash: string }
    | undefined
  return row?.hash ?? GENESIS_HASH
}

export function setLedgerHead(orderId: string, hash: string): void {
  getDb()
    .prepare(
      `INSERT INTO ledger_head (orderId, hash, updatedAt) VALUES ($orderId, $hash, $updatedAt)
     ON CONFLICT(orderId) DO UPDATE SET hash = $hash, updatedAt = $updatedAt`,
    )
    .run({ $orderId: orderId, $hash: hash, $updatedAt: Date.now() } as never)
}

// --- current actor resolution ------------------------------------------
//
// Every audit row must carry *who* made the change. Resolve the actor from
// the request's session token (Bearer header or fulala_token cookie). If no
// valid session exists (e.g. server-side call, expired token), fall back to a
// named "system" actor rather than dropping the event — the log must never
// silently lose an entry.

export async function getCurrentActor(event: {
  node?: { req?: { headers?: Record<string, unknown> } }
}): Promise<MenuAuditActor> {
  let token: string | null = null
  const headers = event?.node?.req?.headers ?? {}
  const auth = headers.authorization
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    token = auth.slice(7)
  } else {
    const cookie = headers.cookie
    if (typeof cookie === 'string') {
      const match = cookie.match(/(?:^|;\s*)fulala_token=([^;]+)/)
      if (match) token = decodeURIComponent(match[1])
    }
  }
  if (token) {
    const user = resolveUser(token)
    if (user) return { id: user.id, role: user.role, name: user.name }
  }
  return { id: 'system', role: 'system', name: 'system' }
}

// --- menu audit repo ----------------------------------------------------
//
// Append-only, hash-chained log of every menu mutation. One global chain
// (menu_audit_head is a singleton) so the whole history is a single
// verifiable sequence — any actor, any entity, fully retraceable.

async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
}

export interface MenuAuditActor {
  id: string
  role: string
  name?: string
}

export interface MenuAuditInput {
  actor: MenuAuditActor
  entityType: 'item' | 'category'
  entityId: string
  action: 'create' | 'update' | 'delete' | 'toggle' | 'reorder'
  before?: unknown
  after?: unknown
}

function auditHead(): string {
  const row = getDb().prepare('SELECT hash FROM menu_audit_head WHERE singleton = 1').get() as
    | { hash: string }
    | undefined
  return row?.hash ?? GENESIS_HASH
}

/**
 * Append one audit row. Snapshots before/after as JSON, computes
 * hash = sha256(prevHash + canonicalJSON), and advances the chain head.
 * Returns the stored row so callers can echo it if they wish.
 */
export async function recordMenuAudit(input: MenuAuditInput) {
  const at = Date.now()
  const prevHash = auditHead()
  const beforeJson = input.before === undefined ? null : JSON.stringify(input.before)
  const afterJson = input.after === undefined ? null : JSON.stringify(input.after)
  const body = JSON.stringify({
    at,
    actorId: input.actor.id,
    actorRole: input.actor.role,
    actorName: input.actor.name ?? null,
    entityType: input.entityType,
    entityId: input.entityId,
    action: input.action,
    beforeJson,
    afterJson,
    prevHash,
  })
  const hash = await sha256(prevHash + body)
  const id = hash.slice(0, 16)
  getDb()
    .prepare(
      `INSERT INTO menu_audit
         (id, at, actorId, actorRole, actorName, entityType, entityId, action, beforeJson, afterJson, prevHash, hash)
       VALUES
         ($id, $at, $actorId, $actorRole, $actorName, $entityType, $entityId, $action, $beforeJson, $afterJson, $prevHash, $hash)`,
    )
    .run({
      $id: id,
      $at: at,
      $actorId: input.actor.id,
      $actorRole: input.actor.role,
      $actorName: input.actor.name ?? null,
      $entityType: input.entityType,
      $entityId: input.entityId,
      $action: input.action,
      $beforeJson: beforeJson,
      $afterJson: afterJson,
      $prevHash: prevHash,
      $hash: hash,
    })
  getDb()
    .prepare(
      `INSERT INTO menu_audit_head (singleton, hash, updatedAt) VALUES (1, $hash, $updatedAt)
       ON CONFLICT(singleton) DO UPDATE SET hash = $hash, updatedAt = $updatedAt`,
    )
    .run({ $hash: hash, $updatedAt: at } as never)
  return { id, at, hash }
}

export interface MenuAuditQuery {
  entityType?: 'item' | 'category'
  entityId?: string
  actorId?: string
  action?: string
  since?: number
  limit?: number
}

/** Read audit history, newest first, optionally filtered by entity/actor/action. */
export function listMenuAudit(q: MenuAuditQuery = {}) {
  const where: string[] = []
  const params: Record<string, unknown> = {}
  if (q.entityType) {
    where.push('entityType = $entityType')
    params.$entityType = q.entityType
  }
  if (q.entityId) {
    where.push('entityId = $entityId')
    params.$entityId = q.entityId
  }
  if (q.actorId) {
    where.push('actorId = $actorId')
    params.$actorId = q.actorId
  }
  if (q.action) {
    where.push('action = $action')
    params.$action = q.action
  }
  if (q.since) {
    where.push('at >= $since')
    params.$since = q.since
  }
  const sql = `SELECT * FROM menu_audit ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY at DESC LIMIT $limit`
  params.$limit = q.limit ?? 200
  return getDb().prepare(sql).all(params) as Record<string, unknown>[]
}

/** Verify the full chain integrity. Returns the first broken row id or null. */
export async function verifyMenuAuditChain(): Promise<string | null> {
  const rows = getDb().prepare('SELECT * FROM menu_audit ORDER BY at ASC').all() as Record<
    string,
    unknown
  >[]
  let prev = GENESIS_HASH
  for (const r of rows) {
    if (r.prevHash !== prev) return r.id as string
    const body = JSON.stringify({
      at: r.at,
      actorId: r.actorId,
      actorRole: r.actorRole,
      actorName: r.actorName ?? null,
      entityType: r.entityType,
      entityId: r.entityId,
      action: r.action,
      beforeJson: r.beforeJson,
      afterJson: r.afterJson,
      prevHash: r.prevHash,
    })
    const expected = await sha256(prev + body)
    if (expected !== r.hash) return r.id as string
    prev = r.hash as string
  }
  return null
}

// --- reservations repo --------------------------------------------------

export interface Reservation {
  id: string
  reservationType: string
  guestName: string
  phone: string
  email: string | null
  partySize: number
  date: string
  timeSlot: string
  endTime: string | null
  eventType: string | null
  specialRequests: string | null
  status: string
  tableId: string | null
  createdAt: number
  updatedAt: number
}

export function insertReservation(r: Reservation): void {
  getDb()
    .prepare(
      `INSERT INTO reservations (id, reservationType, guestName, phone, email, partySize, date, timeSlot, endTime, eventType, specialRequests, status, tableId, createdAt, updatedAt)
     VALUES ($id, $reservationType, $guestName, $phone, $email, $partySize, $date, $timeSlot, $endTime, $eventType, $specialRequests, $status, $tableId, $createdAt, $updatedAt)`,
    )
    .run({
      $id: r.id,
      $reservationType: r.reservationType,
      $guestName: r.guestName,
      $phone: r.phone,
      $email: r.email ?? null,
      $partySize: r.partySize,
      $date: r.date,
      $timeSlot: r.timeSlot,
      $endTime: r.endTime ?? null,
      $eventType: r.eventType ?? null,
      $specialRequests: r.specialRequests ?? null,
      $status: r.status,
      $tableId: r.tableId ?? null,
      $createdAt: r.createdAt,
      $updatedAt: r.updatedAt,
    } as never)
}

export function listReservations(
  by: { date?: string; phone?: string; status?: string } = {},
): Reservation[] {
  const clauses: string[] = []
  const vals: unknown[] = []
  if (by.date) {
    clauses.push('date = ?')
    vals.push(by.date)
  }
  if (by.phone) {
    clauses.push('phone = ?')
    vals.push(by.phone)
  }
  if (by.status) {
    clauses.push('status = ?')
    vals.push(by.status)
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  const rows = getDb()
    .prepare(`SELECT * FROM reservations ${where} ORDER BY date, timeSlot`)
    .all(...vals) as Record<string, unknown>[]
  return rows.map(r => ({
    id: r.id as string,
    reservationType: r.reservationType as string,
    guestName: r.guestName as string,
    phone: r.phone as string,
    email: r.email as string | null,
    partySize: r.partySize as number,
    date: r.date as string,
    timeSlot: r.timeSlot as string,
    endTime: r.endTime as string | null,
    eventType: r.eventType as string | null,
    specialRequests: r.specialRequests as string | null,
    status: r.status as string,
    tableId: r.tableId as string | null,
    createdAt: r.createdAt as number,
    updatedAt: r.updatedAt as number,
  }))
}

export function updateReservationStatus(id: string, status: string): void {
  getDb()
    .prepare('UPDATE reservations SET status = ?, updatedAt = ? WHERE id = ?')
    .run(status, Date.now(), id)
}

export function getReservation(id: string): Reservation | undefined {
  const row = getDb().prepare('SELECT * FROM reservations WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined
  if (!row) return undefined
  return {
    id: row.id as string,
    reservationType: row.reservationType as string,
    guestName: row.guestName as string,
    phone: row.phone as string,
    email: row.email as string | null,
    partySize: row.partySize as number,
    date: row.date as string,
    timeSlot: row.timeSlot as string,
    endTime: row.endTime as string | null,
    eventType: row.eventType as string | null,
    specialRequests: row.specialRequests as string | null,
    status: row.status as string,
    tableId: row.tableId as string | null,
    createdAt: row.createdAt as number,
    updatedAt: row.updatedAt as number,
  }
}

/** Tables eligible for a party (active, fitting) that are free for a slot. */
export function listFreeTables(date: string, timeSlot: string, partySize: number): DiningTable[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM dining_tables WHERE isActive = 1 AND seats >= ? AND id NOT IN (
       SELECT tableId FROM reservations WHERE date = ? AND timeSlot = ? AND tableId IS NOT NULL
         AND status NOT IN ('cancelled', 'no_show')
     ) ORDER BY seats`,
    )
    .all(partySize, date, timeSlot) as Record<string, unknown>[]
  return rows.map(r => ({
    id: r.id as string,
    floorId: r.floorId as string | undefined,
    label: r.label as string,
    seats: r.seats as number,
    status: r.status as string,
    posX: r.posX as number | undefined,
    posY: r.posY as number | undefined,
    sortOrder: r.sortOrder as number,
    isActive: Boolean(r.isActive),
    createdAt: r.createdAt as number,
  }))
}

/**
 * Assign a table to a reservation, freeing any previously held table. Ports the
 * reference assignTable: refuses if the table is already held for that slot by a
 * *different* reservation.
 */
export function assignTable(reservationId: string, tableId: string): void {
  const r = getReservation(reservationId)
  if (!r) throw new Error('Reservation not found')
  const conflict = getDb()
    .prepare(
      `SELECT id FROM reservations WHERE tableId = ? AND date = ? AND timeSlot = ?
       AND status NOT IN ('cancelled', 'no_show') AND id <> ?`,
    )
    .get(tableId, r.date, r.timeSlot, reservationId)
  if (conflict) throw new Error('Table already reserved for this time slot')
  if (r.tableId && r.tableId !== tableId) {
    getDb()
      .prepare('UPDATE reservations SET tableId = ?, updatedAt = ? WHERE id = ?')
      .run(null, Date.now(), reservationId)
  }
  getDb()
    .prepare('UPDATE reservations SET tableId = ?, updatedAt = ? WHERE id = ?')
    .run(tableId, Date.now(), reservationId)
}

/** Reservation stats for a day (defaults to today) — powers the management bar. */
export function getReservationStats(date?: string): {
  total: number
  pending: number
  confirmed: number
  seated: number
  completed: number
  cancelled: number
  noShow: number
  totalGuests: number
} {
  const day = date ?? new Date().toISOString().split('T')[0]
  const rows = getDb()
    .prepare('SELECT status, partySize FROM reservations WHERE date = ?')
    .all(day) as { status: string; partySize: number }[]
  const active = rows.filter(r => !['cancelled', 'no_show'].includes(r.status))
  return {
    total: rows.length,
    pending: rows.filter(r => r.status === 'pending').length,
    confirmed: rows.filter(r => r.status === 'confirmed').length,
    seated: rows.filter(r => r.status === 'seated').length,
    completed: rows.filter(r => r.status === 'completed').length,
    cancelled: rows.filter(r => r.status === 'cancelled').length,
    noShow: rows.filter(r => r.status === 'no_show').length,
    totalGuests: active.reduce((s, r) => s + r.partySize, 0),
  }
}

/** Active QR codes joined with their table + floor, for the seating view. */
export function listActiveQrCodes(): Array<
  QrCode & { tableLabel: string; seats: number; floorId?: string; floorName?: string }
> {
  const rows = getDb()
    .prepare(
      `SELECT q.*, t.label AS tableLabel, t.seats, t.floorId, f.name AS floorName
       FROM qr_codes q
       JOIN dining_tables t ON t.id = q.tableId
       LEFT JOIN floor_plans f ON f.id = t.floorId
       WHERE q.isActive = 1
       ORDER BY f.sortOrder, t.sortOrder`,
    )
    .all() as Array<Record<string, unknown>>
  return rows.map(r => ({
    id: r.id as string,
    tableId: r.tableId as string | undefined,
    token: r.token as string,
    url: r.url as string | undefined,
    isActive: Boolean(r.isActive),
    createdAt: r.createdAt as number,
    rotatedAt: r.rotatedAt as number | undefined,
    tableLabel: r.tableLabel as string,
    seats: r.seats as number,
    floorId: r.floorId as string | undefined,
    floorName: r.floorName as string | undefined,
  }))
}

/** Idempotent seed of floors + tables — safe to run repeatedly. */
export function seedSeatingIfEmpty(): { seeded: boolean; floors: number } {
  const existing = getDb().prepare('SELECT COUNT(*) AS n FROM floor_plans').get() as { n: number }
  if (existing.n > 0) return { seeded: false, floors: existing.n }
  const now = Date.now()
  const floors = [
    { id: 'floor-main', name: 'Main Hall', level: '1', sortOrder: 1 },
    { id: 'floor-patio', name: 'Patio', level: '1', sortOrder: 2 },
  ]
  const fStmt = getDb().prepare(
    'INSERT INTO floor_plans (id, name, level, sortOrder, isActive, createdAt) VALUES (?,?,?,?,1,?)',
  )
  for (const f of floors) fStmt.run(f.id, f.name, f.level, f.sortOrder, now)
  const tables = [
    { id: 'table-1', floorId: 'floor-main', label: '1', seats: 2, posX: 1, posY: 1, sortOrder: 1 },
    { id: 'table-2', floorId: 'floor-main', label: '2', seats: 4, posX: 2, posY: 1, sortOrder: 2 },
    { id: 'table-3', floorId: 'floor-main', label: '3', seats: 4, posX: 3, posY: 1, sortOrder: 3 },
    {
      id: 'table-4',
      floorId: 'floor-patio',
      label: 'P1',
      seats: 6,
      posX: 1,
      posY: 2,
      sortOrder: 4,
    },
  ]
  const tStmt = getDb().prepare(
    'INSERT INTO dining_tables (id, floorId, label, seats, status, posX, posY, sortOrder, isActive, createdAt) VALUES (?,?,?,?,?,?,?,?,1,?)',
  )
  const qrStmt = getDb().prepare(
    'INSERT INTO qr_codes (id, tableId, token, url, isActive, createdAt) VALUES (?,?,?,?,1,?)',
  )
  for (const t of tables) {
    tStmt.run(t.id, t.floorId, t.label, t.seats, 'free', t.posX, t.posY, t.sortOrder, now)
    const token = crypto.randomUUID().replace(/-/g, '').slice(0, 24)
    qrStmt.run(`qr-${t.id}`, t.id, token, `/t/${token}`, now)
  }
  return { seeded: true, floors: floors.length }
}

// --- availability repo ----------------------------------------------------
// Ports the reference web-menu convex/reservations.ts getAvailableSlots +
// getSpaceAvailability: live slot availability from the tables + reservations
// we already store. A slot is "available" when at least one table that fits the
// party isn't already held for that slot.

export interface SlotAvailability {
  time: string
  available: boolean
  tablesAvailable: number
}

export interface SpaceBlockAvailability {
  id: string
  label: string
  start: string
  end: string
  available: boolean
}

const TABLE_TIMES = [
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
  '18:30',
  '19:00',
  '19:30',
  '20:00',
  '20:30',
  '21:00',
  '21:30',
]

const SPACE_BLOCKS = [
  { id: 'morning', label: '11:00 – 15:00', start: '11:00', end: '15:00' },
  { id: 'afternoon', label: '15:00 – 18:00', start: '15:00', end: '18:00' },
  { id: 'evening', label: '18:00 – 22:00', start: '18:00', end: '22:00' },
  { id: 'full_day', label: '11:00 – 22:00', start: '11:00', end: '22:00' },
]

export function getAvailableSlots(date: string, partySize: number): SlotAvailability[] {
  // Active tables that can fit the party (capacity >= partySize).
  const tables = getDb()
    .prepare('SELECT id FROM dining_tables WHERE isActive = 1 AND seats >= ?')
    .all(partySize) as { id: string }[]

  // Non-cancelled/no-show reservations for the date that hold a table.
  const held = getDb()
    .prepare(
      "SELECT timeSlot, tableId FROM reservations WHERE date = ? AND status NOT IN ('cancelled','no_show') AND tableId IS NOT NULL",
    )
    .all(date) as { timeSlot: string; tableId: string }[]

  const heldBySlot = new Map<string, Set<string>>()
  for (const h of held) {
    if (!heldBySlot.has(h.timeSlot)) heldBySlot.set(h.timeSlot, new Set())
    heldBySlot.get(h.timeSlot)?.add(h.tableId)
  }

  return TABLE_TIMES.map(time => {
    const taken = heldBySlot.get(time)?.size ?? 0
    const tablesAvailable = tables.length - taken
    return { time, available: tablesAvailable > 0, tablesAvailable: Math.max(tablesAvailable, 0) }
  })
}

export function getSpaceAvailability(date: string): SpaceBlockAvailability[] {
  const spaceRes = getDb()
    .prepare(
      "SELECT timeSlot, endTime FROM reservations WHERE date = ? AND reservationType = 'space' AND status NOT IN ('cancelled','no_show')",
    )
    .all(date) as { timeSlot: string; endTime: string | null }[]

  return SPACE_BLOCKS.map(block => {
    const isBooked = spaceRes.some(r => {
      const rEnd = r.endTime || r.timeSlot
      return r.timeSlot < block.end && rEnd > block.start
    })
    return { ...block, available: !isBooked }
  })
}

// --- reserve calendar projection -----------------------------------------
// Ports the reference getAvailability (convex/reservations.ts): returns the
// schedule config + committed counts for a range so the client can run the
// pure calendarForRange projection. The port's orders have no time-slot, so
// kitchen demand is counted per day (each active order on a date draws on that
// day's kitchen capacity across its slots) — a faithful projection given the
// schema. Table demand is counted per (date, timeSlot) from held reservations.

export interface ReserveCalendarConfig {
  open: string
  close: string
  slotMinutes: number
  closedDates: string[]
  kitchenMaxOrders: number
  totalTables: number
}

export interface ReserveAvailability {
  cfg: ReserveCalendarConfig
  // slotKey ("YYYY-MM-DDTHH:mm") -> committed count
  reservations: [string, number][]
  orders: [string, number][]
}

const SCHEDULE_DEFAULTS = { open: '11:00', close: '22:00', slotMinutes: 30, kitchenMaxOrders: 12 }

// Find an active table that fits the party and isn't held for (date, timeSlot).
// Returns the table id or null if every fitting table is committed — the
// capacity guard the reference enforces in findFreeTable.
export function findFreeTable(date: string, timeSlot: string, partySize: number): string | null {
  const fitting = getDb()
    .prepare(
      'SELECT id, seats FROM dining_tables WHERE isActive = 1 AND seats >= ? ORDER BY seats ASC',
    )
    .all(partySize) as { id: string; seats: number }[]
  const held = getDb()
    .prepare(
      "SELECT tableId FROM reservations WHERE date = ? AND timeSlot = ? AND status NOT IN ('cancelled','no_show') AND tableId IS NOT NULL",
    )
    .all(date, timeSlot) as { tableId: string }[]
  const heldSet = new Set(held.map(h => h.tableId))
  return fitting.find(t => !heldSet.has(t.id))?.id ?? null
}

export function getReserveSchedule(): ReserveCalendarConfig {
  const totalTables =
    (
      getDb().prepare('SELECT COUNT(*) AS n FROM dining_tables WHERE isActive = 1').all() as {
        n: number
      }[]
    )[0]?.n ?? 0
  return { ...SCHEDULE_DEFAULTS, closedDates: [], totalTables }
}

export function getReserveAvailability(start: string, end: string): ReserveAvailability {
  const cfg = getReserveSchedule()
  const held = getDb()
    .prepare(
      "SELECT date, timeSlot FROM reservations WHERE date BETWEEN ? AND ? AND status NOT IN ('cancelled','no_show') AND tableId IS NOT NULL",
    )
    .all(start, end) as { date: string; timeSlot: string }[]
  const resMap = new Map<string, number>()
  for (const h of held) {
    const key = `${h.date}T${h.timeSlot}`
    resMap.set(key, (resMap.get(key) ?? 0) + 1)
  }
  // Kitchen demand: active orders counted per day (no per-slot field on orders).
  // createdAt is stored as epoch-ms; convert to a UTC date in SQLite.
  const orders = getDb()
    .prepare(
      "SELECT date(createdAt / 1000, 'unixepoch') AS day, COUNT(*) AS n FROM orders WHERE status NOT IN ('cancelled') AND createdAt BETWEEN ? AND ? GROUP BY day",
    )
    .all(Date.parse(`${start}T00:00:00Z`), Date.parse(`${end}T23:59:59Z`)) as {
    day: string
    n: number
  }[]
  const orderMap = new Map<string, number>()
  for (const o of orders)
    orderMap.set(`${o.day}T00:00`, (orderMap.get(`${o.day}T00:00`) ?? 0) + o.n)
  return {
    cfg,
    reservations: [...resMap.entries()],
    orders: [...orderMap.entries()],
  }
}

// --- gallery repo --------------------------------------------------------

export interface GalleryImage {
  id: string
  title: string | null
  category: string
  url: string
  sortOrder: number
  createdAt: number
}

export function listGalleryImages(): GalleryImage[] {
  return getDb()
    .prepare('SELECT * FROM gallery_images ORDER BY sortOrder')
    .all()
    .map(r => ({
      id: r.id as string,
      title: r.title as string | null,
      category: r.category as string,
      url: r.url as string,
      sortOrder: r.sortOrder as number,
      createdAt: r.createdAt as number,
    }))
}

export function getGalleryCategories(): { name: string }[] {
  return getDb()
    .prepare('SELECT DISTINCT category AS name FROM gallery_images ORDER BY name')
    .all() as { name: string }[]
}

export function insertGalleryImage(img: GalleryImage): void {
  getDb()
    .prepare(
      `INSERT INTO gallery_images (id, title, category, url, sortOrder, createdAt)
     VALUES ($id, $title, $category, $url, $sortOrder, $createdAt)`,
    )
    .run({
      $id: img.id,
      $title: img.title ?? null,
      $category: img.category,
      $url: img.url,
      $sortOrder: img.sortOrder,
      $createdAt: img.createdAt,
    } as never)
}

// --- TV display repo -----------------------------------------------------

export interface TvScreen {
  slug: string
  title: string
  subtitle: string | null
  defaultCategory: string | null
  isTvScreen: boolean
  archived: boolean
  season: string | null
  createdAt: number
}
export interface DisplaySection {
  id: string
  slug: string
  sortOrder: number
  config: Record<string, unknown>
}

export function listTvScreens(): TvScreen[] {
  return getDb()
    .prepare('SELECT * FROM tv_screens ORDER BY createdAt')
    .all()
    .map(r => ({
      slug: r.slug as string,
      title: r.title as string,
      subtitle: r.subtitle as string | null,
      defaultCategory: r.defaultCategory as string | null,
      isTvScreen: Boolean(r.isTvScreen),
      archived: Boolean(r.archived),
      season: r.season as string | null,
      createdAt: r.createdAt as number,
    }))
}

export function getTvScreen(slug: string): TvScreen | undefined {
  const row = getDb().prepare('SELECT * FROM tv_screens WHERE slug = ?').get(slug) as
    | Record<string, unknown>
    | undefined
  if (!row) return undefined
  return {
    slug: row.slug as string,
    title: row.title as string,
    subtitle: row.subtitle as string | null,
    defaultCategory: row.defaultCategory as string | null,
    isTvScreen: Boolean(row.isTvScreen),
    archived: Boolean(row.archived),
    season: row.season as string | null,
    createdAt: row.createdAt as number,
  }
}

export function upsertTvScreen(s: TvScreen): void {
  getDb()
    .prepare(
      `INSERT INTO tv_screens (slug, title, subtitle, defaultCategory, isTvScreen, archived, season, createdAt)
     VALUES ($slug, $title, $subtitle, $defaultCategory, $isTvScreen, $archived, $season, $createdAt)
     ON CONFLICT(slug) DO UPDATE SET title=$title, subtitle=$subtitle, defaultCategory=$defaultCategory, isTvScreen=$isTvScreen, archived=$archived, season=$season`,
    )
    .run({
      $slug: s.slug,
      $title: s.title,
      $subtitle: s.subtitle ?? null,
      $defaultCategory: s.defaultCategory ?? null,
      $isTvScreen: s.isTvScreen ? 1 : 0,
      $archived: s.archived ? 1 : 0,
      $season: s.season ?? null,
      $createdAt: s.createdAt,
    } as never)
}

export function getDisplaySections(slug: string): DisplaySection[] {
  return getDb()
    .prepare('SELECT * FROM display_sections WHERE slug = ? ORDER BY sortOrder')
    .all(slug)
    .map(r => ({
      id: r.id as string,
      slug: r.slug as string,
      sortOrder: r.sortOrder as number,
      config: JSON.parse(r.config as string),
    }))
}

export function saveDisplaySections(slug: string, sections: DisplaySection[]): void {
  const db = getDb()
  db.prepare('DELETE FROM display_sections WHERE slug = ?').run(slug)
  const stmt = db.prepare(
    `INSERT INTO display_sections (id, slug, sortOrder, config) VALUES ($id, $slug, $sortOrder, $config)`,
  )
  for (const s of sections)
    stmt.run({
      $id: s.id,
      $slug: slug,
      $sortOrder: s.sortOrder,
      $config: JSON.stringify(s.config),
    } as never)
}

/* --- canvas docs (deliverable: editor preview + live TV + export) ------- */

/** Row shape stored in canvas_docs. The doc JSON is the full CanvasDoc. */
export interface CanvasDocRow {
  slug: string
  doc: string
  published: boolean
  updatedAt: number
}

export function getCanvasDoc(slug: string): CanvasDocRow | undefined {
  const row = getDb().prepare('SELECT * FROM canvas_docs WHERE slug = ?').get(slug) as
    | Record<string, unknown>
    | undefined
  if (!row) return undefined
  return {
    slug: row.slug as string,
    doc: row.doc as string,
    published: Boolean(row.published),
    updatedAt: row.updatedAt as number,
  }
}

/** Save a draft (published flag unchanged). */
export function saveCanvasDoc(slug: string, doc: unknown): void {
  const existing = getCanvasDoc(slug)
  const now = Date.now()
  getDb()
    .prepare(
      `INSERT INTO canvas_docs (slug, doc, published, updatedAt) VALUES ($slug, $doc, $published, $updatedAt)
     ON CONFLICT(slug) DO UPDATE SET doc=$doc, updatedAt=$updatedAt`,
    )
    .run({
      $slug: slug,
      $doc: JSON.stringify(doc),
      $published: existing ? (existing.published ? 1 : 0) : 0,
      $updatedAt: now,
    } as never)
}

/** Publish/unpublish a doc to the TV. */
export function publishCanvasDoc(slug: string, published: boolean): void {
  const existing = getCanvasDoc(slug)
  getDb()
    .prepare(
      `INSERT INTO canvas_docs (slug, doc, published, updatedAt) VALUES ($slug, $doc, $published, $updatedAt)
     ON CONFLICT(slug) DO UPDATE SET published=$published, updatedAt=$updatedAt`,
    )
    .run({
      $slug: slug,
      $doc: existing ? existing.doc : '{}',
      $published: published ? 1 : 0,
      $updatedAt: Date.now(),
    } as never)
}

/* --- display management (toggle on/off, seasons) ----------------------- */

/** Set the display-active flag for a screen (standby mode). */
export function setDisplayActive(slug: string, active: boolean): void {
  setSetting(`display.active.${slug}`, active ? '1' : '0')
}

/** Get display-active flag for a screen (defaults to true). */
export function isDisplayActive(slug: string): boolean {
  return (getSetting(`display.active.${slug}`) ?? '1') !== '0'
}

/** Bulk read: which screens are currently active. */
export function getDisplayStates(slugs: string[]): Record<string, boolean> {
  const states: Record<string, boolean> = {}
  for (const slug of slugs) states[slug] = isDisplayActive(slug)
  return states
}

/* --- settings repo (key-value) ------------------------------------------- */

export function getSetting(key: string): string | undefined {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined
  return row?.value
}

export function setSetting(key: string, value: string): void {
  getDb()
    .prepare(
      `INSERT INTO settings (key, value) VALUES ($key, $value)
     ON CONFLICT(key) DO UPDATE SET value = $value`,
    )
    .run({ $key: key, $value: value })
}

/** Typed helper: read a setting as JSON with a fallback default. */
export function getJsonSetting<T>(key: string, fallback: T): T {
  const raw = getSetting(key)
  if (raw == null) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function setJsonSetting<T>(key: string, value: T): void {
  setSetting(key, JSON.stringify(value))
}

// --- menu schedule (settings-backed) ---------------------------------------

export interface MenuSchedule {
  weekNumber: number
  monthLabel: string
  year: number
  startDate: string
  endDate: string
}

const SCHEDULE_DEFAULT: MenuSchedule = {
  weekNumber: 2,
  monthLabel: 'February',
  year: 2026,
  startDate: '2026-02-09',
  endDate: '2026-02-15',
}

export function getMenuSchedule(): MenuSchedule {
  return getJsonSetting<MenuSchedule>('menu_schedule', SCHEDULE_DEFAULT)
}

export function updateMenuSchedule(s: MenuSchedule): void {
  setJsonSetting('menu_schedule', s)
}

// --- customer info (settings-backed, used by print + menu banner) ----------
// --- white-label / brand settings ----------------------------------------

export interface WhiteLabelSettings {
  logoUrl: string
  logoAlt: string
  logoSize: number
  faviconUrl: string
  primaryColor: string
}

const WHITE_LABEL_DEFAULT: WhiteLabelSettings = {
  logoUrl: '/logo-round.jpg',
  logoAlt: 'FULALA',
  logoSize: 56,
  faviconUrl: '/logo-round.jpg',
  primaryColor: '#E83636',
}

export function getWhiteLabelSettings(): WhiteLabelSettings {
  return getJsonSetting<WhiteLabelSettings>('white_label', WHITE_LABEL_DEFAULT)
}

export function updateWhiteLabelSettings(s: WhiteLabelSettings): void {
  setJsonSetting('white_label', s)
}

export interface CustomerInfo {
  name: string
  address: string
  phone: string
  email: string
  hours: string
  // --- fiscal / legal entity data (printed on receipts) ---
  companyName: string
  ico: string
  dic: string
  vatRegistered: boolean
  bankAccount: string
  footerNote: string
  exchangeRate: number // CZK per 1 EUR (for dual-currency display)
}

const CUSTOMER_INFO_DEFAULT: CustomerInfo = {
  name: 'FULALA',
  address: 'Kostečná 121/3, Staré Město, Praha 1',
  phone: '+420 123 456 789',
  email: 'hello@fulala.cz',
  hours: 'Mon–Sun 11:00–22:00',
  companyName: 'EURO-CONSUL, s.r.o.',
  ico: '28167007',
  dic: '',
  vatRegistered: false,
  bankAccount: '',
  footerNote: 'Děkujeme za návštevu! / Thank you for visiting!',
  exchangeRate: 24.2,
}

export function getCustomerInfo(): CustomerInfo {
  return getJsonSetting<CustomerInfo>('customer_info', CUSTOMER_INFO_DEFAULT)
}

export function updateCustomerInfo(c: CustomerInfo): void {
  setJsonSetting('customer_info', c)
}

// --- events repo -----------------------------------------------------------

export interface EventPackage {
  id: string
  name: string
  description: string | null
  minGuests: number
  maxGuests: number
  pricePerPerson: number
  depositRequired: number
  includedItems: string[]
  isActive: boolean
  createdAt: number
}
export interface CateringMenu {
  id: string
  name: string
  description: string | null
  minOrderAmount: number
  deliveryRadius: number | null
  items: string[]
  isActive: boolean
  createdAt: number
}
export type DayOfWeek = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday'
export interface SchoolMeal {
  id: string
  weekNumber: number
  year: number
  dayOfWeek: DayOfWeek
  items: string[]
  pricePerMeal: number
  isActive: boolean
  createdAt: number
}

function rowToEventPackage(r: Record<string, unknown>): EventPackage {
  return {
    id: r.id as string,
    name: r.name as string,
    description: r.description as string | null,
    minGuests: r.minGuests as number,
    maxGuests: r.maxGuests as number,
    pricePerPerson: r.pricePerPerson as number,
    depositRequired: r.depositRequired as number,
    includedItems: j(r.includedItems) as string[],
    isActive: Boolean(r.isActive),
    createdAt: r.createdAt as number,
  }
}
function rowToCateringMenu(r: Record<string, unknown>): CateringMenu {
  return {
    id: r.id as string,
    name: r.name as string,
    description: r.description as string | null,
    minOrderAmount: r.minOrderAmount as number,
    deliveryRadius: r.deliveryRadius as number | null,
    items: j(r.items) as string[],
    isActive: Boolean(r.isActive),
    createdAt: r.createdAt as number,
  }
}
function rowToSchoolMeal(r: Record<string, unknown>): SchoolMeal {
  return {
    id: r.id as string,
    weekNumber: r.weekNumber as number,
    year: r.year as number,
    dayOfWeek: r.dayOfWeek as DayOfWeek,
    items: j(r.items) as string[],
    pricePerMeal: r.pricePerMeal as number,
    isActive: Boolean(r.isActive),
    createdAt: r.createdAt as number,
  }
}

export function listEventPackages(): EventPackage[] {
  return getDb()
    .prepare('SELECT * FROM event_packages ORDER BY createdAt DESC')
    .all()
    .map(rowToEventPackage)
}
export function createEventPackage(p: Omit<EventPackage, 'id' | 'createdAt'>): EventPackage {
  const row: EventPackage = { ...p, id: crypto.randomUUID(), createdAt: Date.now() }
  getDb()
    .prepare(
      `INSERT INTO event_packages (id, name, description, minGuests, maxGuests, pricePerPerson, depositRequired, includedItems, isActive, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      row.id,
      row.name,
      row.description,
      row.minGuests,
      row.maxGuests,
      row.pricePerPerson,
      row.depositRequired,
      JSON.stringify(row.includedItems),
      row.isActive ? 1 : 0,
      row.createdAt,
    )
  return row
}
export function updateEventPackage(
  id: string,
  patch: Partial<Omit<EventPackage, 'id' | 'createdAt'>>,
): void {
  const sets: string[] = []
  const vals: unknown[] = []
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue
    sets.push(`${k} = ?`)
    vals.push(Array.isArray(v) ? JSON.stringify(v) : typeof v === 'boolean' ? (v ? 1 : 0) : v)
  }
  if (!sets.length) return
  vals.push(id)
  getDb()
    .prepare(`UPDATE event_packages SET ${sets.join(', ')} WHERE id = ?`)
    .run(...vals)
}
export function deleteEventPackage(id: string): void {
  getDb().prepare('DELETE FROM event_packages WHERE id = ?').run(id)
}

export function listCateringMenus(): CateringMenu[] {
  return getDb()
    .prepare('SELECT * FROM catering_menus ORDER BY createdAt DESC')
    .all()
    .map(rowToCateringMenu)
}
export function createCateringMenu(m: Omit<CateringMenu, 'id' | 'createdAt'>): CateringMenu {
  const row: CateringMenu = { ...m, id: crypto.randomUUID(), createdAt: Date.now() }
  getDb()
    .prepare(
      `INSERT INTO catering_menus (id, name, description, minOrderAmount, deliveryRadius, items, isActive, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      row.id,
      row.name,
      row.description,
      row.minOrderAmount,
      row.deliveryRadius,
      JSON.stringify(row.items),
      row.isActive ? 1 : 0,
      row.createdAt,
    )
  return row
}
export function updateCateringMenu(
  id: string,
  patch: Partial<Omit<CateringMenu, 'id' | 'createdAt'>>,
): void {
  const sets: string[] = []
  const vals: unknown[] = []
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue
    sets.push(`${k} = ?`)
    vals.push(Array.isArray(v) ? JSON.stringify(v) : typeof v === 'boolean' ? (v ? 1 : 0) : v)
  }
  if (!sets.length) return
  vals.push(id)
  getDb()
    .prepare(`UPDATE catering_menus SET ${sets.join(', ')} WHERE id = ?`)
    .run(...vals)
}
export function deleteCateringMenu(id: string): void {
  getDb().prepare('DELETE FROM catering_menus WHERE id = ?').run(id)
}

export function listSchoolMeals(): SchoolMeal[] {
  return getDb()
    .prepare('SELECT * FROM school_meals ORDER BY year, weekNumber, dayOfWeek')
    .all()
    .map(rowToSchoolMeal)
}
export function createSchoolMeal(m: Omit<SchoolMeal, 'id' | 'createdAt'>): SchoolMeal {
  const row: SchoolMeal = { ...m, id: crypto.randomUUID(), createdAt: Date.now() }
  getDb()
    .prepare(
      `INSERT INTO school_meals (id, weekNumber, year, dayOfWeek, items, pricePerMeal, isActive, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      row.id,
      row.weekNumber,
      row.year,
      row.dayOfWeek,
      JSON.stringify(row.items),
      row.pricePerMeal,
      row.isActive ? 1 : 0,
      row.createdAt,
    )
  return row
}
export function updateSchoolMeal(
  id: string,
  patch: Partial<Omit<SchoolMeal, 'id' | 'createdAt'>>,
): void {
  const sets: string[] = []
  const vals: unknown[] = []
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue
    sets.push(`${k} = ?`)
    vals.push(Array.isArray(v) ? JSON.stringify(v) : typeof v === 'boolean' ? (v ? 1 : 0) : v)
  }
  if (!sets.length) return
  vals.push(id)
  getDb()
    .prepare(`UPDATE school_meals SET ${sets.join(', ')} WHERE id = ?`)
    .run(...vals)
}
export function deleteSchoolMeal(id: string): void {
  getDb().prepare('DELETE FROM school_meals WHERE id = ?').run(id)
}

// --- layouts repo ----------------------------------------------------------

export type LayoutPageType = 'display' | 'order'
export type LayoutType = 'standard-list' | 'dim-sum-grid' | 'card-grid' | 'traditional-chinese'
export interface LayoutConfig {
  columnsPerRow?: number
  showCheckboxes?: boolean
  showItemNumbers?: boolean
  showImages?: boolean
  categoryStyle?: 'header' | 'tabs' | 'colored'
  showQuantityInput?: boolean
  colorScheme?: 'classic-red' | 'jade-green' | 'gold'
}
export interface LayoutRow {
  id: string
  pageType: LayoutPageType
  layoutType: LayoutType
  config: LayoutConfig
  isActive: boolean
  createdAt: number
}
const DEFAULT_LAYOUT_CONFIG: LayoutConfig = {
  columnsPerRow: 1,
  showCheckboxes: false,
  showItemNumbers: false,
  showImages: true,
  categoryStyle: 'header',
  showQuantityInput: false,
  colorScheme: 'classic-red',
}

function rowToLayout(r: Record<string, unknown>): LayoutRow {
  return {
    id: r.id as string,
    pageType: r.pageType as LayoutPageType,
    layoutType: r.layoutType as LayoutType,
    config: JSON.parse(r.config as string) as LayoutConfig,
    isActive: Boolean(r.isActive),
    createdAt: r.createdAt as number,
  }
}

export function listLayouts(): LayoutRow[] {
  return getDb()
    .prepare('SELECT * FROM layouts ORDER BY pageType, createdAt')
    .all()
    .map(rowToLayout)
}

export function getActiveLayout(pageType: LayoutPageType): LayoutRow | undefined {
  const row = getDb()
    .prepare('SELECT * FROM layouts WHERE pageType = ? AND isActive = 1 LIMIT 1')
    .get(pageType)
  return row ? rowToLayout(row) : undefined
}

export function createLayout(pageType: LayoutPageType, layoutType: LayoutType): LayoutRow {
  const row: LayoutRow = {
    id: `layout-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    pageType,
    layoutType,
    config: { ...DEFAULT_LAYOUT_CONFIG },
    isActive: false,
    createdAt: Date.now(),
  }
  getDb()
    .prepare(
      `INSERT INTO layouts (id, pageType, layoutType, config, isActive, createdAt)
     VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(row.id, row.pageType, row.layoutType, JSON.stringify(row.config), 0, row.createdAt)
  return row
}

export function updateLayoutConfig(id: string, config: LayoutConfig): void {
  getDb().prepare('UPDATE layouts SET config = ? WHERE id = ?').run(JSON.stringify(config), id)
}

export function setActiveLayout(id: string): void {
  const layout = getDb().prepare('SELECT pageType FROM layouts WHERE id = ?').get(id) as
    | { pageType: string }
    | undefined
  if (!layout) return
  getDb().prepare('UPDATE layouts SET isActive = 0 WHERE pageType = ?').run(layout.pageType)
  getDb().prepare('UPDATE layouts SET isActive = 1 WHERE id = ?').run(id)
}

export function deleteLayout(id: string): void {
  getDb().prepare('DELETE FROM layouts WHERE id = ?').run(id)
}

/** Seed the 4 built-in layouts for a page type if none exist yet. */
export function initializeDefaultLayouts(pageType: LayoutPageType): { created: number } {
  const existing = getDb()
    .prepare('SELECT COUNT(*) AS n FROM layouts WHERE pageType = ?')
    .get(pageType) as { n: number }
  if (existing.n > 0) return { created: 0 }
  const types: LayoutType[] = ['standard-list', 'dim-sum-grid', 'card-grid', 'traditional-chinese']
  for (const layoutType of types) {
    createLayout(pageType, layoutType)
  }
  // Activate the first (standard-list) by default.
  const first = getDb()
    .prepare('SELECT id FROM layouts WHERE pageType = ? ORDER BY createdAt LIMIT 1')
    .get(pageType) as { id: string } | undefined
  if (first) setActiveLayout(first.id)
  return { created: types.length }
}

/** Backfill pageType for legacy rows that predate the per-page split. */
export function migrateLayoutsToPageType(): { updated: number } {
  const res = getDb()
    .prepare("UPDATE layouts SET pageType = 'display' WHERE pageType IS NULL OR pageType = ''")
    .run()
  return { updated: res.changes }
}

// --- members repo (NFC card + gamification) ------------------------------

export interface MemberRow {
  id: string
  cardUid: string
  storeId: string | null
  name: string | null
  email: string | null
  phone: string | null
  avatarEmoji: string
  points: number
  lifetimePoints: number
  tier: string
  visits: number
  streak: number
  lastVisit: number | null
  achievements: string
  preferences: string
  paymentMethodId: string | null
  nfcToken: string | null
  isActive: boolean
  createdAt: number
  updatedAt: number
}

function rowToMember(r: Record<string, unknown>): MemberRow {
  return {
    id: r.id as string,
    cardUid: r.cardUid as string,
    storeId: r.storeId as string | null,
    name: r.name as string | null,
    email: r.email as string | null,
    phone: r.phone as string | null,
    avatarEmoji: r.avatarEmoji as string,
    points: r.points as number,
    lifetimePoints: r.lifetimePoints as number,
    tier: r.tier as string,
    visits: r.visits as number,
    streak: r.streak as number,
    lastVisit: r.lastVisit as number | null,
    achievements: r.achievements as string,
    preferences: r.preferences as string,
    paymentMethodId: r.paymentMethodId as string | null,
    nfcToken: r.nfcToken as string | null,
    isActive: Boolean(r.isActive),
    createdAt: r.createdAt as number,
    updatedAt: r.updatedAt as number,
  }
}

export function getMemberByCard(cardUid: string): MemberRow | undefined {
  const row = getDb()
    .prepare('SELECT * FROM members WHERE cardUid = ? AND isActive = 1')
    .get(cardUid)
  return row ? rowToMember(row) : undefined
}

export function getMember(id: string): MemberRow | undefined {
  const row = getDb().prepare('SELECT * FROM members WHERE id = ?').get(id)
  return row ? rowToMember(row) : undefined
}

export function createMember(
  cardUid: string,
  storeId: string,
  opts: { name?: string; email?: string; phone?: string; avatarEmoji?: string } = {},
): MemberRow {
  const now = Date.now()
  const m: MemberRow = {
    id: `mbr-${crypto.randomUUID().slice(0, 8)}`,
    cardUid,
    storeId,
    name: opts.name ?? null,
    email: opts.email ?? null,
    phone: opts.phone ?? null,
    avatarEmoji: opts.avatarEmoji ?? '🥟',
    points: 0,
    lifetimePoints: 0,
    tier: 'dough',
    visits: 0,
    streak: 0,
    lastVisit: null,
    achievements: '[]',
    preferences: '{}',
    paymentMethodId: null,
    nfcToken: null,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  }
  getDb()
    .prepare(
      `INSERT INTO members (id, cardUid, storeId, name, email, phone, avatarEmoji, points, lifetimePoints, tier, visits, streak, lastVisit, achievements, preferences, paymentMethodId, nfcToken, isActive, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      m.id,
      m.cardUid,
      m.storeId,
      m.name,
      m.email,
      m.phone,
      m.avatarEmoji,
      m.points,
      m.lifetimePoints,
      m.tier,
      m.visits,
      m.streak,
      m.lastVisit,
      m.achievements,
      m.preferences,
      m.paymentMethodId,
      m.nfcToken,
      1,
      m.createdAt,
      m.updatedAt,
    )
  return m
}

export function awardPoints(
  memberId: string,
  delta: number,
  type: string,
  actor: string,
  orderId?: string,
): void {
  const now = Date.now()
  getDb()
    .prepare(
      `UPDATE members SET points = points + ?, lifetimePoints = lifetimePoints + ?, updatedAt = ? WHERE id = ?`,
    )
    .run(delta, Math.max(0, delta), now, memberId)
  // Record transaction
  getDb()
    .prepare(
      `INSERT INTO member_transactions (id, memberId, type, pointsDelta, orderId, description, actor, at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      `tx-${crypto.randomUUID().slice(0, 8)}`,
      memberId,
      type,
      delta,
      orderId ?? null,
      `${type}: ${delta} pts`,
      actor,
      now,
    )
}

export function recordVisit(memberId: string): void {
  const now = Date.now()
  const member = getMember(memberId)
  if (!member) return
  // Streak: if last visit was yesterday, increment. Otherwise reset to 1.
  const lastDay = member.lastVisit ? new Date(member.lastVisit).toISOString().slice(0, 10) : null
  const _today = new Date(now).toISOString().slice(0, 10)
  const yesterday = new Date(now - 86400000).toISOString().slice(0, 10)
  const newStreak = lastDay === yesterday ? member.streak + 1 : 1
  getDb()
    .prepare(
      `UPDATE members SET visits = visits + 1, streak = ?, lastVisit = ?, updatedAt = ? WHERE id = ?`,
    )
    .run(member.visits + 1, newStreak, now, now, memberId)
}

export function getMemberTransactions(
  memberId: string,
  limit = 20,
): Array<{ id: string; type: string; pointsDelta: number; description: string; at: number }> {
  const rows = getDb()
    .prepare(
      'SELECT id, type, pointsDelta, description, at FROM member_transactions WHERE memberId = ? ORDER BY at DESC LIMIT ?',
    )
    .all(memberId, limit) as Record<string, unknown>[]
  return rows.map(r => ({
    id: r.id as string,
    type: r.type as string,
    pointsDelta: r.pointsDelta as number,
    description: r.description as string,
    at: r.at as number,
  }))
}

/** Tier thresholds — points needed for each tier. */
export const TIERS = [
  { id: 'dough', label: 'Dough', minPoints: 0, color: '#D4A574', perks: ['Earn 1pt per 10 Kč'] },
  {
    id: 'dumpling',
    label: 'Dumpling',
    minPoints: 500,
    color: '#E83636',
    perks: ['Earn 1.5pt per 10 Kč', 'Free drink on birthday'],
  },
  {
    id: 'noodle',
    label: 'Noodle',
    minPoints: 1500,
    color: '#D97706',
    perks: ['Earn 2pt per 10 Kč', 'Priority seating', 'Free appetizer monthly'],
  },
  {
    id: 'dragon',
    label: 'Dragon',
    minPoints: 5000,
    color: '#7C3AED',
    perks: ['Earn 3pt per 10 Kč', 'VIP events', 'Personal menu', 'Free meal monthly'],
  },
]

export function getTierForPoints(points: string | number): (typeof TIERS)[number] {
  const p = typeof points === 'string' ? parseInt(points, 10) : points
  let tier = TIERS[0]
  for (const t of TIERS) {
    if (p >= t.minPoints) tier = t
  }
  return tier
}

// --- stores repo (multi-store) -------------------------------------------

export interface StoreRow {
  id: string
  name: string
  slug: string
  address: string | null
  phone: string | null
  timezone: string
  currency: string
  isActive: boolean
  settings: string
  createdAt: number
  updatedAt: number
}

function rowToStore(r: Record<string, unknown>): StoreRow {
  return {
    id: r.id as string,
    name: r.name as string,
    slug: r.slug as string,
    address: r.address as string | null,
    phone: r.phone as string | null,
    timezone: r.timezone as string,
    currency: r.currency as string,
    isActive: Boolean(r.isActive),
    settings: r.settings as string,
    createdAt: r.createdAt as number,
    updatedAt: r.updatedAt as number,
  }
}

export function listStores(activeOnly = true): StoreRow[] {
  const where = activeOnly ? 'WHERE isActive = 1' : ''
  return getDb().prepare(`SELECT * FROM stores ${where} ORDER BY createdAt`).all().map(rowToStore)
}

export function getStore(id: string): StoreRow | undefined {
  const row = getDb().prepare('SELECT * FROM stores WHERE id = ?').get(id)
  return row ? rowToStore(row) : undefined
}

export function getStoreBySlug(slug: string): StoreRow | undefined {
  const row = getDb().prepare('SELECT * FROM stores WHERE slug = ?').get(slug)
  return row ? rowToStore(row) : undefined
}

export function createStore(
  name: string,
  slug: string,
  opts: { address?: string; phone?: string; timezone?: string; currency?: string } = {},
): StoreRow {
  const now = Date.now()
  const store: StoreRow = {
    id: `store-${crypto.randomUUID().slice(0, 8)}`,
    name,
    slug,
    address: opts.address ?? null,
    phone: opts.phone ?? null,
    timezone: opts.timezone ?? 'Europe/Prague',
    currency: opts.currency ?? 'CZK',
    isActive: true,
    settings: '{}',
    createdAt: now,
    updatedAt: now,
  }
  getDb()
    .prepare(
      `INSERT INTO stores (id, name, slug, address, phone, timezone, currency, isActive, settings, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      store.id,
      store.name,
      store.slug,
      store.address,
      store.phone,
      store.timezone,
      store.currency,
      1,
      store.settings,
      store.createdAt,
      store.updatedAt,
    )
  return store
}

/** Ensure a default store exists — call on startup. Returns the default store. */
export function ensureDefaultStore(): StoreRow {
  const existing = listStores()
  if (existing.length > 0) return existing[0]
  return createStore('FULALA — Staré Město', 'main', {
    address: 'Kostečná 121/3, Staré Město, Prague',
    phone: '+420 123 456 789',
  })
}
