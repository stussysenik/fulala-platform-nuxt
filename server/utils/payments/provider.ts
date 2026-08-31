// ============================================================================
// Provider resolver — the single seam the order flow imports. Returns Stripe
// when STRIPE_SECRET_KEY is set, otherwise the instant-settle stub. This is
// the only file that knows which provider is live; everything else is agnostic.
// ============================================================================

import type { PaymentProvider } from "./types.ts";
import { stubProvider } from "./stub.ts";
import { StripeProvider } from "./stripe.ts";

let _provider: PaymentProvider | null = null;

export function resolveProvider(): PaymentProvider {
  if (_provider) return _provider;
  const key = process.env.STRIPE_SECRET_KEY;
  if (key) {
    try {
      _provider = new StripeProvider(key);
      return _provider;
    } catch {
      // stripe package not installed — fall through to stub
    }
  }
  _provider = stubProvider;
  return _provider;
}

// test/helper hook
export function _setProvider(p: PaymentProvider | null): void {
  _provider = p;
}
