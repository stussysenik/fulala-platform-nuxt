// Resolve a member by their NFC card UID.
// The card UID is the "distilled binary" — single token, full identity.
import { getMemberByCard, getMemberTransactions } from "~/server/utils/db.ts";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const cardUid = body?.cardUid as string | undefined;

  if (!cardUid) {
    return { found: false, error: "No card UID provided" };
  }

  const member = getMemberByCard(cardUid);
  if (!member) {
    return { found: false };
  }

  const transactions = getMemberTransactions(member.id, 10);

  return {
    found: true,
    member: {
      id: member.id,
      cardUid: member.cardUid,
      name: member.name,
      email: member.email,
      avatarEmoji: member.avatarEmoji,
      points: member.points,
      lifetimePoints: member.lifetimePoints,
      tier: member.tier,
      visits: member.visits,
      streak: member.streak,
      lastVisit: member.lastVisit,
      createdAt: member.createdAt,
      storeId: member.storeId,
    },
    transactions,
  };
});
