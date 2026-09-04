/**
 * Demo fixtures — a static menu + a sample document for offline preview and the
 * renderer verification route. Faithful port of the reference
 * $lib/canvas/fixtures.ts (pure TS). Not imported by production pages.
 */
import { type CategoryView, type MenuItemView, StaticMenuDataSource } from './data'
import { type CanvasDoc, createNode, defaultDoc } from './document'
import { styleForRole } from './typography'

const CATEGORIES: CategoryView[] = [
  {
    name: 'steamed-dumplings',
    displayName: 'Steamed Dumplings',
    displayNameLocal: 'Dušené knedlíčky',
  },
  { name: 'drinks', displayName: 'Drinks', displayNameLocal: 'Nápoje' },
]

const ITEMS: MenuItemView[] = [
  {
    id: 'd1',
    categoryName: 'steamed-dumplings',
    name: 'Pork & Chive',
    nameLocal: 'Vepřové s pažitkou',
    nameChinese: '猪肉韭菜',
    price: '89 Kč',
    allergenCodes: ['1', '6'],
    available: true,
    sortOrder: 1,
  },
  {
    id: 'd2',
    categoryName: 'steamed-dumplings',
    name: 'Prawn Har Gow',
    nameLocal: 'Krevetové har gow',
    nameChinese: '虾饺',
    price: '129 Kč',
    allergenCodes: ['2', '1'],
    available: true,
    sortOrder: 2,
  },
  {
    id: 'd3',
    categoryName: 'steamed-dumplings',
    name: 'Chicken & Mushroom',
    nameLocal: 'Kuřecí s houbami',
    nameChinese: '鸡肉香菇',
    price: '99 Kč',
    allergenCodes: ['1'],
    available: true,
    sortOrder: 3,
  },
  {
    id: 'd4',
    categoryName: 'steamed-dumplings',
    name: 'Vegetable',
    nameLocal: 'Zeleninové',
    nameChinese: '素菜',
    price: '79 Kč',
    allergenCodes: ['1', '6'],
    available: true,
    sortOrder: 4,
  },
  {
    id: 'b1',
    categoryName: 'drinks',
    name: 'Jasmine Tea',
    nameLocal: 'Jasmínový čaj',
    nameChinese: '茉莉花茶',
    price: '45 Kč',
    available: true,
    sortOrder: 1,
  },
  {
    id: 'b2',
    categoryName: 'drinks',
    name: 'Tsingtao Beer',
    nameLocal: 'Pivo Tsingtao',
    price: '59 Kč',
    available: true,
    sortOrder: 2,
  },
]

export const demoData = new StaticMenuDataSource(CATEGORIES, ITEMS)

/** A flow-mode TV-portrait page: title, banner, a dumpling grid. */
export function demoDoc(): CanvasDoc {
  const doc = defaultDoc('demo', 'tv-portrait')
  doc.name = 'Demo — Steamed Dumplings'

  const title = createNode('text', { id: 'title', h: 120 })
  if (title.type === 'text') {
    title.role = 'display'
    title.style = styleForRole('display')
    title.text = 'STEAMED DUMPLINGS'
    title.textLocal = 'Dušené knedlíčky'
  }

  const banner = createNode('banner', { id: 'banner', h: 120 })
  if (banner.type === 'banner') {
    banner.text = 'Fresh, hand-folded daily'
    banner.textLocal = 'Čerstvé, ručně skládané každý den'
  }

  const grid = createNode('foodGrid', { id: 'grid' })
  if (grid.type === 'foodGrid') {
    grid.categoryName = 'steamed-dumplings'
    grid.columns = 1
    grid.photoSize = 'm'
  }

  doc.nodes = [title, banner, grid]
  return doc
}
