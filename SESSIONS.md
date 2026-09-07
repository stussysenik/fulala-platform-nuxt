## 2026-09-09 — fiscal-receipt-merge
**Branch:** `feature/fiscal-receipt` → `main` (fast-forward)
**What:** Final cleanup + merge fiscal receipt feature to main
**Done:**
- Reverted `devtools` to `false` in nuxt.config.ts (prod safety)
- Committed remaining source changes: WebView cache disable in dev, auto-print route param on receipt preview, i18n trailing commas
- Discarded uncommitted `swan2/android/build/` artifacts (binary, not source)
- Build passes clean, merged to main
**Status:** merged
**Deploy:** not deployed (needs Vercel deploy)

## 2026-09-09 — fiscal-receipt
**Branch:** `feature/fiscal-receipt`
**What:** Fiscal receipt engine — per-order customer receipts with full legal entity data, dual-currency, silent thermal printing
**Done:**
- **PrintableReceipt component** — browser-rendered fiscal receipt (80mm customer + 58mm kitchen/drink tickets), dual-currency (CZK/EUR), fiscal header (IČO, DIČ, VAT status), tax breakdown
- **Native Kotlin TicketRenderer** — full fiscal layout redesign, 61/61 tests pass. Renders company name, IČO, address, VAT status line, order number, payment method, dual-currency footer
- **Android bridge protocol extended** — JS↔Kotlin JSON now carries fiscal data (company, IČO, DIČ, VAT, exchange rate, order number, payment). Paper width routed by ticket type
- **Receipt preview page** (`/admin/receipt-preview`) — load any order or create test order, preview receipt, print
- **Test order API** (`POST /api/dev/test-order`) — creates realistic multi-department orders, dev-only guard
- **Business info settings** — extended with companyName, ico, dic, vatRegistered, exchangeRate, footerNote. Seeded: EURO-CONSUL, s.r.o., IČO: 28167007
- **Print wiring** — receipt button on bill page, per-order print buttons on board (kitchen/drinks/receipt)
- **DB** — insertOrder persists dailyNumber/dayKey/tableSessionId/customerPhone
**Status:** merged
**Deploy:** not deployed — needs APK rebuild for native thermal testing

## 2026-09-09 — full-menu-and-print-system
**Branch:** `feature/full-menu-and-print-system` → `main` (fast-forward)
**What:** Build the complete Fulala platform — full production menu, department-based ticket routing, customer bill view, kitchen display, waitress view, payment system, print management.
**Done:**
- **Full production menu** (55 items, 7 categories) with EN/CZ/ZH names, allergens, variants, department tags (kitchen/drinks/none)
- **Department-based ticket routing** — TicketRenderer supports KITCHEN/DRINKS/RECEIPT types, each filters items by department
- **Swan2 printer bridge** — `printTicketByType(json, type)` for department-specific prints
- **Customer bill page** (`/bill`) — live order status (polling), pay button, split bill (per-item selection)
- **Kitchen Display System** (`/admin/kitchen`) — dark theme, large touch targets, department filter, New→Preparing→Done
- **Waitress view** (`/admin/waitress`) — all active tables, tap items to mark served, print any ticket type
- **Print management** (`/admin/print-mgmt`) — print history, reprint, printer status
- **Comgate payment** — create intent endpoint + webhook for auto-paid (stub, ready for real integration)
- **Print job queue** — tracks every print request with history
- **DB schema** — department on menu_items + order_lines, variants support
- **Nav** — added Kitchen, Waitress, Print Mgmt with i18n
- **Post-order flow** → redirects to bill page (was order tracker)
**Status:** merged
**Deploy:** not deployed (ready for testing)

## 2026-09-09 — spa-flat-bundle
**Branch:** `feature/spa-flat-bundle` → `main` (fast-forward)
**What:** Switch Nuxt from hybrid SSG/SSR to pure SPA mode with flat bundle — eliminates Android WebView navigation lag on the Swan2.
**Done:**
- Set `ssr: false` in `nuxt.config.ts` — pure client-side rendering, no SSR
- Set `vite.build.rollupOptions.output.inlineDynamicImports: true` — single-file bundle (SvelteKit-style flat structure)
- Removed `routeRules` (SSG/SSR split no longer applies)
- Production build emits ONE JS file (`DA4E8hSX.js`, 6.6 MB) — entire app in a single chunk, no per-route code splitting
- Dev server verified: returns 200, LAN-accessible at `http://192.168.68.72:3000/`
- Build passes clean
**Status:** merged
**Deploy:** not deployed (dev-verified only)

