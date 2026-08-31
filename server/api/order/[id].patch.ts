// PATCH /api/order/:id — advance an order's status (kitchen/waiter action).
// Enforces the per-type state machine, records the transition on the hash-chained
// ledger, and (for cancellations) requires a reason. Staff-only.
import { getOrder, updateOrderStatus, appendLedger, getLedgerHead, setLedgerHead } from "../../utils/db.ts";
import { parseTransitionInput } from "../../utils/validate.ts";
import { handle } from "../../utils/handle.ts";
import { assertTransitionForType, transitionRequiresNote, appendEvent } from "../../utils/domain.ts";

export default defineEventHandler(handle(async (event) => {
  const id = getRouterParam(event, "id") ?? "";
  const order = getOrder(id);
  if (!order) throw createError({ statusCode: 404, message: "order not found" });

  const input = parseTransitionInput(await readBody(event));
  const from = order.status;

  // Cancellations need a reason — the ledger must be able to explain why.
  if (transitionRequiresNote(input.status) && !input.reason) {
    throw createError({ statusCode: 422, message: "a reason is required when cancelling" });
  }
  // Type-aware gate: e.g. retail skips `preparing`, terminal statuses are stuck.
  assertTransitionForType(order.orderType, from, input.status);

  updateOrderStatus(id, input.status);

  const head = getLedgerHead(id);
  const ev = await appendEvent({
    orderId: id, type: input.status === "cancelled" ? "cancelled" : "status_changed",
    status: input.status, note: input.reason, actor: order.createdBy, at: Date.now(), prevHash: head,
  });
  appendLedger(ev);
  setLedgerHead(id, ev.hash);

  return { id, status: input.status, hash: ev.hash };
}));
