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
