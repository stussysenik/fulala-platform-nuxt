// Design-system lint — tokens.css is the single source of truth.
//
// Enforces three contracts without any new dependency (no StyleX — it is
// React-only with no Vue SFC support; tokens.css + this test IS the gate):
//   1. RED BRAND: customer menu/order surfaces use --color-fulala-red for
//      lines, prices, badges and CTAs — never --color-accent (blue inside
//      the ordering scope), and never hardcoded non-neutral colors.
//   2. BINDING INTEGRITY (CLAUDE.md §7): every identifier called from a
//      template event binding / v-model must be declared in <script setup>
//      (or be a prop / v-for alias). Underscore-prefixed renames silently
//      no-op in production — this test fails instead.
//   3. TOKEN RESOLUTION: every var(--x) WITHOUT a fallback must resolve to
//      a token defined in tokens.css (or file-locally). Fallbacks are
//      explicit degradation and are allowed.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

// Files the red-brand contract applies to.
const MENU_SURFACES = [
  'components/MenuCategory.vue',
  'components/MenuItemCard.vue',
  'components/MenuSearch.vue',
  'components/CartDrawer.vue',
  'pages/menu.vue',
  'pages/order.vue',
]

// Neutral colors that are NOT brand — allowed literally (shadows, overlays,
// white text on brand fills). Everything else must come from tokens.css.
const NEUTRAL_HEX = new Set(['fff', 'ffffff', '000', '000000'])
function isNeutralColor(match: string): boolean {
  const m = match.toLowerCase()
  if (m.startsWith('#')) return NEUTRAL_HEX.has(m.slice(1))
  // rgba()/rgb() — only pure black / pure white channels allowed
  const nums = m.replace(/rgba?\(|\)/g, '').split(',').map(s => s.trim())
  const channels = nums.slice(0, 3).map(Number)
  const allZero = channels.every(n => n === 0)
  const allMax = channels.every(n => n === 255)
  return allZero || allMax
}

function walkVue(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (['node_modules', '.nuxt', '.output', 'dist', '.git', '.vercel'].includes(entry)) continue
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) walkVue(full, out)
    else if (entry.endsWith('.vue')) out.push(full)
  }
  return out
}

function lineOf(src: string, index: number): number {
  return src.slice(0, index).length - src.slice(0, index).replace(/\n/g, '').length + 1
}

function styleBlocks(src: string): string[] {
  const blocks: string[] = []
  const re = /<style[^>]*>([\s\S]*?)<\/style>/g
  let m: RegExpExecArray | null
  while ((m = re.exec(src)) !== null) blocks.push(m[1])
  return blocks
}

describe('design system — red brand on menu surfaces', () => {
  for (const rel of MENU_SURFACES) {
    it(`${rel}: no var(--color-accent) — brand accents must be fulala-red`, () => {
      const src = readFileSync(join(ROOT, rel), 'utf8')
      expect(src, `${rel} must not reference --color-accent (blue in ordering scope)`).not.toContain(
        'var(--color-accent)',
      )
    })

    it(`${rel}: no hardcoded non-neutral colors — use tokens.css`, () => {
      const src = readFileSync(join(ROOT, rel), 'utf8')
      const haystacks = [...styleBlocks(src)]
      // inline style="..." bindings can also smuggle colors in
      const inline = /style="([^"]*)"/g
      let m: RegExpExecArray | null
      while ((m = inline.exec(src)) !== null) haystacks.push(m[1])
      const colorRe = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g
      const violations: string[] = []
      for (const hay of haystacks) {
        let c: RegExpExecArray | null
        while ((c = colorRe.exec(hay)) !== null) {
          if (!isNeutralColor(c[0])) violations.push(`${lineOf(src, src.indexOf(hay) + c.index)}: ${c[0]}`)
        }
      }
      expect(violations, `${rel} has hardcoded colors — move them to tokens.css`).toEqual([])
    })
  }
})

