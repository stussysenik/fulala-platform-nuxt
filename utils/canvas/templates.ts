/**
 * Starter templates — opinionated documents modeled on how mature restaurants
 * actually lay menus out, so a new page begins as a real design, not a blank
 * frame. Faithful port of the reference $lib/canvas/templates.ts (pure TS).
 */
import { type CanvasDoc, type CanvasNode, createNode, defaultDoc } from './document'
import { styleForRole, type TypeRole } from './typography'

function text(id: string, role: TypeRole, body: string, local?: string, h = 110): CanvasNode {
  const node = createNode('text', { id, h })
  if (node.type === 'text') {
    node.role = role
    node.style = styleForRole(role)
    node.text = body
    if (local) node.textLocal = local
  }
  return node
}

function grid(
  id: string,
  opts: Partial<{ photos: boolean; leader: boolean; columns: number; h: number }> = {},
): CanvasNode {
  const node = createNode('foodGrid', { id, h: opts.h ?? 520 })
  if (node.type === 'foodGrid') {
    node.showPhotos = opts.photos ?? true
    node.leader = opts.leader ?? false
    node.columns = opts.columns ?? (opts.photos === false ? 1 : 0)
    node.gap = opts.photos === false ? 8 : 24
  }
  return node
}

export interface MenuTemplate {
  id: string
  label: string
  description: string
  formatId: string
  build(slug: string): CanvasDoc
}

