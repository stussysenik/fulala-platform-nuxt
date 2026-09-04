/**
 * Typography engine — the "fluid feel" layer. Faithful port of the reference
 * $lib/canvas/typography.ts (pure TS).
 *
 * Every piece of text in the canvas is a *role* (display, headline, body,
 * price…), not a pile of ad-hoc font settings. A role carries the things that
 * make lettering feel considered: a modular size scale, tracking, leading,
 * paragraph spacing, an optical measure cap, and case.
 *
 * The product's own typefaces (loaded locally via @fontsource): Cormorant
 * Garamond for display, Inter for running text, DM Mono for labels/tabular
 * numerals.
 */
export type TypeRole = 'display' | 'headline' | 'subhead' | 'body' | 'price' | 'caption' | 'label'
export type TextCase = 'none' | 'upper' | 'lower' | 'title'
export type TextAlign = 'left' | 'center' | 'right' | 'justify'
/** Line-breaking strategy — `balance` for headings, `pretty` for body. */
export type TextWrap = 'normal' | 'balance' | 'pretty'

export interface TypeStyle {
  family: string
  weight: number
  /** Glyph size in DESIGN px (see formats.ts coordinate spaces). */
  size: number
  /** Line-height as a multiple of `size`. */
  leading: number
  /** Letter-spacing (tracking) in em — negative tightens display sizes. */
  tracking: number
  /** Space after a paragraph, in em of the role's size. */
  paragraphSpacing: number
  /** Optical line-length cap in ch; 0 = no cap. */
  measure: number
  textCase: TextCase
  align: TextAlign
  wrap: TextWrap
  /** Tabular (monospaced) figures — keeps price columns aligned. */
  tabular: boolean
}

const SERIF = '"Cormorant Garamond", Georgia, serif'
const SANS = '"Inter", system-ui, sans-serif'
const MONO = '"DM Mono", ui-monospace, monospace'

/** Modular scale: base · ratio^step. Default ratio is the "major third" (1.25). */
export function modularScale(base: number, step: number, ratio = 1.25): number {
  return Math.round(base * ratio ** step)
}

/** Per-role defaults, sized for the TV-portrait reference frame (1080 wide). */
export const TYPE_ROLES: Record<TypeRole, TypeStyle> = {
  display: {
    family: SERIF,
    weight: 700,
    size: modularScale(48, 4),
    leading: 1.02,
    tracking: -0.01,
    paragraphSpacing: 0.3,
    measure: 16,
    textCase: 'none',
    align: 'center',
    wrap: 'balance',
    tabular: false,
  },
  headline: {
    family: SERIF,
    weight: 600,
    size: modularScale(48, 2),
    leading: 1.1,
    tracking: 0,
    paragraphSpacing: 0.3,
    measure: 22,
    textCase: 'none',
    align: 'left',
    wrap: 'balance',
    tabular: false,
  },
  subhead: {
    family: SANS,
    weight: 600,
    size: modularScale(48, 0),
    leading: 1.2,
    tracking: 0.01,
    paragraphSpacing: 0.4,
    measure: 32,
    textCase: 'none',
    align: 'left',
    wrap: 'balance',
    tabular: false,
  },
  body: {
    family: SANS,
    weight: 400,
    size: 36,
    leading: 1.45,
    tracking: 0,
    paragraphSpacing: 0.75,
    measure: 50,
    textCase: 'none',
    align: 'left',
    wrap: 'pretty',
    tabular: false,
  },
  price: {
    family: MONO,
    weight: 500,
    size: 44,
    leading: 1.1,
    tracking: 0.01,
    paragraphSpacing: 0,
    measure: 0,
    textCase: 'none',
    align: 'right',
    wrap: 'normal',
    tabular: true,
  },
  caption: {
    family: SANS,
    weight: 400,
    size: 26,
    leading: 1.35,
    tracking: 0.01,
    paragraphSpacing: 0.5,
    measure: 44,
    textCase: 'none',
    align: 'left',
    wrap: 'pretty',
    tabular: false,
  },
  label: {
    family: MONO,
    weight: 500,
    size: 22,
    leading: 1.1,
    tracking: 0.14,
    paragraphSpacing: 0,
    measure: 0,
    textCase: 'upper',
    align: 'left',
    wrap: 'normal',
    tabular: true,
  },
}

/** A fresh, independently-editable copy of a role's defaults. */
export function styleForRole(role: TypeRole): TypeStyle {
  return { ...TYPE_ROLES[role] }
}

/**
 * Scale a style's metrics from the 1080-wide reference frame to another frame
 * width. Size and absolute-ish metrics scale; em-relative metrics stay put.
 */
const REFERENCE_FRAME_WIDTH = 1080
export function scaleStyleToFrame(style: TypeStyle, frameWidth: number): TypeStyle {
  const k = frameWidth / REFERENCE_FRAME_WIDTH
  return { ...style, size: Math.max(1, Math.round(style.size * k)) }
}

const CASE_TO_CSS: Record<TextCase, string> = {
  none: 'none',
  upper: 'uppercase',
  lower: 'lowercase',
  title: 'capitalize',
}

/** CSS declarations for a text style — the single place style → CSS happens. */
export function styleToCss(style: TypeStyle): Record<string, string> {
  const css: Record<string, string> = {
    'font-family': style.family,
    'font-weight': String(style.weight),
    'font-size': `${style.size}px`,
    'line-height': String(style.leading),
    'letter-spacing': `${style.tracking}em`,
    'text-transform': CASE_TO_CSS[style.textCase],
    'text-align': style.align,
    'text-wrap': style.wrap,
    'text-rendering': 'optimizeLegibility',
    'font-kerning': 'normal',
    'font-feature-settings': style.tabular ? '"tnum" 1, "kern" 1' : '"kern" 1, "liga" 1',
  }
  if (style.measure > 0) css['max-width'] = `${style.measure}ch`
  return css
}

/** Inline `style=""` string for a text node. */
export function styleToInline(style: TypeStyle): string {
  return Object.entries(styleToCss(style))
    .map(([k, v]) => `${k}:${v}`)
    .join(';')
}

/** 8px-rhythm spacing scale — shared gaps/margins. */
export const SPACING = { xs: 8, sm: 16, md: 24, lg: 36, xl: 56, xxl: 88 } as const
export type SpacingToken = keyof typeof SPACING
