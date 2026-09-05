# Layout Constraints — Invariants & Bug Ledger

> Borrowed from the box-system constraint model (see `~/data-storage/valoric-one/box-system/skills.md`):
> `where <box> never <violation>` — declarative invariants that must hold for the layout to function.

This file serves two purposes:

1. **Invariants** — declare what *must* be true for each layout (acts as a checklist)
2. **Bug ledger** — every time a layout bug recurs, log it here with root cause so future sessions don't rediscover it

---

## How to use this file

**Before merging any layout change**, grep this file for the layout you touched and verify every `where` constraint still holds in the browser.

**When you fix a bug**, if it's the 2nd+ time seeing it, add a `## Recurring` entry with:
- What the symptom looked like
- The actual root cause (one sentence)
- The fix (the CSS property or structural change)
- Why it keeps coming back (the blind spot)

---

## Layout: `admin.vue` — Paper-folded admin shell

### Structure
```
paper-app (height: 100vh)
  └── paper-app-inner (display: flex, height: 100vh, overflow: hidden, --sidebar-width: 14rem)
        ├── paper-sidebar (width: var(--sidebar-width), height: 100vh, position: sticky, top: 0, flex-col)
        │     ├── StoreSwitcher
        │     ├── paper-actor
        │     ├── paper-sidebar-brand
        │     ├── paper-nav (flex: 1, overflow-y: auto) ← SCROLLABLE
        │     └── paper-sidebar-footer
        ├── paper-sidebar-toggle (position: fixed, left: var(--sidebar-width) - 0.75rem) ← COLLAPSE TOGGLE
        └── paper-main (flex: 1)
              └── paper-page (width: 100%, max-width: 1400px, height: 100%) ← FLUID PANEL
                    └── paper-content
                          ├── PaperBreadcrumb
                          └── paper-content-scroll (flex: 1, overflow-y: auto) ← SCROLLABLE
```

### Invariants

```box
where paper-sidebar always pins-to-viewport   // position: sticky; top: 0 (page scrolls, sidebar doesn't)
where paper-sidebar never clips-content       // height: 100vh + overflow-y: auto (safety net when chrome + nav-floor exceed viewport)
where paper-nav fits paper-sidebar            // flex: 1 consumes constrained parent
where paper-nav never overlap paper-footer    // footer is outside nav, sibling in flex col
where paper-content-scroll never overflow-page // parent paper-page has overflow: hidden
where paper-main never shrink-below-content   // padding: 2rem min, no width constraint
where paper-page fills-available-space        // width: 100% + height: 100% — fluid, capped at max-width: 1400px
where paper-page never overflows               // fluid width + internal scroll; no aspect-ratio to fight the viewport
where inner-contains-all-scroll               // .paper-app-inner is height:100vh + overflow:hidden so content scrolls internally, body never scrolls
where toggle never clips-offscreen            // position: fixed (NOT inside sidebar — overflow:hidden would clip it)
where toggle always tracks-sidebar-edge       // left: var(--sidebar-width) - 0.75rem, follows collapse animation
```

### Breakpoints

```box
at tablet(900px) {
  paper-main padding 1rem                  // tighter gutters on narrower screens
}
at mobile(640px) {
  paper-sidebar-toggle display none        // toggle hidden — sidebar already collapsed
  /* Collapse is forced via JS applying .paper-app-inner--collapsed — which is
     the SAME class the toggle uses. One source of truth: the 13 icon-only rules
     live under .paper-app-inner--collapsed, NOT duplicated here. */
}
```

### Collapsible sidebar

The sidebar toggles between expanded (`--sidebar-width: 14rem`) and collapsed (`--sidebar-width: 3.5rem`) via `.paper-app-inner--collapsed`. State persists to `localStorage['fulala:admin-sidebar-collapsed']`.

```box
where collapsed-hides-labels-only            // icons remain, text/brand/actor hidden — still usable
where collapsed-centers-icons                // nav items + footer justify-content: center
where transition-is-smooth                   // width + left both transition 0.25s ease
where state-persists                         // localStorage restore on mount
```

### Recurring bugs

