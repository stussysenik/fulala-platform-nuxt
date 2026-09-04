// GET /api/menu/search?q=... — full-text menu search across items, descriptions, categories.
// Falls back to Brave Search API if BRAVE_API_KEY is set and no local results found.
import { getDb } from '../../utils/db.ts'
import { handle } from '../../utils/handle.ts'

export default defineEventHandler(
  handle(async event => {
    const query = getQuery(event)
    const q = ((query.q as string) ?? '').trim().toLowerCase()

    if (!q || q.length < 2) return { results: [], source: 'none' }

    // Local search across menu items
    const db = getDb()
    const items = db
      .prepare(`
    SELECT mi.*, c.displayName as categoryName, c.displayNameLocal as categoryNameLocal
    FROM menu_items mi
    LEFT JOIN categories c ON mi.categoryId = c.id
    WHERE mi.archivedAt IS NULL AND mi.isAvailable = 1
  `)
      .all() as any[]

    const localResults = items.filter(item => {
      const searchable = [
        item.name,
        item.nameLocal,
        item.nameChinese,
        item.nameGerman,
        item.description,
        item.signatureEmoji,
        item.categoryName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return searchable.includes(q)
    })

    if (localResults.length > 0) {
      return {
        results: localResults.map(r => ({
          id: r.id,
          name: r.name,
          nameLocal: r.nameLocal,
          nameChinese: r.nameChinese,
          description: r.description,
          price: r.price,
          imageUrl: r.imageUrl,
          signatureEmoji: r.signatureEmoji,
          categoryId: r.categoryId,
          categoryName: r.categoryName,
          categoryNameLocal: r.categoryNameLocal,
          isFeatured: r.isFeatured,
          isGlutenFree: r.isGlutenFree,
          isSweet: r.isSweet,
          isAvailable: r.isAvailable,
        })),
        source: 'local',
      }
    }

    // If no local results and Brave API key is set, try Brave for suggestions
    const braveKey = process.env.BRAVE_API_KEY
    if (braveKey && q.length > 3) {
      try {
        const braveRes = (await $fetch('https://api.search.brave.com/res/v1/web/search', {
          headers: { 'X-Subscription-Token': braveKey, Accept: 'application/json' },
          query: { q: `${q} dish food menu restaurant`, count: 3 },
        })) as any
        if (braveRes?.web?.results?.length) {
          return {
            results: [],
            source: 'brave',
            suggestions: braveRes.web.results.map((r: any) => ({
              title: r.title,
              url: r.url,
              description: r.description,
            })),
          }
        }
      } catch {
        // Brave search failed — return empty local results
      }
    }

    return { results: [], source: 'none' }
  }),
)
