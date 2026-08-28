// POST /api/order — place an order (server-authoritative pricing + ledger)
import type { Order, OrderLine } from "~/utils/types.ts";
import { computeTotals, lineUnitPrice, assertTransition, appendEvent, GENESIS_HASH } from "../utils/domain.ts";
import { levelForXp } from "~/utils/game.ts";
import { getMenuItem, insertOrder, updateOrderStatus, appendLedger, ledgerHead, getGameProfile, upsertGameProfile } from "../utils/db.ts";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const { orderType, lines, customerName, tableToken } = body as {
    orderType: Order["orderType"];
    lines: { menuItemId: string; quantity: number; options: { groupKey: string; value: string }[] }[];
    customerName?: string;
    tableToken?: string;
  };

  const now = Date.now();

  // 1. Resolve every line's price from the live menu (never trust client)
  const orderLines: OrderLine[] = lines.map((l) => {
    const item = getMenuItem(l.menuItemId);
    if (!item) throw new Error(`Unknown item: ${l.menuItemId}`);
    if (!item.isAvailable || item.archivedAt) throw new Error(`Item unavailable: ${item.name}`);
    return {
      id: crypto.randomUUID(), menuItemId: item.id, name: item.name,
      unitPrice: lineUnitPrice(item, l.quantity), quantity: l.quantity, options: l.options,
    };
  });

  const totals = computeTotals(orderLines);

  const order: Order = {
    id: crypto.randomUUID(), orderType, status: "pending", channel: "main",
    tableToken, customerName, lines: orderLines, payments: [],
    ...totals, createdBy: "waiter", createdAt: now, dueAt: now,
  };

  // 2. Persist order
  insertOrder(order);

  // 3. Append genesis ledger event
  const head = ledgerHead(order.id) ?? GENESIS_HASH;
  const ev = await appendEvent({ orderId: order.id, type: "order_created", actor: "waiter", at: now, prevHash: head });
  appendLedger(ev);

  // 4. Auto-confirm + ledger the transition
  assertTransition(order.status, "confirmed");
  updateOrderStatus(order.id, "confirmed");
  const head2 = ledgerHead(order.id)!;
  appendLedger(await appendEvent({ orderId: order.id, type: "status_changed", status: "confirmed", actor: "waiter", at: now + 1, prevHash: head2 }));

  // 5. Award game XP
  const existing = getGameProfile("guest_anon");
  const xp = 10 + Math.min(orderLines.length, 5) * 2;
  upsertGameProfile({
    id: "guest_anon", kind: "guest",
    xp: (existing?.xp ?? 0) + xp,
    level: levelForXp((existing?.xp ?? 0) + xp),
    streak: (existing?.streak ?? 0) + 1,
    ordersPlaced: (existing?.ordersPlaced ?? 0) + 1,
    achievements: existing?.achievements ?? [],
    createdAt: existing?.createdAt ?? now, updatedAt: now,
  });

  return { orderId: order.id, total: totals.total, xp };
});
