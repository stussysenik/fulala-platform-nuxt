# Session Log

Every AI-assisted session is logged here — what was requested, what was done, and where it landed.

---

## 2025-01-22 — menu-builder-drag-drop
**Branch:** `feature/menu-sidebar-fix`
**What:** Replace old menu page with drag-and-drop lego-block builder + live TV preview. Fix empty sidebar on mobile.
**Done:**
- Rewrote `pages/admin/menu.vue` as two-pane builder (drag items between categories, reorder, hide/show, quick-add, edit modals)
- Added live TV preview pane using `LayoutRenderer` with real-time data
- Added backend: `reorderCategories`, `setCategoryActive`, `?all=1` on `/api/menu`, `/api/menu/categories/all`
- Refactored `LayoutRenderer` to accept `menu-data` prop (no fetch when data provided)
- Fixed `useNavCustomization` eager-load for client-side hydration
**Status:** merged
**Deploy:** https://fulala-platform-nuxt.vercel.app

---

## 2026-09-02 — visual-builder-dashboard
**Branch:** `feature/visual-builder-dashboard`
**What:** Build a Prismic-like visual builder dashboard — all TV screens on one page, grouped by season, live previews, one-click on/off toggles, real-time updates
**Done:**
- New `season` column on `tv_screens` (migration + interface + CRUD functions)
- 2 new screens: `tv-info` (welcome/info board) + `tv-valentines` (seasonal campaign)
- New canvas docs: welcome canvas (trilingual) + valentines canvas (pink theme, heart banner)
- Complete `visual-builder.vue` rewrite: dashboard view with season groups, live CanvasRenderer thumbnails, ON/OFF toggles, LIVE badges, stats bar
- Editor view: embedded full CanvasEditor with template picker, back navigation
- New API: `GET /api/admin/displays/states` (bulk screen state), `POST /api/admin/displays/toggle` (on/off)
- Real-time TV: `pollingInterval: 5000` on `pages/[slug].vue` so changes land in seconds
- Display management functions: `setDisplayActive`, `isDisplayActive`, `getDisplayStates`
- Seed: 6 TV screens (was 4), all with correct seasons, 4 with published canvases
- Build passes clean, seed verified with real data
**Status:** WIP (not merged — pre-existing working-tree changes need to be separated)
**Deploy:** not deployed

## 2026-09-02 — qr-area-dashboard
**Branch:** `feature/qr-area-dashboard` → `main` (fast-forward)
**What:** Redesign QR admin page — area-first selector with live order analytics
**Done:**
- New API endpoint `GET /api/admin/qr/dashboard` — returns floors with tables, QR codes, and active/past orders joined via `tableToken`, all grouped by floor with stats (revenue, counts, seats)
- Redesigned `pages/admin/qr.vue` — area selector buttons at top (Garden/Downstairs/Upstairs), then two-panel split: QR codes on left, order analytics on right
- QR panel: per-table cards with QR image, generate/rotate/deactivate/download actions
- Orders panel: revenue bar, active orders with status/completed today list
- Seed updated: test orders now use real QR tokens so they link to tables and floors on the dashboard
- Build passes clean, API verified with real data
**Status:** merged
**Deploy:** not deployed

## 2025-11-22 — qr-scan-to-menu
**Branch:** `feature/qr-scan-to-menu` → `main` (fast-forward)
**What:** QR scan should go directly to the menu — no intermediate tap
**Done:**
- Removed the "tap to order" landing card — scanning now auto-redirects to `/order`
- Loading spinner shows during API call, then immediate redirect to menu
- Invalid/inactive codes still show an error page
- Offline scans (table info encoded in URL) also redirect to menu even without a session
- Cleaned up dead CSS (`.mark-ok`, `.table-label`, `.cta`)
- Build passes clean
**Status:** merged
**Deploy:** pending

---

