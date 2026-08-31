<script setup lang="ts">
/**
 * FloorPlanView — a visual floor plan: tables laid out on a grid by their
 * posX/posY, color-coded by status, clickable to select. This is the "show the
 * floor and seating plans" surface — a literal seating chart, not a list.
 *
 * Status colors (match the ordering language): free / reserved / occupied /
 * cleaning. A table shows its label, seat count, and (if assigned) the guest
 * name for the active slot.
 */
import { computed } from "vue";

export interface PlanTable {
  id: string;
  label: string;
  seats: number;
  status: string;
  posX?: number | null;
  posY?: number | null;
  guest?: string | null;
}

const props = defineProps<{
  tables: PlanTable[];
  /** Cell size in px — the grid is posX/posY × cell. */
  cell?: number;
  /** Gap between cells in px. */
  gap?: number;
}>();

const emit = defineEmits<{ (e: "select", table: PlanTable): void }>();

const CELL = computed(() => props.cell ?? 96);
const GAP = computed(() => props.gap ?? 12);

// Grid bounds from the tables' positions (1-based posX/posY → 0-based index).
const bounds = computed(() => {
  const xs = props.tables.map((t) => t.posX ?? 1).filter((n) => n > 0);
  const ys = props.tables.map((t) => t.posY ?? 1).filter((n) => n > 0);
  const cols = xs.length ? Math.max(...xs) : 1;
  const rows = ys.length ? Math.max(...ys) : 1;
  return { cols, rows };
});

const gridStyle = computed(() => ({
  display: "grid",
  gridTemplateColumns: `repeat(${bounds.value.cols}, ${CELL.value}px)`,
  gridTemplateRows: `repeat(${bounds.value.rows}, ${CELL.value}px)`,
  gap: `${GAP.value}px`,
}));

// Map "x,y" → table for O(1) placement.
const byPos = computed(() => {
  const m = new Map<string, PlanTable>();
  for (const t of props.tables) m.set(`${t.posX ?? 1},${t.posY ?? 1}`, t);
  return m;
});

function statusColor(status: string): { bg: string; border: string; text: string } {
  switch (status) {
    case "free": return { bg: "rgba(22,163,74,0.10)", border: "#16a34a", text: "#166534" };
    case "reserved": return { bg: "rgba(234,179,8,0.12)", border: "#ca8a04", text: "#854d0e" };
    case "occupied": return { bg: "rgba(220,38,38,0.12)", border: "#dc2626", text: "#991b1b" };
    case "cleaning": return { bg: "rgba(107,107,107,0.12)", border: "#a3a3a3", text: "#525252" };
    default: return { bg: "rgba(37,99,235,0.10)", border: "#2563eb", text: "#1e3a8a" };
  }
}
</script>

<template>
  <div class="floor-plan" :style="gridStyle">
    <div
      v-for="t in tables"
      :key="t.id"
      class="table-cell"
      :style="{
        gridColumn: t.posX ?? 1,
        gridRow: t.posY ?? 1,
        background: statusColor(t.status).bg,
        borderColor: statusColor(t.status).border,
      }"
      role="button"
      :aria-label="`Table ${t.label}, ${t.seats} seats, ${t.status}${t.guest ? `, ${t.guest}` : ''}`"
      @click="emit('select', t)"
    >
      <span class="table-label" :style="{ color: statusColor(t.status).text }">{{ t.label }}</span>
      <span class="table-seats">{{ t.seats }}</span>
      <span v-if="t.guest" class="table-guest" :title="t.guest">{{ t.guest }}</span>
      <span v-else class="table-status" :style="{ color: statusColor(t.status).text }">{{ t.status }}</span>
    </div>
  </div>
</template>

<style scoped>
.floor-plan { align-content: start; }
.table-cell {
  border: 2px solid; border-radius: 12px; padding: 8px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 2px; cursor: pointer; transition: transform 0.12s ease, box-shadow 0.12s ease;
  min-height: 0;
}
.table-cell:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(0,0,0,0.10); }
.table-label { font-size: 1.25rem; font-weight: 800; line-height: 1; }
.table-seats { font-size: 0.7rem; color: #6b6b6b; }
.table-guest { font-size: 0.65rem; color: #525252; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.table-status { font-size: 0.6rem; text-transform: uppercase; letter-spacing: 0.06em; font-weight: 600; }
</style>
