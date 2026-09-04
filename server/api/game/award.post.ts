// POST /api/game/award — award XP after an order (server-authoritative)

import { evaluateAchievements, levelForXp, xpForOrder } from '~/utils/game.ts'
import { resolveUser } from '../../utils/auth.ts'
import { getGameProfile, upsertGameProfile } from '../../utils/db.ts'

export default defineEventHandler(async event => {
  const auth = event.node?.req?.headers?.authorization
  const token = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7) : null
  const user = token ? resolveUser(token) : null
  if (!user) throw createError({ statusCode: 401, message: 'authentication required' })

  const body = await readBody(event)
  const lineCount = Math.max(1, Math.min(20, body?.lineCount ?? 1))
  const spendTotal = body?.spendTotal ?? 0
  const categoriesTried = body?.categoriesTried ?? 1
  const now = Date.now()

  const prev = getGameProfile(user.id)
  if (!prev) {
    // First order — create profile
    upsertGameProfile({
      id: user.id,
      kind: 'staff',
      xp: xpForOrder(lineCount),
      level: levelForXp(xpForOrder(lineCount)),
      streak: 1,
      ordersPlaced: 1,
      achievements: [],
      createdAt: now,
      updatedAt: now,
    })
    const profile = getGameProfile(user.id)
    return { profile, leveledUp: levelForXp(xpForOrder(lineCount)) > 1, newAchievements: [] }
  }

  const xpDelta = xpForOrder(lineCount)
  const xp = prev.xp + xpDelta
  const level = levelForXp(xp)
  const leveledUp = level > prev.level

  const next = {
    ...prev,
    xp,
    level,
    streak: prev.streak + 1,
    ordersPlaced: prev.ordersPlaced + 1,
    updatedAt: now,
  }

  const unlocked = evaluateAchievements(next, {
    type: 'order_placed',
    profileId: user.id,
    xpDelta,
    at: now,
    spendTotal,
    categoriesTried,
  })
  next.achievements = [...new Set([...next.achievements, ...unlocked.map(a => a.id)])]

  upsertGameProfile(next)
  const profile = getGameProfile(user.id)

  return {
    profile,
    leveledUp,
    newAchievements: unlocked.map(a => ({ id: a.id, name: a.name, icon: a.icon })),
  }
})