## 2026-09-08 — escpos-core-and-android-bridge
**Branch:** `feature/escpos-core-and-tests` → `feature/escpos-core-and-tests` (fast-forward to main)
**What:** Build the Swan2 Android print bridge — Kotlin WebView app that prints order tickets to USB thermal printer (POS892UEd). Prove core logic with unit tests on any Unix box (no Android SDK needed).
**Done:**
- **`:core` module** (pure Kotlin/JVM, zero Android deps, ~10KB JAR):
  - `EscPos.kt` — ESC/POS command constants (init, align, bold, size, feed, cut)
  - `Model.kt` — Order/OrderItem data classes with total calculation
  - `TicketRenderer.kt` — Order → ESC/POS bytes (58mm receipt layout with header, items, total, footer, cut)
  - 36 unit tests (EscPosTest, ModelTest, TicketRendererTest) — **all pass** via JUnit 5 on any JVM
- **`:android` module** (WebView + USB printer bridge):
  - `MainActivity` — WebView host loading Nuxt app, auto-connects USB printer
  - `PrintBridge` — `@JavascriptInterface` exposing `printTicket(json)`, `printRaw(base64)`, `getStatus()`, `getPrinterName()`
  - `UsbPrinter` — USB Host API → thermal printer (bulk transfer, permission flow)
  - USB device filter — broad-match vendor IDs for common thermal printers
  - Builds to **5.5MB APK** (well under 30MB limit)
- **Build infra:** Gradle wrapper 8.12, AGP 8.7.3, Kotlin 2.1.0; SDK in `/data/android-sdk`, gradle cache in `/data/.gradle`
- `test-runner.sh` — run core tests on any Unix box with kotlinc + JDK
- `swan2/README.md` — architecture docs + web bridge API
**Status:** merged
**Deploy:** not deployed (debug APK at `swan2/android/build/outputs/apk/debug/`)

---

