// GET /api/menu/audit — read the menu audit history (newest first).
// Filterable by entityType, entityId, actorId, action, since, limit.
// Any authenticated user can read the full history — it is the retraceable
// record of who changed what, when, with before/after snapshots.
import { listMenuAudit } from '../../utils/db.ts'

export default defineEventHandler(event => {
  const q = getQuery(event)
  const limit = Math.min(Number(q.limit) || 200, 1000)
  const since = q.since ? Number(q.since) : undefined
  const rows = listMenuAudit({
    entityType: q.entityType as 'item' | 'category' | undefined,
    entityId: q.entityId as string | undefined,
    actorId: q.actorId as string | undefined,
    action: q.action as string | undefined,
    since,
    limit,
  })
  // Parse the JSON snapshots back into objects for the client.
  return {
    entries: rows.map(r => ({
      id: r.id,
      at: r.at,
      actorId: r.actorId,
      actorRole: r.actorRole,
      actorName: r.actorName,
      entityType: r.entityType,
      entityId: r.entityId,
      action: r.action,
      before: r.beforeJson ? JSON.parse(r.beforeJson as string) : null,
      after: r.afterJson ? JSON.parse(r.afterJson as string) : null,
      hash: r.hash,
      prevHash: r.prevHash,
    })),
  }
})
