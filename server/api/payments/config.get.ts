// GET /api/payments/config — returns the Stripe publishable key for client-side
// Stripe Elements. Only when Stripe is configured.
export default defineEventHandler(() => {
  const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY;
  return {
    stripeConfigured: !!publishableKey,
    publishableKey: publishableKey ?? null,
    currency: "czk",
  };
});
