// ============================================================================
// Server-only domain logic — pricing, order lifecycle, ledger.
// Types imported from shared utils/types.ts.
// ============================================================================

import type { Order, OrderLine, OrderStatus, LedgerEvent, LedgerEventType, Role, Tender, PriceTier } from "~/utils/types.ts";

export const TAX_RATE = 0.15;

export function tierPrice(tiers: PriceTier[], quantity: number): number {
  const eligible = tiers.filter((t) => !Number.isNaN(Number(t.quantity)) && quantity >= Number(t.quantity));
  if (eligible.length === 0) return tiers[0]?.price ?? 0;
  return eligible.reduce((best, t) => (t.price < best ? t.price : best), eligible[0]!.price);
}

export function lineUnitPrice(item: { price: number; priceTiers?: PriceTier[] }, quantity: number): number {
  return item.priceTiers?.length ? tierPrice(item.priceTiers, quantity) : item.price;
}

export function lineTotal(line: OrderLine): number {
  return line.unitPrice * line.quantity;
}

export interface Totals { subtotal: number; tax: number; total: number }

export function computeTotals(lines: OrderLine[]): Totals {
  const subtotal = lines.reduce((s, l) => s + lineTotal(l), 0);
  const tax = Math.round(subtotal * TAX_RATE);
  return { subtotal, tax, total: subtotal + tax };
}

// --- Order lifecycle (pure validation) -----------------------------------

const LIFECYCLE: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["served", "collected", "cancelled"],
  served: [], collected: [], cancelled: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return from !== to && LIFECYCLE[from].includes(to);
}

export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransition(from, to)) throw new Error(`Illegal order transition: ${from} → ${to}`);
}

// --- Hash-chained ledger -------------------------------------------------

async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function canonicalize(input: {
  orderId: string; type: LedgerEventType; status?: OrderStatus; tender?: Tender;
  amount?: number; note?: string; actor: Role; at: number; prevHash: string;
}): string {
  return JSON.stringify({
    orderId: input.orderId, type: input.type, status: input.status ?? null,
    tender: input.tender ?? null, amount: input.amount ?? null, note: input.note ?? null,
    actor: input.actor, at: input.at, prevHash: input.prevHash,
  });
}

export async function appendEvent(input: {
  orderId: string; type: LedgerEventType; status?: OrderStatus; tender?: Tender;
  amount?: number; note?: string; actor: Role; at: number; prevHash: string;
}): Promise<LedgerEvent> {
  const body = canonicalize(input);
  const hash = await sha256(input.prevHash + body);
  return { id: hash.slice(0, 16), ...input, hash };
}

export const GENESIS_HASH = "0".repeat(64);
