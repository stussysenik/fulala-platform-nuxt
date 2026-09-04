<script setup lang="ts">
import { computed } from 'vue'

/**
 * TilingLayout — Komorebi-style tiling WM built on CSS Grid.
 * Layout is a grid: rows × cols, panels span cells, no overlap, no float.
 * Resize handle on each panel drags its track; the rest reflows.
 * State: flat list of {id, col, row, colSpan, rowSpan} — bindable/persistable.
 *
 * Faithful port of the reference TilingLayout.svelte ($bindable → defineModel).
 */
const panels = defineModel<
  Array<{ id: string; col: number; row: number; colSpan: number; rowSpan: number }>
>({ required: true })
const props = withDefaults(
  defineProps<{
    columns?: number
    rows?: number
    gap?: number
  }>(),
  { columns: 12, rows: 8, gap: 8 },
)

const emit = defineEmits<(e: 'update:panels', value: typeof panels.value) => void>()

let dragIdx: number | null = null
let dragStart: { x: number; y: number; colSpan: number; rowSpan: number } | null = null

function onResizeMove(e: PointerEvent) {
  if (dragIdx === null || !dragStart) return
  const dx = e.clientX - dragStart.x
  const dy = e.clientY - dragStart.y
  const dCol = Math.round(dx / (1280 / props.columns))
  const dRow = Math.round(dy / (720 / props.rows))
  const next = panels.value.map((p, i) => {
    if (i !== dragIdx) return p
    return {
      ...p,
      colSpan: Math.max(2, Math.min(props.columns - p.col + 1, dragStart?.colSpan + dCol)),
      rowSpan: Math.max(1, Math.min(props.rows - p.row + 1, dragStart?.rowSpan + dRow)),
    }
  })
  panels.value = next
  emit('update:panels', next)
}
function onResizeEnd() {
  dragIdx = null
  dragStart = null
  window.removeEventListener('pointermove', onResizeMove)
}
function _onResizeStart(idx: number, e: PointerEvent) {
  e.preventDefault()
  dragIdx = idx
  dragStart = {
    x: e.clientX,
    y: e.clientY,
    colSpan: panels.value[idx].colSpan,
    rowSpan: panels.value[idx].rowSpan,
  }
  window.addEventListener('pointermove', onResizeMove)
  window.addEventListener('pointerup', onResizeEnd, { once: true })
}

const _gridStyle = computed(
  () =>
    `display:grid;grid-template-columns:repeat(${props.columns},1fr);grid-template-rows:repeat(${props.rows},1fr);gap:${props.gap}px;width:100%;height:100%;`,
)
function _styleFor(p: { col: number; row: number; colSpan: number; rowSpan: number }) {
  return `grid-column:${p.col}/span ${p.colSpan};grid-row:${p.row}/span ${p.rowSpan};min-width:0;min-height:0;overflow:hidden;position:relative;`
}
</script>

<template>
  <div class="tiling-grid" :style="gridStyle">
    <div v-for="(p, i) in panels" :key="p.id" class="panel-cell" :style="styleFor(p)">
      <slot name="panel" :p="p" />
      <div class="resize-handle" role="separator" @pointerdown="(e) => onResizeStart(i, e)"></div>
    </div>
  </div>
</template>

<style scoped>
.tiling-grid { container-type: size; }
.panel-cell {
  background: #fff;
  border: 1px solid #e5e5e5;
  border-radius: 10px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}
.resize-handle {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 14px;
  height: 14px;
  cursor: nwse-resize;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14'%3E%3Cg fill='%23ccc'%3E%3Ccircle cx='12' cy='12' r='1.5'/%3E%3Ccircle cx='6' cy='12' r='1.5'/%3E%3Ccircle cx='12' cy='6' r='1.5'/%3E%3C/g%3E%3C/svg%3E") no-repeat right bottom;
  opacity: 0.5;
  transition: opacity 0.15s;
}
.resize-handle:hover { opacity: 1; }
</style>
