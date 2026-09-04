#!/usr/bin/env tsx
// ============================================================================
// fulala-port verify — "TypeScript for ports".
// Checks a Nuxt port against its reference Svelte + Port Manifest, reporting
// drift across L0–L4. Never edits; only reports (like tsc).
//
//   tsx ports/verify.ts [manifest-path]      # default: all manifests
//   tsx ports/verify.ts ports/public/home.port.yaml
//
// exit 0 = clean, exit 1 = ≥1 error-severity finding.
// ============================================================================
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import * as yaml from 'js-yaml'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type Severity = 'error' | 'warn' | 'info'
interface Finding {
  layer: string // L0–L4
  severity: Severity
  message: string
  portLoc?: string // file:line
  refLoc?: string
}
interface Manifest {
  port: {
    id: string
    surface: string
    reference: string
    target: string
    design?: { language: string; font_stack?: string[] }
    i18n?: { must_present?: string[] }
    data?: { queries?: any[]; mutations?: any[] }
    structure?: any
    fidelity?: any
    allowed_drops?: string[]
    deviations?: string[]
  }
}
interface RuleLibrary {
  design_languages: Record<
    string,
    { tokens?: Record<string, string>; forbidden_tokens?: string[]; fonts?: Record<string, string> }
  >
  data_layer?: { query_map?: any[] }
}

// ---------------------------------------------------------------------------
// Small extraction helpers (regex-based IR — framework-agnostic enough for L0–L4)
// ---------------------------------------------------------------------------
// Reference sources live in the sibling repo; resolve relative to this dir.
const REF_ROOT = process.env.FULALA_REF_ROOT
  ? resolve(process.env.FULALA_REF_ROOT)
  : resolve('..', 'fulala-platform')

