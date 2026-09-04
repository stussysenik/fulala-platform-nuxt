/**
 * Menu-data port — how the *deliverable* (renderer/exporter) reads live menu
 * content without knowing it comes from the Nuxt API. Faithful port of the
 * reference $lib/canvas/data.ts (pure TS).
 *
 * The renderer resolves a CanvasDoc against a MenuDataSource to produce pixels.
 * In the app that source is built from the Nuxt menu API; in tests/demo it is a
 * fixed StaticMenuDataSource. The renderer is identical either way, so the same
 * component path serves the editor preview, the TV, and the export.
 */
export interface MenuItemView {
  id: string
  categoryName: string
  name: string
  nameLocal?: string
  nameChinese?: string
  /** Display price string already formatted in the active currency. */
  price: string
  imageUrl?: string
  allergenCodes?: string[]
  available: boolean
  sortOrder: number
}

export interface CategoryView {
  name: string
  displayName: string
  displayNameLocal?: string
  subtitle?: string
}

export interface MenuDataSource {
  categories(): CategoryView[]
  itemsInCategory(categoryName: string): MenuItemView[]
  item(id: string): MenuItemView | undefined
}

/** Fixed data source for tests, Storybook, and offline preview. */
export class StaticMenuDataSource implements MenuDataSource {
  private byId: Map<string, MenuItemView>
  constructor(
    private cats: CategoryView[],
    private items: MenuItemView[],
  ) {
    this.byId = new Map(items.map(i => [i.id, i]))
  }
  categories(): CategoryView[] {
    return this.cats
  }
  itemsInCategory(categoryName: string): MenuItemView[] {
    return this.items
      .filter(i => i.categoryName === categoryName)
      .sort((a, b) => a.sortOrder - b.sortOrder)
  }
  item(id: string): MenuItemView | undefined {
    return this.byId.get(id)
  }
}

// ---------------------------------------------------------------------------
// Live bridge — adapt the Nuxt menu API into a MenuDataSource.
// ---------------------------------------------------------------------------

/** A category + its items as returned by the port's listMenuByCategory(). */
export interface LiveMenuCategory {
  category: {
    id: string
    name: string
    displayName: string
    displayNameLocal?: string
    subtitle?: string
  }
  items: Array<{
    id: string
    name: string
    nameLocal?: string
    nameChinese?: string
    price: number
    imageUrl?: string
    allergens?: string[]
    available?: boolean
    isAvailable?: boolean
    sortOrder: number
  }>
}

/**
 * Build a MenuDataSource from the port's live menu. `formatPrice` turns a raw
 * numeric price into the display string the cards render (currency is a UI
 * concern, so it's injected here rather than baked into the data layer).
 */
export function menuDataSourceFromCategories(
  rows: LiveMenuCategory[],
  formatPrice: (price: number) => string,
): MenuDataSource {
  const cats: CategoryView[] = rows.map(r => ({
    name: r.category.name,
    displayName: r.category.displayName,
    displayNameLocal: r.category.displayNameLocal,
    subtitle: r.category.subtitle,
  }))
  const items: MenuItemView[] = rows.flatMap(r =>
    r.items.map(it => ({
      id: it.id,
      categoryName: r.category.name,
      name: it.name,
      nameLocal: it.nameLocal,
      nameChinese: it.nameChinese,
      price: formatPrice(it.price),
      imageUrl: it.imageUrl,
      allergenCodes: it.allergens,
      available: it.available ?? it.isAvailable ?? true,
      sortOrder: it.sortOrder,
    })),
  )
  return new StaticMenuDataSource(cats, items)
}
