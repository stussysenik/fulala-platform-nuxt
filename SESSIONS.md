# Session Log

Every AI-assisted session is logged here — what was requested, what was done, and where it landed.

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