describe('design system — template binding integrity (CLAUDE.md §7)', () => {
  const TYPE_KEYWORDS = new Set([
    'string', 'number', 'boolean', 'void', 'null', 'undefined', 'never', 'unknown', 'any',
    'true', 'false', 'Array', 'Record', 'Partial', 'Pick', 'Omit', 'Date',
  ])
  const TEMPLATE_GLOBALS = new Set([
    '$event', 'Math', 'Date', 'JSON', 'Object', 'Array', 'String', 'Number', 'Boolean',
    'Intl', 'console', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
    'fetch', '$fetch', 'structuredClone', 'parseInt', 'parseFloat', 'isNaN',
    'Infinity', 'NaN', 'true', 'false', 'null', 'undefined', 'this',
    // Browser globals usable directly in templates.
    'window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'location', 'history',
    'requestAnimationFrame', 'cancelAnimationFrame',
    // Nuxt auto-imports resolve in templates — no declaration needed.
    'navigateTo', 'useRoute', 'useRouter', 'useHead', 'useSeoMeta', 'useAsyncData', 'useFetch',
    'useLazyAsyncData', 'useLazyFetch', 'useState', 'useCookie', 'useRuntimeConfig',
    'useNuxtApp', 'abortNavigation', 'createError', 'showError', 'clearError',
    'refreshNuxtData', 'useRequestURL', 'useRequestHeaders', 'prefetchComponents',
    // DOM types used in `as` casts inside bindings.
    'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement',
    'HTMLButtonElement', 'HTMLDivElement', 'Element', 'Event', 'InputEvent',
    'KeyboardEvent', 'MouseEvent', 'Node',
  ])

  function declaredNames(script: string): Set<string> {
    const names = new Set<string>()
    for (const m of script.matchAll(/(?:function|const|let|var)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1])
    // Destructured declarations: const { a, b: c } = … / const [a, b] = …
    for (const m of script.matchAll(/(?:const|let|var)\s*{([^}]*)}\s*=/g)) {
      for (const part of m[1].split(',')) {
        const bound = part.split(':').pop()!.split('=')[0].trim()
        if (/^[A-Za-z_$][\w$]*$/.test(bound)) names.add(bound)
      }
    }
    for (const m of script.matchAll(/(?:const|let|var)\s*\[([^\]]*)\]\s*=/g)) {
      for (const part of m[1].split(',')) {
        const bound = part.split('=')[0].trim().replace(/^\.\.\./, '')
        if (/^[A-Za-z_$][\w$]*$/.test(bound)) names.add(bound)
      }
    }
    for (const m of script.matchAll(/import\s+([A-Za-z_$][\w$]*)\s*,?\s*(?:{|from)/g)) names.add(m[1])
    for (const m of script.matchAll(/import\s*{([^}]*)}/g)) {
      for (const part of m[1].split(',')) {
        const alias = part.trim().split(/\s+as\s+/).pop()!.trim()
        if (/^[A-Za-z_$][\w$]*$/.test(alias)) names.add(alias)
      }
    }
    // defineProps<{ key: Type }> — keys are directly visible in the template
    const propsStart = script.indexOf('defineProps<')
    if (propsStart !== -1) {
      let depth = 0
      let i = script.indexOf('<', propsStart)
      const typeText: string[] = []
      for (; i < script.length; i++) {
        const ch = script[i]
        if (ch === '<') depth++
        if (ch === '>') {
          depth--
          if (depth === 0) break
        }
        typeText.push(ch)
      }
      for (const m of typeText.join('').matchAll(/([A-Za-z_$][\w$]*)\s*\??:/g)) {
        if (!TYPE_KEYWORDS.has(m[1]) && /^[a-z]/.test(m[1])) names.add(m[1])
      }
    }
    for (const m of script.matchAll(/defineProps\(\[([^\]]*)\]\)/g)) {
      for (const q of m[1].matchAll(/['"]([A-Za-z_$][\w$]*)['"]/g)) names.add(q[1])
    }
    return names
  }

  function vForAliases(template: string): Set<string> {
    const aliases = new Set<string>()
    for (const m of template.matchAll(/v-for="([^"]*)"/g)) {
      const left = m[1].split(/\s+in\s+/)[0] ?? ''
      for (const part of left.split(/[(),\s]+/)) {
        const name = part.trim()
        if (/^[A-Za-z_$][\w$]*$/.test(name)) aliases.add(name)
      }
    }
    return aliases
  }

  function handlerRoots(expr: string): string[] {
    // Inline arrow functions and assignments carry their own scope — skip.
    if (expr.includes('=>')) return []
    if (/(^|[^=!<>])=(?!=)/.test(expr)) return []
    let code = expr.replace(/'[^']*'|"[^"]*"|`[^`]*`/g, '')
    // Object-literal keys are not variable references: { ...s.config, title: … }
    code = code.replace(/([{,]\s*)[A-Za-z_$][\w$]*(\s*:)/g, '$1')
    // TS `as` casts: ($event.target as HTMLInputElement) → ($event.target)
    code = code.replace(/\s+as\s+[A-Za-z_$][\w$]*/g, '')
    // DOM prop reads after a parenthesized base are not variable refs:
    // ($event.target).value / ($event.target).checked → ($event.target)
    code = code.replace(/\)\s*\.\s*(value|checked|files)\b/g, ')')
    const roots: string[] = []
    for (const m of code.matchAll(/([A-Za-z_$][\w$]*)(\s*\.\s*[A-Za-z_$][\w$]*)*/g)) roots.push(m[1])
    return roots
  }

  const files = [...walkVue(join(ROOT, 'pages')), ...walkVue(join(ROOT, 'components')), ...walkVue(join(ROOT, 'layouts'))]

  for (const file of files) {
    const rel = file.slice(ROOT.length + 1)
    it(`${rel}: template handlers resolve to script bindings`, () => {
      const src = readFileSync(file, 'utf8')
      const script = (src.match(/<script setup[^>]*>([\s\S]*?)<\/script>/) ?? [])[1] ?? ''
      const template = (src.match(/<template>([\s\S]*?)<\/template>/) ?? [])[1] ?? src
      const declared = declaredNames(script)
      const aliases = vForAliases(template)
      const missing: string[] = []
      const bindingRe = /@[\w.-]+\s*=\s*"([^"]*)"|v-model(?:\.\w+)?\s*=\s*"([^"]*)"/g
      let m: RegExpExecArray | null
      while ((m = bindingRe.exec(template)) !== null) {
        const expr = m[1] ?? m[2] ?? ''
        for (const root of handlerRoots(expr)) {
          if (!declared.has(root) && !aliases.has(root) && !TEMPLATE_GLOBALS.has(root)) {
            missing.push(`"${expr}" → "${root}" is not declared (rename without _ prefix per CLAUDE.md §7)`)
          }
        }
      }
      expect(missing, `${rel} has template bindings with no script declaration`).toEqual([])
    })
  }
})

