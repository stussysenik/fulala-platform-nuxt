// POST /api/order — place an order (server-authoritative pricing + ledger).
// Now session-aware (tableToken -> tableSession) and payment-aware.
import type { Order, OrderLine } from "~/utils/types.ts";
import { computeTotals, lineUnitPrice, assertTransition, appendEvent } from "../utils/domain.ts";
import { levelForXp } from "~/utils/game.ts";
import { parseOrderInput } from "../utils/validate.ts";
import { handle } from "../utils/handle.ts";
import { getMenuItem, insertOrder, updateOrderStatus, appendLedger, getLedgerHead, setLedgerHead, getGameProfile, upsertGameProfile, getTableSession, dayKeyNow, nextOrderNumber } from "../utils/db.ts";
import { resolveProvider } from "../utils/payments/provider.ts";
import { resolveUser } from "../utils/auth.ts";

export default defineEventHandler(handle(async (event) => {
  const input = parseOrderInput(await readBody(event));
  const now = Date.now();

  // 1. Resolve every line's price from the live menu (never trust client)
  const orderLines: OrderLine[] = input.lines.map((l) => {
    const item = getMenuItem(l.menuItemId);
    if (!item) throw new Error(`Unknown item: ${l.menuItemId}`);
    if (!item.isAvailable || item.archivedAt) throw new Error(`Item unavailable: ${item.name}`);
    return {
      id: crypto.randomUUID(), menuItemId: item.id, name: item.name,
      unitPrice: lineUnitPrice(item, l.quantity), quantity: l.quantity, options: l.options ?? [],
    };
  });

  const totals = computeTotals(orderLines);

  // 2. Resolve table session (optional — guest can order without a table).
  //    tableToken is a table-session token emitted by POST /api/qr/scan.
  let tableSessionId: string | undefined;
  let dayKey: string | undefined;
  let dailyNumber: number | undefined;
  if (input.tableToken) {
    const session = getTableSession(input.tableToken);
    tableSessionId = session?.id;
  }
  if (tableSessionId) {
    dayKey = dayKeyNow();
    dailyNumber = nextOrderNumber(dayKey, "main");
  }

  const order: Order = {
    id: crypto.randomUUID(), orderType: input.orderType, fulfilment: input.fulfilment,
    status: "pending", channel: "main",
    tableToken: input.tableToken, tableSessionId, dayKey, dailyNumber,
    customerName: input.customerName, lines: orderLines, payments: [],
    ...totals, createdBy: "waiter", createdAt: now, dueAt: now,
  };

  // 3. Persist order
  insertOrder(order);

  // 4. Append genesis ledger event
  const head = getLedgerHead(order.id);
  const ev = await appendEvent({ orderId: order.id, type: "order_created", actor: "waiter", at: now, prevHash: head });
  appendLedger(ev);
  setLedgerHead(order.id, ev.hash);

  // 5. Auto-confirm + ledger the transition
  assertTransition(order.status, "confirmed");
  updateOrderStatus(order.id, "confirmed");
  const head2 = getLedgerHead(order.id);
  const ev2 = await appendEvent({ orderId: order.id, type: "status_changed", status: "confirmed", actor: "waiter", at: now + 1, prevHash: head2 });
  appendLedger(ev2);
  setLedgerHead(order.id, ev2.hash);

  // 6. Create a payment intent (stub by default, Stripe when configured)
  const provider = resolveProvider();
  const intentResult = await provider.createIntent({ tender: "stripe", amount: totals.total, orderId: order.id });
  const payment = intentResult.ok ? { id: intentResult.value.id, tender: intentResult.value.tender, amount: intentResult.value.amount, status: "pending", createdAt: now } : undefined;

  // 7. Award game XP — per-user when authenticated, guest_anon otherwise
  const authHeader = event.node?.req?.headers?.authorization;
  const token = typeof authHeader === "string" && authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const user = token ? resolveUser(token) : null;
  const profileId = user?.id ?? "guest_anon";
  const profileKind = user ? "staff" : "guest";
  const existing = getGameProfile(profileId);
  const xp = 10 + Math.min(orderLines.length, 5) * 2;
  upsertGameProfile({
    id: profileId, kind: profileKind,
    xp: (existing?.xp ?? 0) + xp,
    level: levelForXp((existing?.xp ?? 0) + xp),
    streak: (existing?.streak ?? 0) + 1,
    ordersPlaced: (existing?.ordersPlaced ?? 0) + 1,
    achievements: existing?.achievements ?? [],
    createdAt: existing?.createdAt ?? now, updatedAt: now,
  });

  return { orderId: order.id, total: totals.total, xp, payment, provider: provider.name };
}));
