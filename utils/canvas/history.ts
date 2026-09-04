/**
 * Edit history — in-session undo/redo for the canvas editor. Faithful port of
 * the reference $lib/canvas/history.ts. The Svelte `writable` store is replaced
 * by a Vue `ref` (same reactivity contract).
 *
 * A small past/present/future stack of immutable document snapshots. The editor
 * owns the live `doc`; this only *records* it. Every mutation funnels through
 * `commit()`, so `commit()` is the single place that calls push. Undo/redo hand
 * a prior snapshot back to the editor, which assigns it directly (bypassing
 * commit, so a restore is not itself recorded).
 *
 * Coalescing: a continuous gesture (a drag, a burst of typing into one field)
 * should be ONE undo step. The caller tags such pushes with a stable
 * `coalesceKey`; consecutive pushes sharing a key replace the present instead of
 * archiving it.
 */
import { type Ref, ref } from 'vue'

export interface HistoryState {
  canUndo: boolean
  canRedo: boolean
  /** Depth of the undo stack — handy for debugging / a "N steps" readout. */
  depth: number
}

export interface CanvasHistory<T> {
  state: Ref<HistoryState>
  /** Record a new snapshot. Same `coalesceKey` as the previous push folds in. */
  push(snapshot: T, coalesceKey?: string): void
  /** Step back; returns the restored snapshot, or null if nothing to undo. */
  undo(): T | null
  /** Step forward; returns the restored snapshot, or null if nothing to redo. */
  redo(): T | null
  /**
   * End the current gesture so the next push starts a fresh undo step even if
   * it reuses the same `coalesceKey` (call on pointer-up / field blur).
   */
  seal(): void
  /** Re-seed the history with a fresh baseline (e.g. after loading a doc). */
  reset(snapshot: T): void
}

const DEFAULT_LIMIT = 100

function clone<T>(value: T): T {
  return structuredClone(value)
}

export function createHistory<T>(initial: T, limit = DEFAULT_LIMIT): CanvasHistory<T> {
  let past: T[] = []
  let present: T = clone(initial)
  let future: T[] = []
  let lastKey: string | null = null

  const state = ref<HistoryState>({ canUndo: false, canRedo: false, depth: 0 })
  const sync = () => {
    state.value = { canUndo: past.length > 0, canRedo: future.length > 0, depth: past.length }
  }

  return {
    state,
    push(snapshot: T, coalesceKey?: string) {
      const next = clone(snapshot)
      if (coalesceKey != null && coalesceKey === lastKey) {
        present = next
        if (future.length) future = []
        sync()
        return
      }
      past.push(present)
      if (past.length > limit) past.shift()
      present = next
      future = []
      lastKey = coalesceKey ?? null
      sync()
    },
    undo(): T | null {
      if (past.length === 0) return null
      future.unshift(present)
      present = past.pop() as T
      lastKey = null
      sync()
      return clone(present)
    },
    redo(): T | null {
      if (future.length === 0) return null
      past.push(present)
      present = future.shift() as T
      lastKey = null
      sync()
      return clone(present)
    },
    seal() {
      lastKey = null
    },
    reset(snapshot: T) {
      past = []
      present = clone(snapshot)
      future = []
      lastKey = null
      sync()
    },
  }
}