function read(rel: string): string {
  // Reference paths (apps/..., convex/...) resolve against REF_ROOT;
  // port paths (pages/..., ports/...) resolve against cwd.
  const p = rel.match(/^(apps|convex|packages)\//) ? resolve(REF_ROOT, rel) : resolve(rel)
  if (!existsSync(p)) return ''
  return readFileSync(p, 'utf8')
}

function _lines(text: string): string[] {
  return text.split('\n')
}

// i18n keys: Svelte getT().key / $t.key / t("key")  OR  Vue locale.t("key")
function extractI18nKeys(text: string): Set<string> {
  const keys = new Set<string>()
  for (const m of text.matchAll(/\b(?:getT\(\)|\$t|locale\.t|t)\(\s*["'`]([^"'`]+)["'`]/g))
    keys.add(m[1])
  for (const m of text.matchAll(/\b(?:getT\(\)|\$t|locale\.t|t)\(\s*`([^`]+)`/g)) keys.add(m[1])
  return keys
}

// Route-param syntax varies by convention (manifest ":slug", Express "{slug}",
// Vue template literal "${slug}"). A segment is a "param slot" if it opens with
// one of those markers.
function isParam(seg: string): boolean {
  return seg.startsWith(':') || seg.startsWith('{') || seg.startsWith('${')
}

// Compare two request targets (method + path) for equivalence. Two paths match
// when they have the same segment count and every segment is equal OR either
// side is a param slot — so a manifest's "GET /api/tv/:slug" matches a port
// that hardcodes "GET /api/tv/tv-noodles" (a concrete demo slug) or builds the
// path from "${slug}". The method must match; "GET x" only matches a target
// whose method is also GET (or unspecified).
function pathMatches(target: string, candidate: string): boolean {
  const norm = (p: string) => p.trim().replace(/^(GET|POST|PATCH|PUT|DELETE)\s+/, '')
  const t = norm(target)
  const c = norm(candidate)
  // method check: if the target names a method, the candidate must agree.
  const tMethod = target.match(/^(GET|POST|PATCH|PUT|DELETE)\s+/)?.[1]
  const cMethod = candidate.match(/^(GET|POST|PATCH|PUT|DELETE)\s+/)?.[1]
  if (tMethod && cMethod && tMethod !== cMethod) return false
  const ts = t.split('/')
  const cs = c.split('/')
  if (ts.length !== cs.length) return false
  return ts.every((seg, i) => seg === cs[i] || isParam(seg) || isParam(cs[i]))
}

// Normalize a URL path to its param-signature (all param slots -> ":param").
// Used for the reverse query_map lookup where we only need the shape.
function normalizePath(p: string): string {
  return p
    .split('/')
    .map(seg => (isParam(seg) ? ':param' : seg))
    .join('/')
}

// Strip balanced <...> groups (handles nesting, e.g. Record<string, unknown>
// inside useFetch<{ a: Record<string, unknown> }>(...)). Iteratively removes
// innermost pairs until none remain. Applied locally to the data extractors so
// the rest of portText (template HTML) is left intact for L1/L3.
function stripAngleBrackets(text: string): string {
  let prev = text
  let out = text
  do {
    prev = out
    out = out.replace(/<[^<>]*>/g, '')
  } while (out !== prev)
  return out
}

// Data calls: Svelte useQuery(api.X.Y) / useMutation(...)  ;  Vue useFetch / $fetch
function extractQueries(text: string): Set<string> {
  const qs = new Set<string>()
  const clean = stripAngleBrackets(text)
  for (const m of clean.matchAll(/useQuery\((api\.\w+\.\w+)/g)) qs.add(m[1])
  for (const m of clean.matchAll(/(?:useFetch|\$fetch)\s*\(\s*["'`](\/api\/[^"'`]+)/g))
    qs.add(`GET ${m[1]}`)
  return qs
}
function extractMutations(text: string): Set<string> {
  const ms = new Set<string>()
  const clean = stripAngleBrackets(text)
  for (const m of clean.matchAll(/useMutation\((api\.\w+\.\w+)/g)) ms.add(m[1])
  for (const m of clean.matchAll(
    /\$fetch\s*\(\s*["'`](\/api\/[^"'`]+)["'`]\s*,\s*\{[^}]*method:\s*["'](POST|PATCH|PUT|DELETE)/g,
  ))
    ms.add(`${m[2]} ${m[1]}`)
  return ms
}

// Structural outline.
function countH(text: string, tag: string): number {
  return (text.match(new RegExp(`<${tag}[\\s>]`, 'gi')) || []).length
}
function hasLandmark(text: string, tag: string): boolean {
  return new RegExp(`<${tag}[\\s>]`, 'gi').test(text)
}
function countComponents(text: string, name: string): number {
  return (text.match(new RegExp(`<${name}[\\s>/]`, 'gi')) || []).length
}
function hasKeyOnVFor(text: string): boolean {
  return /v-for[\s\S]{0,120}:key/.test(text)
}
function extractInlineStyles(text: string): string[] {
  // capture the RHS of style="..." on elements (not the whole tag)
  const out: string[] = []
  for (const m of text.matchAll(/style="([^"]+)"/g)) out.push(m[1])
  return out
}

// ---------------------------------------------------------------------------
// L0 Route correspondence
// ---------------------------------------------------------------------------
function checkL0(m: Manifest): Finding[] {
  const out: Finding[] = []
  if (!existsSync(resolve(m.port.target)))
    out.push({
      layer: 'L0',
      severity: 'error',
      message: `missing port route: ${m.port.target}`,
      portLoc: m.port.target,
    })
  // reference may be a sibling-repo path; resolve via read()'s REF_ROOT guard
  const refPath = m.port.reference.match(/^(apps|convex|packages)\//)
    ? resolve(REF_ROOT, m.port.reference)
    : resolve(m.port.reference)
  if (!existsSync(refPath))
    out.push({
      layer: 'L0',
      severity: 'warn',
      message: `reference not found (skip ref-side checks): ${m.port.reference}`,
    })
  return out
}

// ---------------------------------------------------------------------------
// L1 Structural
// ---------------------------------------------------------------------------
function checkL1(m: Manifest, refText: string, portText: string): Finding[] {
  const out: Finding[] = []
  const struct = m.port.structure
  if (!struct) return out

  // h1 count — structural equivalence. When the reference is available, the port
  // must match the reference's <h1> count (the real L1 contract); otherwise fall
  // back to the manifest's declared value. This keeps a page whose phases each
  // carry an <h1> (one renders at a time) from false-positing.
  if (struct.h1 !== undefined || refText) {
    const refN = refText ? countH(refText, 'h1') : (struct.h1 ?? 0)
    const n = countH(portText, 'h1')
    if (n !== refN)
      out.push({
        layer: 'L1',
        severity: 'error',
        message: `expected ${refN} <h1> (reference has ${refN}), found ${n}`,
        portLoc: m.port.target,
      })
  }
  // landmarks (reference vs port)
  if (struct.landmarks) {
    for (const lm of struct.landmarks as string[]) {
      if (!hasLandmark(portText, lm))
        out.push({
          layer: 'L1',
          severity: 'error',
          message: `missing landmark <${lm}>`,
          portLoc: m.port.target,
        })
    }
  }
  // required components present — scan the target page AND any declared
  // components (a component used inside another declared component still
  // counts as present; this avoids false positives from decomposition).
  if (struct.components) {
    const componentFiles = struct.components as string[]
    let componentScan = portText
    for (const c of componentFiles) {
      const compPath = `components/${c}.vue`
      if (existsSync(resolve(compPath)))
        componentScan += `\n${readFileSync(resolve(compPath), 'utf8')}`
    }
    for (const c of componentFiles) {
      if (countComponents(componentScan, c) === 0)
        out.push({
          layer: 'L1',
          severity: 'warn',
          message: `component <${c}> not found in port`,
          portLoc: m.port.target,
        })
    }
  }
  // v-for must carry :key
  if (portText.includes('v-for') && !hasKeyOnVFor(portText))
    out.push({
      layer: 'L1',
      severity: 'error',
      message: 'v-for without :key',
      portLoc: m.port.target,
    })

  // link inventory
  if (struct.links && refText) {
    for (const link of struct.links as { text_key: string; href: string }[]) {
      if (!portText.includes(`to="${link.href}"`) && !portText.includes(`href="${link.href}"`))
        out.push({
          layer: 'L1',
          severity: 'warn',
          message: `missing nav link → ${link.href}`,
          portLoc: m.port.target,
        })
    }
  }
  return out
}

// ---------------------------------------------------------------------------
// L2 Data-layer
// ---------------------------------------------------------------------------
function checkL2(m: Manifest, portText: string, rules: RuleLibrary): Finding[] {
  const out: Finding[] = []
  const queries = m.port.data?.queries ?? []
  const mutations = m.port.data?.mutations ?? []
  if (queries.length === 0 && mutations.length === 0) return out

  const portQs = extractQueries(portText)
  const portMs = extractMutations(portText)
  const qmap = rules.data_layer?.query_map ?? []

  for (const q of queries) {
    // the manifest declares a target endpoint; confirm the port fetches it.
    // Segment-wise match: a manifest param slot (":slug") matches ANY concrete
    // port segment ("tv-noodles") or a template-literal build ("${slug}"), so a
    // demo route hardcoding a real slug still satisfies "GET /api/tv/:slug".
    if (q.target) {
      const found = [...portQs].some(pq => pathMatches(q.target, pq))
      if (!found)
        out.push({
          layer: 'L2',
          severity: 'error',
          message: `expected data call ${q.target} not found`,
          portLoc: m.port.target,
        })
    }
  }
  for (const mt of mutations) {
    if (mt.target && !portMs.has(mt.target))
      out.push({
        layer: 'L2',
        severity: 'error',
        message: `expected mutation ${mt.target} not found`,
        portLoc: m.port.target,
      })
  }
  // reverse: flag port fetches with no matching query_map entry (shape invisible = warn).
  // A port path matches a map entry when they're segment-wise equal OR either
  // side is a param slot — so a concrete demo slug "/api/tv/tv-noodles" matches
  // the map entry "GET /api/tv/:slug" (the ":param" slot swallows any segment).
  const mapped = qmap.map(q => q.to)
  // Paths the manifest declares as mutations are intentional data writes — the
  // reverse check only targets reads, so exclude them (otherwise a declared
  // "POST /api/reservations/cancel" gets flagged as an unmatched GET).
  const declaredMutationPaths = new Set(
    mutations.map(mt =>
      normalizePath((mt.target ?? '').replace(/^(GET|POST|PATCH|PUT|DELETE) /, '')),
    ),
  )
  for (const pq of portQs) {
    const path = normalizePath(pq.replace(/^(GET|POST|PATCH|PUT|DELETE) /, ''))
    const inMap = mapped.some(m => pathMatches(m, pq))
    if (path.startsWith('/api/') && !inMap && !declaredMutationPaths.has(path))
      out.push({
        layer: 'L2',
        severity: 'info',
        message: `port fetches ${path} (no query_map entry — confirm shape)`,
      })
  }
  return out
}

// ---------------------------------------------------------------------------
// L3 Design-token leakage
// ---------------------------------------------------------------------------
function checkL3(m: Manifest, portText: string, rules: RuleLibrary): Finding[] {
  const out: Finding[] = []
  const lang = m.port.design?.language
  if (!lang) return out
  const dl = rules.design_languages[lang]
  if (!dl) return out

  // forbidden tokens of the OTHER language leaking into port markup/styles
  const forbidden = dl.forbidden_tokens ?? []
  // Check inline style= usage of forbidden tokens + class usage
  const styleBlocks = extractInlineStyles(portText)
  const cssText = extractStyleBlock(portText)
  const scan = [...styleBlocks, cssText].join('\n')
  for (const tok of forbidden) {
    if (scan.includes(tok))
      out.push({
        layer: 'L3',
        severity: 'error',
        message: `forbidden ${lang} token ${tok} leaks into port`,
        portLoc: m.port.target,
      })
  }

  // value drift: compare token values the port sets vs reference spec
  // (only meaningful if port defines the token in a <style>; we flag mismatch)
  for (const [name, refVal] of Object.entries(dl.tokens ?? {})) {
    const m2 = portText.match(new RegExp(`${name.replace(/[-]/g, '\\-')}\\s*:\\s*([^;]+);`))
    if (m2) {
      const pv = m2[1]
        .trim()
        .replace(/!important/, '')
        .trim()
      if (pv !== refVal && !pv.includes('var('))
        out.push({
          layer: 'L3',
          severity: 'warn',
          message: `token ${name} = "${pv}" (reference "${refVal}")`,
          portLoc: m.port.target,
        })
    }
  }

  // flagship marketing behaviors via fidelity flags
  const f = m.port.fidelity ?? {}
  if (f.text_shadow_on_hero && !portText.includes('text-shadow'))
    out.push({
      layer: 'L3',
      severity: 'error',
      message: 'fidelity: hero missing text-shadow',
      portLoc: m.port.target,
    })
  return out
}

function extractStyleBlock(text: string): string {
  const m = text.match(/<style[^>]*>([\s\S]*?)<\/style>/)
  return m ? m[1] : ''
}

// ---------------------------------------------------------------------------
// L4 i18n completeness
// ---------------------------------------------------------------------------
function checkL4(m: Manifest, portText: string): Finding[] {
  const out: Finding[] = []
  const must = m.port.i18n?.must_present ?? []
  if (must.length === 0) return out
  // Scan the target page AND any components it declares in the manifest —
  // i18n keys correctly rendered by a child component count as present. This
  // keeps a decomposed page from false-positing just because a key moved down
  // into a component.
  const componentFiles = (m.port.structure?.components ?? []) as string[]
  let scanText = portText
  for (const c of componentFiles) {
    const compPath = `components/${c}.vue`
    if (existsSync(resolve(compPath))) scanText += `\n${readFileSync(resolve(compPath), 'utf8')}`
  }
  // A key is "present" if it appears as a string literal anywhere — either a
  // direct locale.t("key") call OR a data literal (titleKey: "key") handed to
  // t() via a variable. Check both the call sites and raw quoted occurrences.
  const callKeys = extractI18nKeys(scanText)
  for (const k of must) {
    const quoted = new RegExp(`["']${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`)
    if (!callKeys.has(k) && !quoted.test(scanText))
      out.push({
        layer: 'L4',
        severity: 'error',
        message: `i18n key "${k}" missing from port`,
        portLoc: m.port.target,
      })
  }
  return out
}

// ---------------------------------------------------------------------------
// Run one manifest
// ---------------------------------------------------------------------------
function verifyManifest(m: Manifest, rules: RuleLibrary): Finding[] {
  const refText = read(m.port.reference)
  const portText = read(m.port.target)
  if (!portText)
    return [
      { layer: 'L0', severity: 'error', message: `port file empty/missing: ${m.port.target}` },
    ]
  return [
    ...checkL0(m),
    ...checkL1(m, refText, portText),
    ...checkL2(m, portText, rules),
    ...checkL3(m, portText, rules),
    ...checkL4(m, portText),
  ]
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------
function findManifests(dir: string): string[] {
  const out: string[] = []
  if (!existsSync(dir)) return out
  for (const f of readdirSync(dir)) {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) out.push(...findManifests(p))
    else if (f.endsWith('.port.yaml')) out.push(p)
  }
  return out
}

function main() {
  const rules = yaml.load(read('ports/fulala-port.rules.yaml')) as RuleLibrary
  const args = process.argv.slice(2)
  const manifests = args.length
    ? [resolve(args[0])]
    : findManifests('ports').filter(p => p.includes('/public/') || p.includes('/components/'))

  let totalErr = 0
  let totalWarn = 0
  const allFindings: { manifest: string; findings: Finding[] }[] = []

  for (const mf of manifests) {
    const m = yaml.load(read(mf)) as Manifest
    const findings = verifyManifest(m, rules)
    allFindings.push({ manifest: basename(mf), findings })
    const errs = findings.filter(f => f.severity === 'error').length
    const warns = findings.filter(f => f.severity === 'warn').length
    totalErr += errs
    totalWarn += warns
  }

  // report
  for (const { manifest, findings } of allFindings) {
    if (findings.length === 0) {
      console.log(`✔ ${manifest}: clean`)
      continue
    }
    console.log(`\n✗ ${manifest}:`)
    for (const f of findings) {
      const loc = f.portLoc ? `  [${f.portLoc}]` : ''
      console.log(`   ${f.severity.toUpperCase()} ${f.layer}: ${f.message}${loc}`)
    }
  }
  console.log(`\n${totalErr} error(s), ${totalWarn} warning(s)`)
  process.exit(totalErr > 0 ? 1 : 0)
}

main()
