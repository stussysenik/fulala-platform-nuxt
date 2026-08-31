// ============================================================================
// Slots — the capacity truth for time-slotted fulfilment. Pure TS, zero DB
// imports (ported from apps/web-menu/src/lib/domain/slots.ts).
//
// A prepaid preorder and a reserved table both consume the same two finite
// things: kitchen capacity (orders per slot) and table capacity (tables per
// slot). Both are counted here from committed counts the shell passes in, so
// the two flows can never together commit the restaurant to more than it can
// serve. Unit-testable; the guest picker and the staff planner cannot disagree.
// ============================================================================

/** One bookable point in time: an ISO date plus an "HH:mm" slot start. */
export interface Slot {
  date: string;
  time: string;
}

/** Stable, unique key for a slot — the map key committed counts are stored under. */
export function slotKey(slot: Slot): string {
  return `${slot.date}T${slot.time}`;
}

/** Per-slot capacity limits, configured once by the restaurant. */
export interface CapacityConfig {
  kitchen: { maxOrders: number };
  totalTables: number;
}

/** Operating hours and slot cadence — the shape of a service day. */
export interface ScheduleConfig {
  open: string;
  close: string;
  slotMinutes: number;
  closedDates: ReadonlySet<string>;
  capacity: CapacityConfig;
}

/** Committed demand the shell counted for the slots in range, keyed by slotKey. */
export interface Committed {
  orders: Map<string, number>;
  reservations: Map<string, number>;
}

const timeToMinutes = (t: string): number => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

const minutesToTime = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

/** The bookable start times for one date, from `open` up to but not past `close`. */
export function generateSlots(date: string, cfg: ScheduleConfig): Slot[] {
  if (cfg.closedDates.has(date)) return [];
  const start = timeToMinutes(cfg.open);
  const end = timeToMinutes(cfg.close);
  const step = cfg.slotMinutes;
  const slots: Slot[] = [];
  for (let minutes = start; minutes < end; minutes += step) {
    slots.push({ date, time: minutesToTime(minutes) });
  }
  return slots;
}

/** How many more orders the kitchen can take for a slot. Never negative. */
export function remainingKitchen(slot: Slot, committed: Committed, cfg: ScheduleConfig): number {
  const n = committed.orders.get(slotKey(slot)) ?? 0;
  return Math.max(0, cfg.capacity.kitchen.maxOrders - n);
}

/** How many more tables can be held for a slot. Never negative. */
export function remainingTables(slot: Slot, committed: Committed, cfg: ScheduleConfig): number {
  const n = committed.reservations.get(slotKey(slot)) ?? 0;
  return Math.max(0, cfg.capacity.totalTables - n);
}

export interface CalendarSlot {
  time: string;
  remainingKitchen: number;
  remainingTables: number;
  available: boolean;
}

export interface CalendarDay {
  date: string;
  closed: boolean;
  slots: CalendarSlot[];
}

/** Enumerate ISO dates from `start` to `end` inclusive, in UTC so the count never drifts. */
export function eachDate(start: string, end: string): string[] {
  const days: string[] = [];
  const cur = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (cur <= last) {
    days.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

/**
 * Human-readable availability for a date range, derived on read from the
 * schedule + committed demand. There is no calendar table; this is the only
 * projection, so the guest `/reserve` picker and the staff planner render the
 * same numbers and cannot drift.
 */
export function calendarForRange(
  start: string,
  end: string,
  cfg: ScheduleConfig,
  committed: Committed,
): CalendarDay[] {
  return eachDate(start, end).map((date) => {
    if (cfg.closedDates.has(date)) return { date, closed: true, slots: [] };
    const slots = generateSlots(date, cfg).map((slot): CalendarSlot => {
      const remainingK = remainingKitchen(slot, committed, cfg);
      const remainingT = remainingTables(slot, committed, cfg);
      return {
        time: slot.time,
        remainingKitchen: remainingK,
        remainingTables: remainingT,
        available: remainingK > 0 && remainingT > 0,
      };
    });
    return { date, closed: false, slots };
  });
}