#### #1 — Sidebar nav overflows / doesn't scroll (2025-01-22 × 3, 2026-09-04, 2026-09-05)

**Symptom:** Nav items below the fold are unreachable — no scrollbar appears, content clips off-screen. On wide-but-short viewports the entire sidebar scrolls off the top of the page.

**Root cause (two layers):**
1. `.paper-sidebar` had no height constraint → `overflow-y: auto` on `.paper-nav` was dead code (the original 2026-09-04 fix added `height: 100vh; overflow: hidden`).
2. `.paper-sidebar` was `position: relative` inside `.paper-app-inner`, so when the main content (paper-page 800px + 64px padding = 864px) exceeds the viewport, the **body scrolls and the sidebar rides off-screen** — taking the nav with it. The nav's internal scroll never even gets a chance to engage because the whole sidebar left the viewport.

**Fix (2026-09-05):**
- `.paper-sidebar` → `position: sticky; top: 0; align-self: flex-start` so it pins to the viewport while the page scrolls.
- `.paper-app-inner` → **removed `overflow: hidden`**. This property was silently killing the sticky positioning: an `overflow: hidden` ancestor creates a clipping context that traps a sticky element, so it could never stick past the parent's bounds. With it removed, the sidebar sticks and `.paper-nav { flex: 1; overflow-y: auto }` handles nav-internal overflow.

**Why it keeps coming back:** The 2026-09-04 fix only addressed layer 1 (nav internal scroll) but not layer 2 (sidebar scrolling away with the page). It also added `overflow: hidden` to `.paper-app-inner`, which later defeats any `position: sticky` attempt. **The scroll trap has two independent failure modes — both must be fixed.**

