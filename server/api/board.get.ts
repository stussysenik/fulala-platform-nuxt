// GET /api/board — the live kitchen display. Returns the open orders (confirmed/
// preparing/ready) banded by urgency and sorted overdue-first, plus a command-
// center summary strip (open/overdue/due-within-hour/settled-today/outstanding).
// Staff-only (waiter+).
import { listOpenOrders, paymentStatusOf } from "../utils/db.ts";
import { promisedAt, urgencyOf, URGENCY_RANK, summariseDay, type Urgency } from "../utils/domain.ts";

const LEAD_MINUTES = Number(process.env.KDS_LEAD_MINUTES ?? 15);

export interface BoardRow {
  id: string;
  dailyNumber: number | null;
  dayKey: string | null;
  channel: string;
  orderType: string;
  fulfilment: string | null;
  dueAt: number;
  status: string;
  urgency: Urgency;
  tableToken: string | null;
  customerName: string | null;
  total: number;
  paymentStatus: string;
  itemCount: number;
  createdAt: number;
  lines: { id: string; name: string; quantity: number; note?: string }[];
}

export default defineEventHandler((event) => {
  const now = Date.now();
  const open = listOpenOrders();

  const rows: BoardRow[] = open.map((o) => {
    const status = o.status;
    return {
      id: o.id,
      dailyNumber: o.dailyNumber ?? null,
      dayKey: o.dayKey ?? null,
      channel: o.channel,
      orderType: o.orderType,
      fulfilment: o.fulfilment ?? null,
      dueAt: o.dueAt,
      status,
      urgency: urgencyOf(promisedAt(o.dueAt, o.createdAt, LEAD_MINUTES), now, LEAD_MINUTES),
      tableToken: o.tableToken ?? null,
      customerName: o.customerName ?? null,
      total: o.total,
      paymentStatus: paymentStatusOf(o.id, status === "served" || status === "collected"),
      itemCount: o.lines.reduce((n, l) => n + l.quantity, 0),
      createdAt: o.createdAt,
      lines: o.lines.map((l) => ({ id: l.id, name: l.name, quantity: l.quantity, note: l.note })),
    };
  });

  // Overdue first, then the closest promise — the board's whole argument.
  rows.sort((a, b) => URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] || a.dueAt - b.dueAt);

  const summary = summariseDay(
    rows.map((r) => ({ dueAt: r.dueAt, urgency: r.urgency })),
    rows.map((r) => ({ total: r.total, paymentStatus: r.paymentStatus, cancelled: r.status === "cancelled" })),
    now,
  );

  return { now, leadMinutes: LEAD_MINUTES, orders: rows, summary };
});