export const TEMPLATES: MenuTemplate[] = [
  {
    id: 'tv-display',
    label: 'TV display (live screen)',
    description:
      'The in-store TV look — FULALA header + a photo menu of one category, bound to live data.',
    formatId: 'tv-portrait',
    build(slug) {
      const doc = defaultDoc(slug, 'tv-portrait')
      doc.name = 'TV display'
      const g = grid('grid', { photos: true })
      if (g.type === 'foodGrid') {
        g.categoryName = 'noodle-soups'
        g.showChinese = true
        g.showPrices = true
      }
      doc.nodes = [
        text('brand', 'display', 'FULALA.CZ', undefined, 120),
        text('heading', 'headline', 'NOODLE SOUPS', 'Polévky s nudlemi', 80),
        g,
      ]
      return doc
    },
  },
  {
    id: 'picture-grid',
    label: 'Picture wall (photos only)',
    description: 'An image-only grid — just the dishes, no text.',
    formatId: 'tv-portrait',
    build(slug) {
      const doc = defaultDoc(slug, 'tv-portrait')
      doc.name = 'Picture wall'
      const g = grid('grid', { photos: true })
      if (g.type === 'foodGrid') {
        g.categoryName = 'noodle-soups'
        g.photosOnly = true
        g.columns = 3
        g.photoSize = 'l'
        g.gap = 16
      }
      doc.nodes = [text('brand', 'display', 'FULALA.CZ', undefined, 120), g]
      return doc
    },
  },
  {
    id: 'photo-board',
    label: 'Photo board',
    description: 'Image-forward TV board — title, banner, a photo grid of one category.',
    formatId: 'tv-portrait',
    build(slug) {
      const doc = defaultDoc(slug, 'tv-portrait')
      doc.name = 'Photo board'
      doc.nodes = [
        text('title', 'display', 'MENU', undefined, 130),
        createNode('banner', { id: 'banner', h: 110 }),
        grid('grid', { photos: true }),
      ]
      return doc
    },
  },
  {
    id: 'list-menu',
    label: 'List menu (Czech jídelna)',
    description: 'Dense categorized list — dotted leaders, right price column. Print-ready A4.',
    formatId: 'a4-portrait',
    build(slug) {
      const doc = defaultDoc(slug, 'a4-portrait')
      doc.name = 'List menu'
      doc.nodes = [
        text('title', 'display', 'JÍDELNÍ LÍSTEK', 'Menu', 120),
        text('h-soups', 'headline', 'Polévky', 'Soups', 70),
        grid('g-soups', { photos: false, leader: true, h: 240 }),
        text('h-mains', 'headline', 'Hlavní jídla', 'Main dishes', 70),
        grid('g-mains', { photos: false, leader: true, h: 520 }),
        text('h-sides', 'headline', 'Přílohy', 'Sides', 70),
        grid('g-sides', { photos: false, leader: true, h: 200 }),
      ]
      return doc
    },
  },
  {
    id: 'weekly-lunch',
    label: 'Weekly lunch (polední menu)',
    description: 'A week header and a row per weekday.',
    formatId: 'a4-portrait',
    build(slug) {
      const doc = defaultDoc(slug, 'a4-portrait')
      doc.name = 'Weekly lunch'
      const days: Array<[string, string]> = [
        ['Pondělí', 'Monday'],
        ['Úterý', 'Tuesday'],
        ['Středa', 'Wednesday'],
        ['Čtvrtek', 'Thursday'],
        ['Pátek', 'Friday'],
      ]
      doc.nodes = [
        text('title', 'display', 'POLEDNÍ MENU', 'Weekly lunch', 110),
        text('week', 'subhead', 'Týden / Week —', undefined, 60),
        ...days.flatMap(([cs, en], i) => [
          text(`d-${i}`, 'headline', cs, en, 58),
          grid(`g-${i}`, { photos: false, leader: true, h: 150 }),
        ]),
      ]
      return doc
    },
  },
  {
    id: 'dim-sum-card',
    label: 'Dim sum card',
    description: 'Classic rolling dim-sum card — numbered items, small/large price tiers.',
    formatId: 'a4-portrait',
    build(slug) {
      const doc = defaultDoc(slug, 'a4-portrait')
      doc.name = 'Dim sum card'
      doc.nodes = [
        text('title', 'display', 'DIM SUM', 'Dim sum', 120),
        text('h-small', 'headline', 'Small plates', undefined, 60),
        grid('g-small', { photos: true, columns: 2, h: 380 }),
        text('h-large', 'headline', 'Large plates', undefined, 60),
        grid('g-large', { photos: true, columns: 2, h: 380 }),
      ]
      return doc
    },
  },
  {
    id: 'drinks-cocktails',
    label: 'Drinks & cocktails',
    description: 'Moody drinks board — cocktail list with prices, non-alcoholic below.',
    formatId: 'tv-portrait',
    build(slug) {
      const doc = defaultDoc(slug, 'tv-portrait')
      doc.name = 'Drinks'
      doc.nodes = [
        text('brand', 'display', 'FULALA.CZ', undefined, 100),
        text('heading', 'headline', 'COCKTAILS', 'Koktejly', 80),
        grid('g-cocktails', { photos: true, columns: 2, h: 480 }),
        text('h-na', 'headline', 'Non-alcoholic', 'Bezalkoholové', 70),
        grid('g-na', { photos: false, leader: true, h: 280 }),
      ]
      return doc
    },
  },
  {
    id: 'dessert-pastry',
    label: 'Dessert display',
    description: 'Photo-forward dessert board — large images, minimal text.',
    formatId: 'tv-portrait',
    build(slug) {
      const doc = defaultDoc(slug, 'tv-portrait')
      doc.name = 'Desserts'
      const g = grid('grid', { photos: true, columns: 3 })
      if (g.type === 'foodGrid') g.photoSize = 'l'
      doc.nodes = [text('title', 'display', 'DESSERTS', 'Dezerty', 120), g]
      return doc
    },
  },
  {
    id: 'tasting-menu',
    label: 'Tasting menu',
    description: 'Fine-dining tasting — one course per row, description.',
    formatId: 'a4-portrait',
    build(slug) {
      const doc = defaultDoc(slug, 'a4-portrait')
      doc.name = 'Tasting menu'
      const courses = ['Amuse', 'Starter', 'Fish', 'Main', 'Dessert']
      doc.nodes = [
        text('title', 'display', 'TASTING MENU', undefined, 130),
        text('subtitle', 'subhead', 'Five courses / Pět chodů', undefined, 60),
        ...courses.flatMap((c, i) => [
          text(`h-${i}`, 'headline', c, undefined, 56),
          grid(`g-${i}`, { photos: false, leader: true, h: 120 }),
        ]),
      ]
      return doc
    },
  },
  {
    id: 'special-event',
    label: 'Special event',
    description: 'Private dining / event card — hero banner, set menu, contact CTA.',
    formatId: 'a4-portrait',
    build(slug) {
      const doc = defaultDoc(slug, 'a4-portrait')
      doc.name = 'Event menu'
      doc.nodes = [
        text('title', 'display', 'PRIVATE DINING', undefined, 140),
        createNode('banner', { id: 'banner', h: 120 }),
        text('h-menu', 'headline', 'Set menu', undefined, 60),
        grid('g-menu', { photos: false, leader: true, h: 400 }),
        text('cta', 'caption', 'Reserve at events@fulala.cz', undefined, 50),
      ]
      return doc
    },
  },
  {
    id: 'kids-menu',
    label: "Kids' menu",
    description: "Playful kids' card — large photos, simple names.",
    formatId: 'a4-landscape',
    build(slug) {
      const doc = defaultDoc(slug, 'a4-landscape')
      doc.name = 'Kids menu'
      doc.nodes = [
        text('title', 'display', 'PRO DĚTI / For kids', undefined, 120),
        grid('grid', { photos: true, columns: 3, h: 500 }),
      ]
      return doc
    },
  },
]

export function getTemplate(id: string): MenuTemplate | undefined {
  return TEMPLATES.find(t => t.id === id)
}