**Guardrail:** Before merging any sidebar change, verify ALL of:
1. `.paper-sidebar` has a height constraint (`height: 100vh`) AND `overflow-y: auto` (safety-net scroll) with `overflow-x: hidden`.
2. `.paper-sidebar` is `position: sticky; top: 0` (pins while page scrolls).
3. **No ancestor of the sidebar** (especially `.paper-app-inner`) has `overflow: hidden` or `overflow: auto` — that clips sticky.
4. `.paper-nav` has an explicit `min-height` floor (guards against auto-min-height: 0 collapse — see bug #3).

#### #2 — Paper-page overflows on short-wide viewports AND wastes space as a postage stamp (2026-09-05)

**Symptom:** Two faces of the same bug. (a) On 1904×780 the 800×800 square overflowed vertically (864px with padding > 780px). (b) After capping it with `min()`, it became a centered postage stamp — collapsing the sidebar on a wide screen gave 500px+ gutters on each side because the square wouldn't grow into the space.

**Root cause:** `aspect-ratio: 1/1` makes a dimension that *cannot respond to the viewport*. A square can only (a) overflow when there's not enough room, or (b) waste space when there's too much. It has no middle ground. Every patch (min-height cap, max-width tweak) just moved the problem between (a) and (b) — whack-a-mole.

**Fix (2026-09-05):** Removed `aspect-ratio: 1/1` entirely. `.paper-page` is now a fluid panel: `width: 100%` (fills available width) + `max-width: 1400px` (readability cap on huge screens) + `height: 100%` (fills viewport height). Content scrolls internally via `.paper-content-scroll`. It uses space when there's room and shrinks when there's not — no overflow, no wasted gutters.

**Why it's easy to miss:** Responsive testing usually varies *width* on a tall dev monitor, so a square's height problem never shows. Test short-wide (e.g. 1904×780) explicitly.

**Guardrail:** `aspect-ratio` is a responsiveness trap for anything that must stay fully visible. Prefer fluid dimensions (`width/height: 100%` + `max-*` caps) and let content scroll internally.

#### #3 — Sidebar nav collapses to ~20px on short viewports (the "empty sidebar") (2026-09-06)

**Symptom:** After authenticating, the sidebar shows a brand/actor/footer but the nav area is a ~20px sliver — all 12 nav items are in the DOM but invisible and unreachable. The worse the viewport height, the smaller the nav. At ~306px viewport the nav is 20px holding 668px of content.

**Root cause:** `.paper-nav` is `flex: 1 1 0%` with `overflow-y: auto` inside a column whose fixed chrome (actor 63 + brand 126 + footer 126 = **315px**) eats the viewport. Per CSS spec, a flex item whose `overflow` is not `visible` gets an **automatic minimum height of 0** — so when the chrome leaves no remaining space, the nav collapses toward 0 instead of staying usable and scrolling. The `flex-basis: 0%` means it has no content-based floor to resist.

**Fix (2026-09-06):**
- `.paper-nav` → added `min-height: 150px`. An explicit minimum overrides the spec's automatic-min-height-of-0, guaranteeing a usable scroll container at ANY viewport height.
- `.paper-sidebar` → changed `overflow: hidden` to `overflow-x: hidden; overflow-y: auto`. This is the safety net: if even chrome + nav-floor exceed the viewport, the sidebar itself scrolls so nothing is ever clipped. (This only engages below ~465px viewport; at all realistic heights the nav scrolls internally and chrome stays pinned — no regression.)

**Why it's easy to miss:** On a tall dev monitor (900px+) the chrome leaves plenty of room and the nav looks fine. The bug only surfaces on short viewports — laptop screens with DevTools docked, split windows, or `innerHeight` under ~400px. Test short (e.g. 948×350) explicitly.

**Guardrail:** Any flex item with `overflow: auto/hidden` has an automatic min-size of 0 in that axis. If it must stay usable, give it an explicit `min-height` (column) or `min-width` (row). Trace the height budget: fixed siblings + flex child's floor must be <= viewport, else the parent must scroll.

**Regression test:** `composables/__tests__/sidebar-nav-height.test.ts` reads the CSS and asserts the floor exists, and models the height invariant to prove `nav >= floor` at every viewport.

## Layout: Default (`default.vue`)

### Structure
```
└── __nuxt (full viewport, block flow)
      ├── header (sticky)
      ├── <slot /> (main content, grows to fill)
      └── footer
```

### Invariants

```box
where header never overlap main           // sticky positioning, not fixed
where footer never overlap main           // natural block flow, no negative margins
```

---

## Pattern: The Overflow Trap

> **If you see `overflow-y: auto` or `overflow: auto` in CSS, immediately check:**
> 1. Does the element have a constrained parent (height, max-height, or flex-basis)?
> 2. Is the parent a flex column item with `flex: 1`? If so, does *its* parent have a height?
> 3. Is there `overflow: hidden` somewhere in the ancestor chain that would actually trigger scroll?

**The rule:** `overflow: auto` only works when the element's size is bounded. In flexbox, this means tracing up to find where the height constraint actually lives. If you can't find it, the scroll is decorative.

### Known instances to audit

| File | Selector | Has parent constrained? | Status |
|---|---|---|---|
| `layouts/admin.vue:267` | `.paper-nav` | ✅ `.paper-sidebar { height: 100vh; overflow: hidden; position: sticky; top: 0 }` + no `overflow` on `.paper-app-inner` | Fixed 2026-09-05 |
| `layouts/admin.vue:461` | `.paper-content-scroll` | ✅ `.paper-page { overflow: hidden }` | OK |
| `pages/admin/activity.vue:255` | (unknown) | ❓ Needs audit | — |
| `pages/admin/board.vue:165` | (unknown) | ❓ Needs audit | — |
| `pages/admin/menu.vue:792` | (unknown) | ❓ Needs audit | — |
| `pages/admin/menu.vue:1148` | (unknown) | ❓ Needs audit | — |
| `pages/admin/menu.vue:1272` | `.mm-history-list` | ❓ Needs audit | — |
| `pages/admin/qr.vue:801` | (unknown) | Has its own design system | Likely OK |
| `pages/admin/states.vue:183` | `.st-published` | `height: 100%` — but parent chain? | ❓ |

---

## Adding a new layout

When you create a new layout or major page structure:

1. Add a `## Layout: <name>` section above
2. Write the box-tree showing the flex containment chain
3. Declare `where` invariants for every scrollable region
4. Add a breakpoint section if responsive
5. Commit this file alongside the layout change

**No layout change merges without an entry here.** This is the canary — if you can't declare the invariants, you don't understand the layout well enough to modify it safely.
