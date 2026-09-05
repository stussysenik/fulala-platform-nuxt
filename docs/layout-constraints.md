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
paper-app (min-height: 100vh)
  └── paper-app-inner (display: flex, min-height: 100vh, --sidebar-width: 14rem)
        ├── paper-sidebar (width: var(--sidebar-width), height: 100vh, position: sticky, top: 0, flex-col)
        │     ├── StoreSwitcher
        │     ├── paper-actor
        │     ├── paper-sidebar-brand
        │     ├── paper-nav (flex: 1, overflow-y: auto) ← SCROLLABLE
        │     └── paper-sidebar-footer
        ├── paper-sidebar-toggle (position: fixed, left: var(--sidebar-width) - 0.75rem) ← COLLAPSE TOGGLE
        └── paper-main (flex: 1)
              └── paper-page (aspect-ratio: 1/1, width: min(800px, 100%, 100vh - 4rem))
                    └── paper-content
                          ├── PaperBreadcrumb
                          └── paper-content-scroll (flex: 1, overflow-y: auto) ← SCROLLABLE
```

### Invariants

```box
where paper-sidebar always pins-to-viewport   // position: sticky; top: 0 (page scrolls, sidebar doesn't)
where paper-sidebar never overflow            // height: 100vh + overflow: hidden
where no ancestor-of-sidebar clips-sticky     // .paper-app-inner must NOT have overflow: hidden/auto
where paper-nav fits paper-sidebar            // flex: 1 consumes constrained parent
where paper-nav never overlap paper-footer    // footer is outside nav, sibling in flex col
where paper-content-scroll never overflow-page // parent paper-page has overflow: hidden
where paper-main never shrink-below-content   // padding: 2rem min, no width constraint
where paper-page never overflow-viewport      // width: min(800px, 100%, 100vh - 4rem) — square shrinks on short-wide viewports
where toggle never clips-offscreen            // position: fixed (NOT inside sidebar — overflow:hidden would clip it)
where toggle always tracks-sidebar-edge       // left: var(--sidebar-width) - 0.75rem, follows collapse animation
```

### Breakpoints

```box
at tablet(900px) {
  paper-page aspect-ratio auto             // square → full-width
  paper-main padding 1rem                  // tighter
}
at mobile(640px) {
  paper-sidebar width 3.5rem               // icon-only rail (forced)
  paper-nav-label display none             // hide text
  paper-sidebar-toggle display none        // toggle hidden — sidebar already collapsed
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
1. `.paper-sidebar` has a height constraint (`height: 100vh`) AND `overflow: hidden`.
2. `.paper-sidebar` is `position: sticky; top: 0` (pins while page scrolls).
3. **No ancestor of the sidebar** (especially `.paper-app-inner`) has `overflow: hidden` or `overflow: auto` — that clips sticky.

#### #2 — Paper-page square overflows on short-wide viewports (2026-09-05)

**Symptom:** On viewports like 1904×780 (wide but short — common on landscape laptops), the `main.paper-main` content overflows vertically. The page is 800px + 64px padding = 864px tall but the viewport is only 780px. Content below the fold is unreachable.

**Root cause:** `.paper-page` had `aspect-ratio: 1/1` with `max-width: 800px` — it always rendered as an 800×800 square regardless of available height. The existing `@media (max-width: 900px)` breakpoint only catches *narrow* viewports, not *short-wide* ones.

**Fix (2026-09-05):** Changed `.paper-page` width from `width: 100%; max-width: 800px` to `width: min(800px, 100%, calc(100vh - 4rem))`. The `100vh - 4rem` term caps the square by available height (accounting for `.paper-main`'s 2rem vertical padding), so it shrinks on short viewports: 716×716 at 1904×780, full 800×800 at 1904×1080.

**Why it's easy to miss:** Responsive testing usually varies *width*. A square's overflow on a short-wide viewport only shows when you also constrain *height* — most dev screens are tall enough to hide it.

**Guardrail:** When a component uses `aspect-ratio`, always ask "what happens on a short-wide viewport?" — add a `min()` height cap if the element must stay fully visible.

---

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