## 2025-08-31 — tv-routing + qr-offline + vercel-deploy
**Branch:** `feature/active-development` → `main` (fast-forward)
**What:** Fix broken TV pages, make QR codes work offline, deploy to Vercel
**Done:**
- Moved `pages/tv/[slug].vue` → `pages/[slug].vue` so `/tv-dumplings` route matches admin links
- Encoded table label + seats in QR URLs (`?t=label&s=4`) for offline-first landing page
- Updated admin QR generation (single + batch) to embed table info
- Fixed Vercel read-only filesystem: DB now uses `/tmp/data` on serverless
- Auto-seed core data on cold start via startup plugin
- Refactored `seed.ts` to export `seedCoreData()` for reuse
- Added `*.db` to `.gitignore`
- Linked + deployed to Vercel
- Smoke-tested: homepage 200, TV page 200, menu API 200, TV screens API 200, QR scan 422
**Status:** merged
**Deploy:** https://fulala-platform-nuxt.vercel.app

## 2025-08-31 — menu-reorder-images-i18n
**Branch:** `main` (direct commits)
**What:** Reorder ability, food images, German locale, test data for blackbox testing
**Done:**
- Admin nav: Menu Items moved to second position (after Dashboard)
- Admin menu page: up/down reorder buttons per item (optimistic + persist)
- Admin menu page: food thumbnails in every row (from imageUrl)
- Admin menu page: language preview toggle (EN/CZ/ZH/DE) with localizedName()
- German (DE) locale: full i18n dictionary (~200 keys), formatMoney for DE
- DB: nameGerman column on menu_items, seed data with all 28 German translations
- Seed: 5 test orders (all statuses for kitchen board), 3 test reservations
- MenuItem type: nameGerman field added
- Build passes clean
**Status:** merged (on main)
**Deploy:** not deployed

---

## 2025-07-14 — catering-page
**Branch:** `feature/catering-page` → `main` (fast-forward)
**What:** Add a B2B catering page with i18n, nav wiring, and DB migration helper
**Done:**
- `refactor: add migrateColumns helper` — safe incremental schema migrations
- `feat(i18n): add catering translations` — en/cs/zh/de for all catering strings
- `feat: add catering / B2B page` — hero, 3 tiers, how-it-works, CTA
- `feat: add catering link to nav + footer, enlarge header`
**Status:** merged
**Deploy:** pending

---

## 2025-08-31 — menu-store-crud
**Branch:** `feature/menu-store-crud` → `main` (fast-forward)
**What:** Full menu management store + system — kindergarten-style meal management
**Done:**
- Created `useMenuStore` composable: singleton reactive store with full CRUD (create/update/archive/toggle/reorder items, create/update categories), all synced to DB
- Added DB functions: `createMenuItem`, `archiveMenuItem` (soft-delete), `createCategory`, `updateCategory`
- Added API endpoints: `POST /api/menu`, `DELETE /api/customizer/:id`, `POST /api/menu/categories`, `PATCH /api/menu/categories/:id`
- Added validation: `parseCreateMenuItem`, `parseCreateCategory`
- Dashboard: live menu items section after quick actions — expandable by category with quick toggle
- Admin menu page: full CRUD modals for dishes (name, local name, Chinese name, price, category, flags) and categories
- Added `createdAt`/`updatedAt` to `MenuItem` type
- Build passes clean
**Status:** merged
**Deploy:** not deployed

## 2025-08-31 — seed-live-menu
**Branch:** `feature/seed-live-menu` → `main` (fast-forward)
**What:** Seed database with exact menu data + images from menu.fulala.cz
**Done:**
- Queried live Convex API (`menu:getFullMenu`) to get exact menu structure
- Downloaded 18 food/drink images from Convex storage to `public/food/`
- Rewrote `server/db/seed.ts`: 7 categories, 28 items with correct EN/CZ/CN names, prices, allergens, images
- Updated admin compose + visual-builder category references to match new slugs
- 4 TV screens: dumplings, noodles, drinks, baos
- Build passes, seed runs clean
**Status:** merged
**Deploy:** not deployed

## 2026-09-02 — fix-login-app-manifest
**Branch:** `feature/fix-login-app-manifest` → `main` (fast-forward)
**What:** Fix broken login — client-side JS completely non-functional
**Done:**
- Diagnosed: `experimental.appManifest` in Nuxt 3.21.x fails to resolve `#app-manifest` virtual module in dev mode, breaking ALL client-side JavaScript
- Disabled `experimental.appManifest: false` in `nuxt.config.ts`
- Verified: login API works, `/api/auth/me` works, login page renders, build passes
**Status:** merged
**Deploy:** not deployed
