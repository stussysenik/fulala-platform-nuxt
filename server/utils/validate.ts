// ============================================================================
// Server-side validation — the Nuxt equivalent of convex/validators.ts.
// Every API input passes through here; never trust the client.
// ============================================================================

import { ORDER_TYPES, FULFILMENTS, TENDERS, ROLES, ORDER_STATUSES } from "~/utils/types.ts";
import type { OrderType, Fulfilment, Tender, Role, OrderStatus } from "~/utils/types.ts";

export class ValidationError extends Error {
  readonly isValidationError = true;
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export function str(v: unknown, field: string, max = 256): string {
  if (typeof v !== "string") throw new ValidationError(`${field} must be a string`);
  const t = v.trim();
  if (!t) throw new ValidationError(`${field} is required`);
  if (t.length > max) throw new ValidationError(`${field} too long`);
  return t;
}

function email(v: unknown, field = "email"): string {
  const s = str(v, field);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new ValidationError(`${field} is invalid`);
  return s.toLowerCase();
}

export function num(v: unknown, field: string, opts: { min?: number; max?: number; int?: boolean } = {}): number {
  if (typeof v !== "number" || Number.isNaN(v)) throw new ValidationError(`${field} must be a number`);
  const n = opts.int ? Math.round(v) : v;
  if (opts.min != null && n < opts.min) throw new ValidationError(`${field} must be >= ${opts.min}`);
  if (opts.max != null && n > opts.max) throw new ValidationError(`${field} must be <= ${opts.max}`);
  return n;
}

function bool(v: unknown, field: string): boolean {
  if (typeof v !== "boolean") throw new ValidationError(`${field} must be boolean`);
  return v;
}

// --- order input ----------------------------------------------------------

const ORDER_TYPES = ["dine_in", "preorder", "delivery", "retail"];
const FULFILMENTS = ["eat_in", "takeaway"];
const TENDERS = ["stripe", "qerko", "cash"];

export interface OrderLineInput { menuItemId: string; quantity: number; options?: { groupKey: string; value: string }[] }
export interface OrderInput {
  orderType: OrderType;
  fulfilment?: Fulfilment;
  lines: OrderLineInput[];
  customerName?: string;
  tableToken?: string;
}

export function parseOrderInput(body: unknown): OrderInput {
  if (typeof body !== "object" || body == null) throw new ValidationError("body must be an object");
  const b = body as Record<string, unknown>;

  const orderType = str(b.orderType, "orderType");
  if (!ORDER_TYPES.includes(orderType as OrderType)) throw new ValidationError(`orderType must be one of ${ORDER_TYPES.join(", ")}`);

  let fulfilment: Fulfilment | undefined;
  if (b.fulfilment != null) {
    fulfilment = str(b.fulfilment, "fulfilment") as Fulfilment;
    if (!FULFILMENTS.includes(fulfilment)) throw new ValidationError(`fulfilment must be one of ${FULFILMENTS.join(", ")}`);
  }

  if (!Array.isArray(b.lines) || b.lines.length === 0) throw new ValidationError("lines must be a non-empty array");
  if (b.lines.length > 100) throw new ValidationError("too many lines");

  const lines: OrderLineInput[] = b.lines.map((l: unknown, i: number) => {
    if (typeof l !== "object" || l == null) throw new ValidationError(`lines[${i}] must be an object`);
    const line = l as Record<string, unknown>;
    const menuItemId = str(line.menuItemId, `lines[${i}].menuItemId`);
    const quantity = num(line.quantity, `lines[${i}].quantity`, { min: 1, max: 99, int: true });
    let options: { groupKey: string; value: string }[] | undefined;
    if (line.options != null) {
      if (!Array.isArray(line.options)) throw new ValidationError(`lines[${i}].options must be an array`);
      options = line.options.map((o: unknown, j: number) => {
        if (typeof o !== "object" || o == null) throw new ValidationError(`lines[${i}].options[${j}] must be an object`);
        const opt = o as Record<string, unknown>;
        return { groupKey: str(opt.groupKey, `lines[${i}].options[${j}].groupKey`, 64), value: str(opt.value, `lines[${i}].options[${j}].value`, 64) };
      });
    }
    return { menuItemId, quantity, options };
  });

  const customerName = b.customerName != null ? str(b.customerName, "customerName", 120) : undefined;
  const tableToken = b.tableToken != null ? str(b.tableToken, "tableToken", 64) : undefined;

  return { orderType: orderType as OrderType, fulfilment, lines, customerName, tableToken };
}

// --- auth input -----------------------------------------------------------

const ROLES = ["owner", "manager", "waiter", "kitchen"];

export interface RegisterInput { email: string; name: string; password: string; role?: Role }
export interface LoginInput { email: string; password: string }

export function parseRegisterInput(body: unknown): RegisterInput {
  if (typeof body !== "object" || body == null) throw new ValidationError("body must be an object");
  const b = body as Record<string, unknown>;
  const password = str(b.password, "password", 128);
  if (password.length < 8) throw new ValidationError("password must be at least 8 characters");
  let role: Role | undefined;
  if (b.role != null) {
    role = str(b.role, "role") as Role;
    if (!ROLES.includes(role)) throw new ValidationError(`role must be one of ${ROLES.join(", ")}`);
  }
  return { email: email(b.email), name: str(b.name, "name", 120), password, role: role ?? "waiter" };
}

export function parseLoginInput(body: unknown): LoginInput {
  if (typeof body !== "object" || body == null) throw new ValidationError("body must be an object");
  const b = body as Record<string, unknown>;
  return { email: email(b.email), password: str(b.password, "password", 128) };
}

// --- order transition input --------------------------------------------------

export interface TransitionInput { status: OrderStatus; reason?: string }

export function parseTransitionInput(body: unknown): TransitionInput {
  if (typeof body !== "object" || body == null) throw new ValidationError("body must be an object");
  const b = body as Record<string, unknown>;
  const status = str(b.status, "status", 20) as OrderStatus;
  if (!ORDER_STATUSES.includes(status)) throw new ValidationError(`status must be one of ${ORDER_STATUSES.join(", ")}`);
  const reason = b.reason != null ? str(b.reason, "reason", 500) : undefined;
  return { status, reason };
}

// --- reservation input ----------------------------------------------------

export interface ReservationInput {
  reservationType: "table" | "space";
  guestName: string; phone: string; email?: string;
  partySize: number; date: string; timeSlot: string; endTime?: string;
  eventType?: string; specialRequests?: string;
}

export function parseReservationInput(body: unknown): ReservationInput {
  if (typeof body !== "object" || body == null) throw new ValidationError("body must be an object");
  const b = body as Record<string, unknown>;
  const reservationType = str(b.reservationType, "reservationType", 10) as "table" | "space";
  if (!["table", "space"].includes(reservationType)) throw new ValidationError("reservationType must be 'table' or 'space'");
  const partySize = num(b.partySize, "partySize", { min: 1, max: 100, int: true });
  const date = str(b.date, "date", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ValidationError("date must be YYYY-MM-DD");
  const timeSlot = str(b.timeSlot, "timeSlot", 5);
  if (!/^\d{2}:\d{2}$/.test(timeSlot)) throw new ValidationError("timeSlot must be HH:MM");
  return {
    reservationType, guestName: str(b.guestName, "guestName", 120),
    phone: str(b.phone, "phone", 32), email: b.email != null ? email(b.email) : undefined,
    partySize, date, timeSlot,
    endTime: b.endTime != null ? str(b.endTime, "endTime", 5) : undefined,
    eventType: b.eventType != null ? str(b.eventType, "eventType", 30) : undefined,
    specialRequests: b.specialRequests != null ? str(b.specialRequests, "specialRequests", 500) : undefined,
  };
}

// --- customizer input -----------------------------------------------------

export interface CustomizerPatch { name?: string; price?: number; isAvailable?: boolean; sortOrder?: number; description?: string; isFeatured?: boolean }

export function parseCustomizerPatch(body: unknown): CustomizerPatch {
  if (typeof body !== "object" || body == null) throw new ValidationError("body must be an object");
  const b = body as Record<string, unknown>;
  const out: CustomizerPatch = {};
  if (b.name != null) out.name = str(b.name, "name", 120);
  if (b.price != null) out.price = num(b.price, "price", { min: 0, max: 1_000_000, int: true });
  if (b.isAvailable != null) out.isAvailable = bool(b.isAvailable, "isAvailable");
  if (b.sortOrder != null) out.sortOrder = num(b.sortOrder, "sortOrder", { min: 0, int: true });
  if (b.description != null) out.description = str(b.description, "description", 500);
  if (b.isFeatured != null) out.isFeatured = bool(b.isFeatured, "isFeatured");
  return out;
}
