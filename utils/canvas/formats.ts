/**
 * Page-format library — the set of frames the canvas engine can compose into.
 * Faithful port of the reference $lib/canvas/formats.ts (pure TS, no framework
 * deps). One engine, every output: a TV board, an A4 sheet, an Instagram square
 * and a business card are all just PageFormats with different dimensions, safe
 * areas and export rules.
 *
 * Coordinate spaces (two — keep them straight):
 *   - DESIGN space: CSS pixels at CSS_DPI. This is what the editor canvas and
 *     every node's x/y/w/h are measured in. Always integers.
 *   - EXPORT space: the raster pixels a PNG/PDF is rendered at.
 */
export const CSS_DPI = 96
const MM_PER_INCH = 25.4

/** Millimetres → design pixels (CSS px). */
export function mmToPx(mm: number): number {
  return Math.round((mm * CSS_DPI) / MM_PER_INCH)
}

/** Design pixels → millimetres. */
export function pxToMm(px: number): number {
  return (px * MM_PER_INCH) / CSS_DPI
}

export type FormatGroup = 'tv' | 'print' | 'social' | 'small'
export type Orientation = 'portrait' | 'landscape' | 'square'

export interface PageFormat {
  id: string
  label: string
  group: FormatGroup
  /** Design canvas size in CSS px — the coordinate space nodes live in. */
  px: { width: number; height: number }
  /** Physical size in mm (print formats only); undefined for pure-screen frames. */
  mm?: { width: number; height: number }
  /** Raster DPI used when exporting this format. Screen frames use export scale. */
  dpi: number
  /** Safe-area inset in design px — content is warned if it crosses this. */
  safe: number
  /** Print bleed in mm (0 for screen-only frames). */
  bleedMm: number
  orientation: Orientation
}

function orient(w: number, h: number): Orientation {
  if (w === h) return 'square'
  return w > h ? 'landscape' : 'portrait'
}

/** Build a screen-native format (px is the source of truth). */
function screenFormat(
  id: string,
  label: string,
  group: FormatGroup,
  width: number,
  height: number,
  safe = Math.round(Math.min(width, height) * 0.04),
): PageFormat {
  return {
    id,
    label,
    group,
    px: { width, height },
    dpi: 72,
    safe,
    bleedMm: 0,
    orientation: orient(width, height),
  }
}

/** Build a print format (mm is the source of truth; design px is derived). */
function printFormat(
  id: string,
  label: string,
  group: FormatGroup,
  wMm: number,
  hMm: number,
  { dpi = 300, bleedMm = 3, safeMm = 8 }: { dpi?: number; bleedMm?: number; safeMm?: number } = {},
): PageFormat {
  return {
    id,
    label,
    group,
    px: { width: mmToPx(wMm), height: mmToPx(hMm) },
    mm: { width: wMm, height: hMm },
    dpi,
    safe: mmToPx(safeMm),
    bleedMm,
    orientation: orient(wMm, hMm),
  }
}

/** The catalogue, ordered by group for the format picker. TV portrait is the default. */
export const PAGE_FORMATS: PageFormat[] = [
  screenFormat('tv-portrait', 'TV Portrait', 'tv', 1080, 1920),
  screenFormat('tv-landscape', 'TV Landscape', 'tv', 1920, 1080),
  printFormat('a3-portrait', 'A3 Portrait', 'print', 297, 420),
  printFormat('a4-portrait', 'A4 Portrait', 'print', 210, 297),
  printFormat('a4-landscape', 'A4 Landscape', 'print', 297, 210),
  printFormat('a5-portrait', 'A5 Portrait', 'print', 148, 210),
  screenFormat('square', 'Square (1:1)', 'social', 1080, 1080),
  screenFormat('story', 'Story (9:16)', 'social', 1080, 1920),
  printFormat('dl-flyer', 'DL Flyer', 'small', 99, 210, { safeMm: 5 }),
  printFormat('a6-postcard', 'A6 Postcard', 'small', 105, 148, { safeMm: 5 }),
  printFormat('table-tent', 'Table Tent', 'small', 100, 100, { safeMm: 5 }),
  printFormat('business-card', 'Business Card', 'small', 85, 55, { bleedMm: 2, safeMm: 4 }),
]

const FORMAT_BY_ID = new Map(PAGE_FORMATS.map(f => [f.id, f]))
export const DEFAULT_FORMAT_ID = 'tv-portrait'

export function getFormat(id: string): PageFormat | undefined {
  return FORMAT_BY_ID.get(id)
}

/** Format by id, falling back to the TV-portrait default so callers never hold null. */
export function getFormatOrDefault(id: string): PageFormat {
  return FORMAT_BY_ID.get(id) ?? FORMAT_BY_ID.get(DEFAULT_FORMAT_ID)!
}

export function formatsByGroup(group: FormatGroup): PageFormat[] {
  return PAGE_FORMATS.filter(f => f.group === group)
}

/** Aspect ratio (width / height) of a format's design canvas. */
export function aspectRatio(format: PageFormat): number {
  return format.px.width / format.px.height
}

/**
 * Raster pixel dimensions for an export.
 *   - print formats: millimetres × dpi (bleed included when `withBleed`).
 *   - screen formats: design px × `scale` (default 2 for retina sharpness).
 */
export function exportPixelSize(
  format: PageFormat,
  { scale = 2, withBleed = false }: { scale?: number; withBleed?: boolean } = {},
): { width: number; height: number } {
  if (format.mm) {
    const bleed = withBleed ? format.bleedMm * 2 : 0
    const toPx = (mm: number) => Math.round(((mm + bleed) * format.dpi) / MM_PER_INCH)
    return { width: toPx(format.mm.width), height: toPx(format.mm.height) }
  }
  return {
    width: Math.round(format.px.width * scale),
    height: Math.round(format.px.height * scale),
  }
}
