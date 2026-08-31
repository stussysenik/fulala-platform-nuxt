<script setup lang="ts">
// Reserve calendar — a pure projection. The parent passes CalendarDay[] (already
// derived by calendarForRange from the live availability query) and this
// component renders it, marking every full/closed slot unavailable with the
// reason. There is no second capacity implementation — the numbers are exactly
// what the binding mutation enforces. Faithful port of the reference Calendar.
import { useLocale } from "~/composables/useLocale.ts";
import type { CalendarDay } from "~/utils/slots.ts";

const props = defineProps<{
  days: CalendarDay[];
  selected: { date: string; time: string } | null;
}>();

const emit = defineEmits<{ (e: "select", value: { date: string; time: string }): void }>();

const locale = useLocale();

// Why a slot is unavailable, in priority order. Tables are the guest's
// constraint first ("no table"), then the kitchen ("food can't be cooked").
// Returns null for a bookable slot.
function reason(day: CalendarDay, slot: { remainingKitchen: number; remainingTables: number }): string | null {
  if (day.closed) return locale.t("reserve.closed");
  if (slot.remainingTables <= 0) return locale.t("reserve.noTables");
  if (slot.remainingKitchen <= 0) return locale.t("reserve.kitchenFull");
  return null;
}

function fmtDate(date: string): string {
  // "Tue 12 Aug" — short, locale-aware, no heavy date lib.
  const d = new Date(`${date}T00:00:00`);
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}
</script>

<template>
  <div class="calendar" role="group" :aria-label="locale.t('reserve.title')">
    <div v-for="day in days" :key="day.date" class="cal-day" :class="{ closed: day.closed }">
      <div class="cal-date">{{ fmtDate(day.date) }}</div>
      <div v-if="day.closed" class="cal-slot closed">
        <span>{{ locale.t("reserve.closed") }}</span>
      </div>
      <div v-else class="cal-slots">
        <button
          v-for="slot in day.slots"
          :key="slot.time"
          type="button"
          class="cal-slot"
          :class="{ selected: selected?.date === day.date && selected?.time === slot.time, unavailable: !slot.available }"
          :disabled="!slot.available"
          :aria-pressed="selected?.date === day.date && selected?.time === slot.time"
          :aria-label="slot.time + (reason(day, slot) ? ` — ${reason(day, slot)}` : '')"
          @click="slot.available && emit('select', { date: day.date, time: slot.time })"
        >
          <span class="slot-time">{{ slot.time }}</span>
          <span v-if="reason(day, slot)" class="slot-reason">{{ reason(day, slot) }}</span>
          <span v-else-if="selected?.date === day.date && selected?.time === slot.time" class="slot-reason sel">
            {{ locale.t("reserve.selected") }}
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.calendar {
  display: grid;
  gap: var(--space-2, 0.5rem);
}
.cal-day {
  background: var(--color-surface, #fff);
  border: 1px solid var(--color-border, #e5e5e5);
  border-radius: var(--radius-md, 8px);
  padding: var(--space-3, 0.75rem);
}
.cal-day.closed { opacity: 0.6; }
.cal-date {
  font-size: var(--text-sm, 0.875rem);
  font-weight: 700;
  color: var(--color-text, #1a1a1a);
  margin-bottom: var(--space-2, 0.5rem);
}
.cal-slots {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: var(--space-1, 0.25rem);
}
.cal-slot {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--space-2, 0.5rem);
  border: 1px solid var(--color-border, #e5e5e5);
  border-radius: var(--radius-sm, 6px);
  background: var(--color-surface, #fff);
  cursor: pointer;
  text-align: center;
  font-family: inherit;
  min-height: 48px;
  justify-content: center;
}
.cal-slot:hover:not(:disabled) { border-color: var(--color-accent, #c45a3b); }
.cal-slot.selected {
  border-color: var(--color-accent, #c45a3b);
  background: var(--color-accent, #c45a3b);
  color: #fff;
}
.cal-slot.unavailable {
  cursor: not-allowed;
  background: var(--color-bg, #faf9f7);
  color: var(--color-text-muted, #888);
}
.cal-slot:disabled { cursor: not-allowed; }
.slot-time { font-weight: 600; font-size: var(--text-body, 1rem); }
.slot-reason { font-size: var(--text-xs, 0.7rem); color: var(--color-text-muted, #888); }
.slot-reason.sel { color: #fff; }
.closed .cal-slot { cursor: default; }
</style>
