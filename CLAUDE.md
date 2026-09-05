# CLAUDE.md — Project Operating Manual

This document is the **binding workflow contract** for every AI-assisted session on this project. Follow it without exception.

---

## 1. Branch Philosophy

| Branch | Purpose | Protection |
|---|---|---|
| `main` | Production-ready, deployable at all times | **Protected** — never commit directly |
| `feature/<slug>` | One unit of work (a feature, fix, or spike) | Merged to `main` when done |
| `hotfix/<slug>` | Urgent production fix | Branched from `main`, merged back |

**Rules:**
- `main` is always green and deployable. Every commit on `main` is a release candidate.
- One branch = **one** coherent piece of work. No "while I'm here" side quests on the same branch.
- Branch names: `feature/tv-routing-fix`, `feature/qr-offline`, `hotfix/vercel-db-path`.
- Merge to `main` only when the work is complete, builds pass, and it's verified.

---

## 2. Session Workflow (mandatory)

Every session follows this exact sequence:

### Step 1 — Ask where to work
**Before doing anything else**, ask the user:
> "What do you want to work on?"

Wait for their answer. Do not assume, do not continue a previous task unless they explicitly say so.

### Step 2 — Create the branch
```bash
git checkout -b feature/<slug> main
```
Use a descriptive slug based on what the user said.

### Step 3 — Do the work
- Make focused commits with clear messages
- Each commit = one logical change
- Commit message format: `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`

### Step 4 — Verify
- Build passes: `npx nuxt build`
- No broken imports or type errors
- Changes are coherent and complete

### Step 5 — Merge to main
```bash
git checkout main
git merge feature/<slug> --no-edit
```
Then deploy and verify the live URL.

### Step 6 — Log the session
Append an entry to `SESSIONS.md` (see Section 3).

---

## 3. Session Tracking — SESSIONS.md

Every session gets one entry in `SESSIONS.md` with this format:

```markdown
## YYYY-MM-DD — <slug>
**Branch:** `feature/<slug>`
**What:** <one sentence — what was requested>
**Done:** <bullet list of what changed>
**Status:** merged / WIP / abandoned
**Deploy:** <live URL or "not deployed">
```

This creates an auditable trail of every hour spent on the project — what was asked, what was done, and where it landed.

---

## 4. Git Hygiene

- **Never** commit `.db` files (they're in `.gitignore`)
- **Never** commit `.output/` or `.nuxt/`
- **Never** commit directly to `main`
- Always `git status` before staging to avoid surprises
- `pnpm-lock.yaml` changes are expected when deps change — commit them

---

## 5. Deployment

- Production: `npx vercel deploy --prod --yes`
- Live URL: `https://fulala-platform-nuxt.vercel.app`
- Always smoke-test after deploy: homepage, key API routes, key pages

---

## 6. Tech Stack (reference)

- **Framework:** Nuxt 3 (hybrid SSG + SSR)
- **Styling:** UnoCSS + CSS custom properties (tokens in `assets/css/tokens.css`)
- **Database:** SQLite via `node:sqlite` (serverless: `/tmp/data` on Vercel)
- **Auth:** Session-based (see `server/utils/auth.ts`)
- **Key surfaces:** TV signage (`/[slug]`), QR ordering (`/t/[token]`), admin (`/admin/*`)

---

## 7. Binding-Mismatch Rule (Vue `<script setup>`)

**A function referenced in the template MUST be defined with the exact same name in `<script setup>` — no underscore prefix.**

```vue
<!-- template -->
<form @submit.prevent="handleSubmit">   <!-- references "handleSubmit" -->
```

```ts
// script — WRONG. "_handleSubmit" is NOT exposed to the template as "handleSubmit".
async function _handleSubmit() { ... }   // ← silent no-op on submit

// script — CORRECT.
async function handleSubmit() { ... }    // ← template binding resolves
```

In Vue 3 `<script setup>`, top-level bindings are exposed to the template **by their declared name**. A leading underscore creates a different binding — the template reference resolves to `undefined`, and the handler silently does nothing (no console error in production builds).

**This has caused recurring login/logout breakage (see commits `98d0727`).**

- When renaming a handler, grep the template for the old name and update both sides.
- Never prefix handler names with `_` unless they are purely internal and never referenced in the template.
- If a function is only called internally (not in the template), the `_` prefix is appropriate — but then it must NEVER appear in a template binding.

## 8. Layout Constraint Ledger (`docs/layout-constraints.md`)

**Before merging any layout or structural CSS change, read `docs/layout-constraints.md` and verify every `where` invariant still holds.**

This file tracks:
- The flexbox containment chain for each layout
- Declarative invariants (`where <box> never overflow`)
- A **recurring bug ledger** — every time a layout bug resurfaces, it gets logged with root cause so future sessions don't rediscover it

**The overflow trap:** When you see `overflow-y: auto` in CSS, trace UP to find the height constraint. If no ancestor has `height`/`max-height` + `overflow: hidden`, the scrollbar is decorative. This has caused the sidebar nav bug 6+ times.

Adding a new layout? Write the box-tree and invariants in `docs/layout-constraints.md` before merging.

## 9. Key Files

| File | Role |
|---|---|
| `server/utils/db.ts` | DB connection, schema, all repositories |
| `server/db/seed.ts` | Core data seeding (exported `seedCoreData()`) |
| `server/plugins/startup.ts` | Cold-start auto-seed on serverless |
| `server/utils/qr.ts` | QR provisioning + scan→session flow |
| `pages/[slug].vue` | TV signage page |
| `pages/t/[token].vue` | QR landing → order flow |
| `nuxt.config.ts` | Hybrid rendering rules |