## 2026-09-08 — swan2-dev-access
**Branch:** `feature/swan2-dev-access` → `main` (fast-forward)
**What:** Make the Nuxt dev server reachable from the Swan2 (iMin Swan2 Android POS terminal) browser over LAN.
**Done:**
- Configured `nuxt.config.ts` `devServer: { host: '0.0.0.0', port: 3000 }` so the dev server listens on all network interfaces (was localhost-only — Swan2 couldn't connect).
- Verified dev server starts, binds to `0.0.0.0`, returns 200 from LAN IP `192.168.68.72`.
- Build passes clean.
- Added `docs/swan2-dev-access.md` with connection instructions (find IP → open `http://<ip>:3000` in Swan2 browser).
**Status:** merged
**Deploy:** not deployed (dev-only config change)

## 2026-09-05 — admin-shell-hardening
**Branch:** `feature/sidebar-overflow-containment`
**What:** Fix recurring sidebar overflow *permanently*, sweep remaining binding-mismatch bugs, add collapsible sidebar + responsive main content.
**Done:**
- Root cause of *recurrence*: commit `0e57208` added only layer 1 (`height:100vh; overflow:hidden` on `.paper-sidebar`). Layer 2 (`position:sticky` + removing `overflow:hidden` from `.paper-app-inner`) stayed uncommitted → every deploy/fresh-checkout saw broken behavior.
- Fix layer 1+2 committed as `74bdc8a`.
- Binding-mismatch sweep (underscore prefix broke template bindings): `settings.vue` `saveBrand`/`resetBrand` (`122f165`); `index.vue` `toggleCategory`/`quickToggle` (`0618bb3`). All verified 0 console warnings.
- **Collapsible sidebar** (`08b595e`): edge toggle button (sibling of `<aside>`, not child — avoids overflow clipping), one-click expand/collapse, `--sidebar-width` token animates sidebar+crease+toggle in sync, localStorage persistence, icon-only rail when collapsed. Hidden on mobile.
- **Responsive main** (`08b595e`): `paper-page` uses `width: min(800px, 100%, calc(100vh - 4rem))` so the square shrinks on short-wide viewports (1904×780 → 716×716) instead of overflowing. Full 800×800 on tall viewports.
- Updated `docs/layout-constraints.md` with new invariants, collapsible-sidebar section, and a #2 recurring-bug entry for the short-wide overflow trap.
- Verified live at 1904×780 and 1904×1080: page fits viewport in both, collapse/expand cycle works, state persists across reload. 0 console warnings.
- **Fluid panel** (`90f127e`): removed the `aspect-ratio:1/1` square entirely — it was a responsiveness trap (overflowed on short-wide viewports OR wasted space as a postage stamp with 500px+ gutters). Replaced with fluid `width:100% + max-width:1400px + height:100%`, content scrolls internally. Verified centered + no overflow at 1904×780/1080 and 952×780, collapsed + expanded. Updated `docs/layout-constraints.md` #2 bug entry.
- **Binding-mismatch sweep, full** (`4f88fbd`): console errors on `/admin/qr` revealed the underscore-prefix bug was still systemic — 47 handlers across 16 pages (`qr.vue` `brandVars`/`orderUrl`/`provision`/etc, `events.vue` 9, `settings.vue` 9, `theme.vue` 5, …) defined as `_foo` but bound as `foo` in the template. Token-boundary perl rename (so `_toggle` never bled into `_toggleEventActive`). Re-scan confirmed 0 remaining mismatches. Build green.
- **Single source of truth for collapse** (`b15803a`): the user flagged stale/extra code in the sidebar. The mobile breakpoint had re-declared the *entire* 13-rule icon-only collapse that already lived under `.paper-app-inner--collapsed`, plus a stale `aspect-ratio: auto` reference to a removed property. Removed the duplication — collapse is now ONE class, forced on mobile via a resize handler. Verified: 948×832 expanded (nav 223×517, 12 items, labels visible), 600×830 mobile (icon rail, labels hidden, toggle hidden — all from the one class), 900×832 tablet (fluid panel 812px centered). Toggle expand/collapse cycle works on desktop.
**Status:** merged
**Deploy:** not deployed (merged to `main` at `b15803a`)

## 2026-09-06 — sidebar-nav-height-fix
**Branch:** `feature/sidebar-nav-height-fix`
**What:** Eradicate the "empty sidebar" — nav collapses to ~20px holding 12 invisible items on short viewports. User reported it returns every `pnpm dev`; asked for XState/effect.ts-grade architecture and a permanent fix + regression test.
**Done:**
- **Root cause (CSS, not state):** `.paper-nav` is `flex: 1 1 0%` + `overflow-y: auto`. Per CSS spec a flex item with non-visible overflow gets automatic min-height **0**, so when fixed chrome (actor 63 + brand 126 + footer 126 = 315px) eats the viewport the nav collapses toward 0 instead of staying usable + scrolling. Verified in-browser: 306px viewport → nav 20px / 668px content; 900px → nav 585px (fine). XState/effect.ts rejected — this is a layout bug, adding a state machine would be over-engineering (slop).
- **Fix:** `min-height: 150px` on `.paper-nav` (overrides auto-min-0) + `.paper-sidebar` `overflow-y: auto` safety net (only engages below ~465px viewport; no regression at normal heights). Verified expanded + collapsed rail at 306px and 900px. Build green.
- **Regression test** (`composables/__tests__/sidebar-nav-height.test.ts`): reads the real CSS and asserts the floor exists + matches the contract constant; models the height invariant to prove `nav >= floor` at every viewport 200–1200px. 9 new tests, all green (15/15 total).
- **Docs:** added recurring-bug #3 + updated invariants/guardrails in `docs/layout-constraints.md`.
- **Operational finding:** two *different* Nuxt dev servers (our project + `nuxt-blue-red-and-purple`) are both bound to port 3000 — explains the "works when Claude checks, breaks when I open it" loop. Flagged, not killed (second may be user's other work).
**Status:** merged (pending)
**Deploy:** not deployed

## 2026-09-04 — fix-underscore-template-vars
**Branch:** `feature/menu-builder-xstate` → `main` (merge)
**What:** Fix 500 error on every page — template variables declared with `_` prefix but referenced without it in templates
**Done:**
- Root cause: ~80 `.vue` files declared variables/functions with `_` prefix (e.g. `_locale`, `_game`, `_features`, `_cartOpen`) but templates used them without the prefix (`locale`, `game`, `features`, `cartOpen`)
- Also missing `onMounted` import in `layouts/default.vue`
- Renamed all `_`-prefixed declarations to match template usage across 78 files
- Verified: homepage 200, all public pages 200, admin pages 200, API routes 200
- Build passes clean
**Status:** merged
**Deploy:** https://fulala-platform-nuxt.vercel.app

## 2026-09-04 — menu-audit-trail
**Branch:** `feature/menu-builder-xstate`
**What:** Add a retraceable, hash-chained audit log for every menu CRUD mutation — who changed what, when, with before/after snapshots.
**Done:**
- New `menu_audit` + `menu_audit_head` tables in `server/utils/db.ts` with hash-chained integrity (`sha256(prevHash + canonicalJSON)`)
- `getCurrentActor(event)` resolves the authenticated user from Bearer token (falls back to `system`)
- `recordMenuAudit(input)` appends a signed row and advances the chain head
- `verifyMenuAuditChain()` returns the first broken row or null (tamper detection)
- Instrumented all 9 mutation routes (item/category create/update/delete/toggle/reorder) to record actor + before/after snapshots
- New `server/api/menu/audit.get.ts` — read endpoint, filterable by entity/action/actor/since/limit
- Client: `loadMenuAudit` Effect + `MenuAuditEntry`/`MenuAuditQuery` types in `utils/menu/api.ts`
- XState machine: `auditEntries`/`auditLoading` context + `LOAD_AUDIT` event + `loadingAudit` state
- Admin `pages/admin/menu.vue`: history panel with actor/action filters, action badges, hash display
- Runtime verified on clean dev server: actor filter ✔, action filter ✔, chain integrity ✔, delete-before/after ✔
- Build passes; committed as `d28f361`
**Status:** committed (not yet merged to main)
**Deploy:** not deployed

## 2026-09-02 — pro-qr-ordering
**Branch:** `feature/pro-qr-ordering` → `main` (fast-forward)
**What:** Make QR ordering flow professional — Qerko-grade visual menu, cart, checkout
**Done:**
- Redesigned `pages/order.vue`: sticky header with search button, category nav pills, FAB cart button
- Upgraded `MenuItemCard.vue`: larger 3:2 images, better typography, smooth add animation with ✓ feedback
- Upgraded `MenuCategory.vue`: refined section headers, responsive grid
- Rebuilt `CartDrawer.vue`: premium slide-up panel (mobile) / centered modal (desktop), loading dots animation, error states, success animation
- Polished `order/[id].vue` tracker: cleaner progress rail, refined hero, better typography
- Cleaned up `t/[token].vue` QR landing: minimal loading/error states
- New `MenuSearch.vue`: overlay search with instant local results, debounced input
- New `server/api/menu/search.get.ts`: full-text local search + Brave Search API fallback
- New `server/api/payments/config.get.ts`: Stripe publishable key endpoint
- Updated `server/api/payments/intent.post.ts`: cleaner PaymentIntent creation
- New `server/api/payments/webhook.post.ts`: Stripe webhook handler with signature verification
- Language toggle expanded to CZ/EN/ZH pill-style switcher
- Build passes clean
**Status:** merged
**Deploy:** pending

## 2025-01-22 — sidebar-nav-items-visible
**Branch:** `feature/sidebar-nav-items-visible`
**What:** Sidebar nav items invisible as distinct clickable objects — just transparent text on a semi-transparent background.
**Done:**
- Added card-style treatment to `.paper-nav-item`: white background, `border: 1px solid #E8E8E4`, subtle shadow
- Enhanced hover: red border, elevated shadow, `translateY(-1px)` instead of horizontal shift
- Active state: red tinted background + red border + shadow (clearly distinct)
- Bumped section labels from `0.62rem/#999` to `0.68rem/#777` for readability
- Increased section gap from `0.1rem` to `0.35rem` so each card breathes
**Status:** merged
**Deploy:** not deployed (awaiting dashboard redesign)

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

## 2026-09-03 — qr-ipados-inspector
**Branch:** `feature/qr-ipados-inspector`
**What:** Redesign admin QR page iPadOS-first 3-col inspector + fix QR codes encoding localhost
**Done:**
- Full rewrite `pages/admin/qr.vue`: komorebi-style 3-pane tiler — left rail (areas + table list), center master (one dosed QR hero, math-in-js sizing via ResizeObserver), right rail (revenue + live/completed orders)
- Dimensionless spacing system (`--u` base unit), ≥48px touch targets, fluid type via `clamp()`
- Collapsible rails that reflow on one-click close; information dosing (primary action visible, secondary Rotate/Deactivate behind `⋯` menu)
- Status colors via CSS custom properties; confirmed state uses new `--color-info` (#2563eb) token
- Fixed QR codes encoding localhost: routed all provisioned URLs through `runtimeConfig.public.siteUrl` (defaults to production origin) across 4 API routes + added server-side scan route (`server/routes/t/[token].get.ts`, 302 + cookies)
- Added 35 `admin.qr.*` i18n keys across en/cs/zh; white-label brand theming preserved
- Verified in browser at 1920×834: layout renders, QR images generate, production URLs (zero localhost), EN/CS/中文 localization, table switching, collapse/expand, actions menu all working
- Build passes clean (`nuxt build`)
**Status:** merged
**Deploy:** https://fulala-platform-nuxt.vercel.app

## 2026-09-04 — biome
**Branch:** `feature/biome` (merged to main)
**What:** Adopt Biome as the single formatter + linter, replacing unconfigured ESLint + Prettier
**Done:**
- Installed `@biomejs/biome` 2.5.12, removed `eslint` + `prettier` entirely
- Created `biome.json`: 2-space indent, single quotes, trailing commas, semicolons-as-needed; recommended lint rules with tuned overrides; CSS+JSON formatting; organizeImports assist; git integration
- Added npm scripts: `check`, `check:ci`, `format`, `format:check`
- Reformatted 273 files across the codebase (quotes, semicolons, trailing commas)
- Fixed 13 lint errors: forEach→block bodies, `x && (y=z)` → explicit `if`, favicon `<title>`
- Build passes, all 6 tests green
**Status:** merged
**Deploy:** not deployed (no functional change — formatting/linting only)

## 2026-09-06 — nav-ghost-diagnosis
**Branch:** `feature/sidebar-nav-height-fix`
**What:** Sidebar nav + settings list "not showing" — binary-tree diagnosis
**Done:**
- Root cause #0 (why all previous fixes "failed"): port 3000 serves `nuxt-blue-red-and-purple` dev server (PID 52196), NOT fulala — browser pointed at wrong app (`/admin` 404s there). Fulala dev runs on :3001, SSR there renders full nav (verified via curl).
- Root cause #1: `pages/admin/settings.vue` had no `definePageMeta({ layout: 'admin' })` (only admin page without it) → rendered in default layout (`div.min-h-screen > main.flex-1`), exactly matching reporter's selector. Added.
- Root cause #2: 3 underscore mismatches missed by 4f88fbd sweep — `_cancelEditLabel`/`cancelEditLabel`, `_pickIcon`/`pickIcon`, `_vFocus`/`v-focus`. Renamed to match template.
- Hardened `loadFromStorage()` with `sanitizeStored()`: stale-schema entries (missing sectionId/visible/icon, renamed sections, garbage, orphan ids) repaired/dropped so stale localStorage can never blank sidebar; explicit `visible:false` still respected.
- Rewrote `useNavCustomization.test.ts` to import the REAL composable (was testing a duplicated copy); 7 tests incl. stale-payload cases. Full suite 16/16 green, `nuxt build` passes.
- Note: `biome check` is broken repo-wide by pre-existing `biome.json` unknown key `css` (from biome session, untouched).
**Status:** committed (0f233de), not merged
**Deploy:** not deployed

## 2026-09-06 — menu-red-brand-fix
**Branch:** `feature/menu-category-binding-fix` → `main` (fast-forward)
**What:** Deployed site showed BLUE accents on menu/order surfaces — should be Fulala RED. User reported deploy "still not working".
**Done:**
- **Root cause (CSS, not deploy):** `[data-design="ordering"]` redefines `--color-accent` to `#2563eb` (blue). All 6 customer menu surfaces referenced `var(--color-accent)` for lines/prices/badges/CTAs → blue. The red fix existed only as uncommitted working-tree changes, so every deploy stayed blue.
- **Fix:** 6 surfaces (`MenuCategory`, `MenuItemCard`, `MenuSearch`, `CartDrawer`, `menu.vue`, `order.vue`) now use `--color-fulala-red` (`#e83636`, never overridden per-scope). Hardcoded hex/rgba moved to tokens; shadows via `color-mix`.
- **Design-system gate** (`composables/__tests__/design-system.test.ts`, new): red-brand check (no `accent`/hardcoded colors on menu surfaces), template-binding integrity (CLAUDE.md §7) across all pages/components/layouts, token-resolution check. Fixed 2 gate false positives (`.value`/`.checked` prop reads after `($event.target as X)`).
- **Binding sweep:** 50 real `_foo`-vs-`foo` mismatches across 31 files renamed (`handleLogin` on account/login, canvas editor 8 handlers, 7× `_emit`→`emit` relays, contact/reserve/forms…). All were silent production no-ops.
- Verified: 129/129 tests green, `nuxt build` clean, merged to `main`, deployed to production.
**Status:** merged
**Deploy:** https://fulala-platform-nuxt.vercel.app (verified live: `--color-fulala-red:#e83636` in entry CSS, MenuCategory `border-bottom:3px solid var(--color-fulala-red)`, 0 `color-accent` refs; `/`, `/menu`, `/order`, `/api/menu` all 200)
