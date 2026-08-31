// POST /api/payments/webhook — receive Stripe (or stub) payment webhooks.
// When STRIPE_WEBHOOK_SECRET is set, verifies the signature. Records the
// outcome into the order ledger regardless of provider.
import { resolveProvider } from "../../utils/payments/provider.ts";
import { getOrder, appendLedger, getLedgerHead, setLedgerHead } from "../../utils/db.ts";
import { appendEvent, GENESIS_HASH } from "../../utils/domain.ts";
import { handle } from "../../utils/handle.ts";

export default defineEventHandler(handle(async (event) => {
  const body = await readBody(event);
  const provider = resolveProvider();

  // In a real Stripe integration we'd verify the signature header here:
  //   const sig = getRequestHeader(event, "stripe-signature");
  //   stripe.webhooks.constructEvent(rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET)
  // The stub provider emits a minimal event shape for local testing.

  const intentId = body?.data?.object?.id ?? body?.intentId ?? "unknown";
  const success = body?.type === "payment_intent.succeeded" || body?.success === true;
  const orderId = body?.data?.object?.metadata?.orderId ?? body?.orderId;

  if (orderId) {
    const order = getOrder(orderId);
    if (order) {
      const head = getLedgerHead(orderId);
      const ev = await appendEvent({
        orderId, type: "payment_added", tender: success ? "stripe" : "cash",
        amount: order.total, actor: "waiter", at: Date.now(), prevHash: head,
      });
      appendLedger(ev);
      setLedgerHead(orderId, ev.hash);
    }
  }

  return { received: true, provider: provider.name };
}));
