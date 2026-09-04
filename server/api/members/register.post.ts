// Register a new member (link NFC card to identity).
import { createMember, getMemberByCard } from '~/server/utils/db.ts'

export default defineEventHandler(async event => {
  const body = await readBody(event)
  const { cardUid, name, email, phone, avatarEmoji, storeId } = body

  if (!cardUid) throw createError({ statusCode: 400, statusMessage: 'cardUid required' })
  if (!name) throw createError({ statusCode: 400, statusMessage: 'name required' })

  // Check if card already registered
  const existing = getMemberByCard(cardUid)
  if (existing) {
    return {
      member: {
        id: existing.id,
        cardUid: existing.cardUid,
        name: existing.name,
        tier: existing.tier,
        points: existing.points,
      },
    }
  }

  const member = createMember(cardUid, storeId ?? 'store-main', { name, email, phone, avatarEmoji })
  return {
    member: {
      id: member.id,
      cardUid: member.cardUid,
      name: member.name,
      email: member.email,
      avatarEmoji: member.avatarEmoji,
      points: member.points,
      tier: member.tier,
      visits: member.visits,
      streak: member.streak,
      createdAt: member.createdAt,
      storeId: member.storeId,
    },
  }
})
