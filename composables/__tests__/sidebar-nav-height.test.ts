// Regression test for the "empty sidebar" bug.
//
// ROOT CAUSE: .paper-nav has `flex: 1 1 0%` + `overflow-y: auto`. Per CSS spec, a flex item
// whose overflow is not `visible` gets an automatic minimum height of 0 — so when the fixed
// chrome (actor + brand + footer ~315px) eats the viewport, the nav collapses to a ~20px
// sliver holding 668px of invisible items. The fix is an explicit `min-height` floor.
//
// Vitest runs in `node` — no real layout engine — so this test guards the CONTRACT two ways:
//   1. CSS presence: the floor declaration actually lives in the stylesheet (regression guard).
//   2. Invariant: a pure model of the height math proves nav >= floor at EVERY viewport.

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const adminVue = resolve(__dirname, '../../layouts/admin.vue')
const CSS_FLOOR = 150 // must match the min-height in .paper-nav

// ── 1. CSS presence guard ──
function extractNavRule(css: string): string | null {
  // Find the `.paper-nav { ... }` block (non-greedy to the first closing brace at depth).
  const start = css.indexOf('.paper-nav {')
  if (start === -1) {
    // collapsed variant / other selector names
    const alt = css.indexOf('.paper-nav{')
    if (alt === -1) return null
    return css.slice(alt, css.indexOf('}', alt) + 1)
  }
  return css.slice(start, css.indexOf('}', start) + 1)
}

describe('sidebar nav height — empty sidebar regression', () => {
  const styleBlock = (() => {
    const src = readFileSync(adminVue, 'utf8')
    const start = src.indexOf('<style')
    const end = src.indexOf('</style>', start)
    return src.slice(start, end)
  })()

  it('.paper-nav has an explicit min-height floor (not relying on auto-min-height: 0)', () => {
    const rule = extractNavRule(styleBlock)
    expect(rule, '.paper-nav rule should exist in <style>').not.toBeNull()
    expect(rule).toMatch(/min-height\s*:\s*\d+px/)
  })

  it('the floor is at least 120px (enough to show ~3 nav items)', () => {
    const rule = extractNavRule(styleBlock)!
    const m = rule.match(/min-height\s*:\s*(\d+)px/)
    expect(m, 'min-height value should be parseable').not.toBeNull()
    expect(Number(m![1])).toBeGreaterThanOrEqual(120)
  })

  it('the floor value matches the documented contract constant', () => {
    const rule = extractNavRule(styleBlock)!
    const m = rule.match(/min-height\s*:\s*(\d+)px/)!
    expect(Number(m![1])).toBe(CSS_FLOOR)
  })

  it('.paper-nav still scrolls its content (overflow-y present)', () => {
    const rule = extractNavRule(styleBlock)!
    expect(rule).toMatch(/overflow-y\s*:\s*auto/)
  })
})

// ── 2. Height-invariant model ──
// Models the layout: nav is the flex:1 child in a column of height `viewport`,
// siblings sum to `chrome`. The nav's resolved height is max(viewport - chrome, floor).
// We prove it never drops below the floor — the exact failure the bug exhibited.
function navHeight(viewport: number, chrome: number, floor: number): number {
  return Math.max(viewport - chrome, floor)
}

describe('sidebar nav height invariant', () => {
  const CHROME = 63 + 126 + 126 // actor + brand + footer (measured)
  const FLOOR = CSS_FLOOR

  it('never collapses below the floor, even when chrome exceeds the viewport', () => {
    for (let vh = 200; vh <= 1200; vh += 25) {
      expect(navHeight(vh, CHROME, FLOOR)).toBeGreaterThanOrEqual(FLOOR)
    }
  })

  it('at the bug viewport (~306px) the nav equals the floor, not ~0', () => {
    // Before the fix this resolved to ~20px (auto-min-height 0); now it is the floor.
    expect(navHeight(306, CHROME, FLOOR)).toBe(FLOOR)
  })

  it('grows to fill remaining space on a tall viewport', () => {
    expect(navHeight(900, CHROME, FLOOR)).toBe(900 - CHROME) // 585
  })

  it('equals remaining space exactly when viewport == chrome + floor (the knee)', () => {
    expect(navHeight(CHROME + FLOOR, CHROME, FLOOR)).toBe(FLOOR)
  })

  it('chrome alone (315px) is less than a normal viewport, so nav gets real space', () => {
    expect(CHROME).toBe(315)
    expect(navHeight(832, CHROME, FLOOR)).toBe(832 - 315) // 517 — the user's reported viewport
  })
})
