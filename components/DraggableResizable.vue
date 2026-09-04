<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    /** Initial position / size (px). */
    x?: number
    y?: number
    width?: number
    height?: number
    /** Constraints. */
    minWidth?: number
    minHeight?: number
    /** When true, remembers position in localStorage. */
    persist?: string
  }>(),
  {
    x: 24,
    y: 24,
    width: 360,
    height: 240,
    minWidth: 120,
    minHeight: 80,
  },
)

const emit = defineEmits<{
  (e: 'move', v: { x: number; y: number }): void
  (e: 'resize', v: { width: number; height: number }): void
}>()

const _el = ref<HTMLElement>()
const pos = ref({ x: props.x, y: props.y })
const size = ref({ width: props.width, height: props.height })
const dragging = ref(false)
const resizing = ref(false)

const STORAGE_KEY = props.persist

function loadPersisted() {
  if (!STORAGE_KEY) return
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const s = JSON.parse(raw)
      if (s.x != null) pos.value = { x: s.x, y: s.y }
      if (s.width != null) size.value = { width: s.width, height: s.height }
    }
  } catch {}
}

function persist() {
  if (!STORAGE_KEY) return
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...pos.value, ...size.value }))
}

// ── Drag ────────────────────────────────────────────────────────────────
let dragOffX = 0
let dragOffY = 0

function _onDragStart(e: PointerEvent) {
  if ((e.target as HTMLElement).dataset.resizer) return
  dragging.value = true
  dragOffX = e.clientX - pos.value.x
  dragOffY = e.clientY - pos.value.y
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  e.preventDefault()
}

function _onDragMove(e: PointerEvent) {
  if (!dragging.value && !resizing.value) return
  if (dragging.value) {
    pos.value = { x: e.clientX - dragOffX, y: e.clientY - dragOffY }
    emit('move', pos.value)
  } else {
    size.value = {
      width: Math.max(props.minWidth!, e.clientX - pos.value.x),
      height: Math.max(props.minHeight!, e.clientY - pos.value.y),
    }
    emit('resize', size.value)
  }
  persist()
}

function _onDragEnd() {
  dragging.value = false
  resizing.value = false
}

function _onResizerDown(e: PointerEvent) {
  resizing.value = true
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  e.preventDefault()
  e.stopPropagation()
}

const _style = computed(() => ({
  left: `${pos.value.x}px`,
  top: `${pos.value.y}px`,
  width: `${size.value.width}px`,
  height: `${size.value.height}px`,
}))

onMounted(loadPersisted)
onBeforeUnmount(persist)
</script>

<template>
  <div
    ref="el"
    class="dr-root"
    :class="{ 'is-dragging': dragging, 'is-resizing': resizing }"
    :style="style"
    @pointerdown="onDragStart"
    @pointermove="onDragMove"
    @pointerup="onDragEnd"
    @pointercancel="onDragEnd"
  >
    <div class="dr-body">
      <slot />
    </div>

    <!-- Resize handles: corners + edges -->
    <span class="dr-handle dr-handle-se" data-resizer="se" @pointerdown="onResizerDown" />
    <span class="dr-handle dr-handle-sw" data-resizer="sw" @pointerdown="onResizerDown" />
    <span class="dr-handle dr-handle-ne" data-resizer="ne" @pointerdown="onResizerDown" />
    <span class="dr-handle dr-handle-nw" data-resizer="nw" @pointerdown="onResizerDown" />
    <span class="dr-handle dr-handle-e" data-resizer="e" @pointerdown="onResizerDown" />
    <span class="dr-handle dr-handle-w" data-resizer="w" @pointerdown="onResizerDown" />
    <span class="dr-handle dr-handle-s" data-resizer="s" @pointerdown="onResizerDown" />
    <span class="dr-handle dr-handle-n" data-resizer="n" @pointerdown="onResizerDown" />
  </div>
</template>

<style scoped>
.dr-root {
  position: absolute;
  z-index: 50;
  touch-action: none;
  user-select: none;
}
.dr-body {
  width: 100%;
  height: 100%;
  overflow: auto;
}
.dr-root.is-dragging,
.dr-root.is-resizing {
  user-select: none;
}
.dr-root.is-dragging {
  cursor: grabbing;
}
.dr-root {
  cursor: grab;
}

/* ── Handles ─────────────────────────────────────────────────────────── */
.dr-handle {
  position: absolute;
  z-index: 2;
}
.dr-handle-e,
.dr-handle-w {
  top: 8px;
  bottom: 8px;
  width: 6px;
  cursor: ew-resize;
}
.dr-handle-e { right: -3px; }
.dr-handle-w { left: -3px; }
.dr-handle-n,
.dr-handle-s {
  left: 8px;
  right: 8px;
  height: 6px;
  cursor: ns-resize;
}
.dr-handle-n { top: -3px; }
.dr-handle-s { bottom: -3px; }
.dr-handle-se,
.dr-handle-sw,
.dr-handle-ne,
.dr-handle-nw {
  width: 10px;
  height: 10px;
  background: var(--color-accent, #6c8c3f);
  border: 2px solid #fff;
  border-radius: 50%;
  opacity: 0;
  transition: opacity 0.15s;
}
.dr-root:hover .dr-handle { opacity: 0.8; }
.dr-handle-se { right: -5px; bottom: -5px; cursor: nwse-resize; }
.dr-handle-sw { left: -5px; bottom: -5px; cursor: nesw-resize; }
.dr-handle-ne { right: -5px; top: -5px; cursor: nesw-resize; }
.dr-handle-nw { left: -5px; top: -5px; cursor: nwse-resize; }
</style>