describe('design system — token resolution', () => {
  function definedTokens(): Set<string> {
    const tokens = new Set<string>()
    const cssFiles: string[] = []
    const collectCss = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        if (['node_modules', '.nuxt', '.output', 'dist'].includes(entry)) continue
        const full = join(dir, entry)
        if (statSync(full).isDirectory()) collectCss(full)
        else if (entry.endsWith('.css')) cssFiles.push(full)
      }
    }
    collectCss(join(ROOT, 'assets'))
    for (const file of cssFiles) {
      const css = readFileSync(file, 'utf8')
      for (const m of css.matchAll(/(--[\w-]+)\s*:/g)) tokens.add(m[1])
    }
    // file-local custom props (set via :style or <style>) are definitions too
    for (const file of walkVue(ROOT)) {
      const src = readFileSync(file, 'utf8')
      for (const block of styleBlocks(src)) {
        for (const m of block.matchAll(/(--[\w-]+)\s*:/g)) tokens.add(m[1])
      }
      for (const m of src.matchAll(/['"]?(--[\w-]+)['"]?\s*:/g)) tokens.add(m[1])
    }
    return tokens
  }

  it('every var(--x) without a fallback resolves to a defined token', () => {
    const tokens = definedTokens()
    const missing: string[] = []
    const roots = ['assets/css', 'pages', 'components', 'layouts']
    const scan = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        if (['node_modules', '.nuxt', '.output', 'dist'].includes(entry)) continue
        const full = join(dir, entry)
        if (statSync(full).isDirectory()) {
          scan(full)
          continue
        }
        if (!/\.(vue|css)$/.test(entry) || entry === 'tokens.css') continue
        const src = readFileSync(full, 'utf8')
        for (const m of src.matchAll(/var\(\s*(--[\w-]+)\s*(,)?/g)) {
          if (!tokens.has(m[1]) && !m[2]) {
            missing.push(`${full.slice(ROOT.length + 1)}:${lineOf(src, m.index!)}: ${m[1]}`)
          }
        }
      }
    }
    for (const r of roots) scan(join(ROOT, r))
    expect(missing, 'undefined tokens without fallback').toEqual([])
  })
})
