// POST /api/payments/intent — create a payment intent for an order.
// Body: { orderId, tender, amount? } — amount defaults to the order total.
import { resolveProvider } from "../../utils/payments/provider.ts";
import { getOrder } from "../../utils/db.ts";
import { handle } from "../../utils/handle.ts";
import type { Tender } from "~/utils/types.ts";

export default defineEventHandler(handle(async (event) => {
  const body = await readBody(event);
  const orderId = body?.orderId as string | undefined;
  const tender = (body?.tender as Tender) ?? "stripe";
  if (!orderId) throw new Error("orderId is required");

  const order = getOrder(orderId);
  if (!order) throw createError({ statusCode: 404, message: "order not found" });

  const amount = typeof body?.amount === "number" ? body.amount : order.total;
  const provider = resolveProvider();
  const result = await provider.createIntent({ tender, amount, orderId, metadata: { customerName: order.customerName ?? "" } });

  if (!result.ok) throw createError({ statusCode: 402, message: result.error });
  return { intent: result.value, provider: provider.name };
}));
