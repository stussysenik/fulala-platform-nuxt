<script setup lang="ts">
/**
 * CanvasEditor — the artist surface. Wraps the deliverable (CanvasRenderer) with
 * editing chrome: a layers rail, the live canvas with a selection box that
 * ANIMATES between nodes (so the eye never re-hunts), and a declarative inspector
 * driven by properties.ts. Direct manipulation (drag/resize) in canvas mode;
 * precise numeric geometry always. Persistence is delegated via callbacks, so the
 * editor stays decoupled from the backend.
 *
 * Three anchored columns, nothing reflows on selection — motion replaces layout
 * travel (a transitioned selection box).
 *
 * Faithful port of the reference CanvasEditor.svelte.
 */
import { ref, computed, onMounted, onBeforeUnmount, onUpdated, nextTick } from "vue";
import CanvasRenderer from "./CanvasRenderer.vue";
import FitStage from "./FitStage.vue";
import PreviewStage from "~/components/PreviewStage.vue";
import { createNode, overflowNodes, uniqueNodeId } from "~/utils/canvas/document.ts";
import type { CanvasDoc, CanvasNode, LayoutMode, NodeType } from "~/utils/canvas/document.ts";
import { PAGE_FORMATS, getFormatOrDefault } from "~/utils/canvas/formats.ts";
import { fieldsFor, sharedFieldsFor } from "~/utils/canvas/properties.ts";
import { styleForRole } from "~/utils/canvas/typography.ts";
import type { TypeRole } from "~/utils/canvas/typography.ts";
import type { MenuDataSource } from "~/utils/canvas/data.ts";
import { isLocked, transition } from "~/utils/canvas/machine.ts";
import type { EditorPhase } from "~/utils/canvas/machine.ts";
import { createHistory } from "~/utils/canvas/history.ts";

const doc = defineModel("doc", { required: true });
const props = defineProps<{
  data: MenuDataSource;
  /** Persistence callbacks — the editor stays decoupled from the backend. */
  onSave?: (d: CanvasDoc) => void;
  onPublish?: (d: CanvasDoc) => void;
  /**
   * Persist a SHARED menu-item edit (title, etc.). Writes the menuItems record,
   * so it propagates to every screen + the public menu. Left undefined (e.g.
   * offline demo) disables shared editing — the inspector shows the fields
   * read-only.
   */
  onEditMenuItem?: (menuItemId: string, patch: Record<string, unknown>) => void | Promise<void>;
  saveLabel?: string;
}>();
const saveLabel = computed(() => props.saveLabel ?? "Up to date");

const phase = ref<EditorPhase>("editing");
const selectedId = ref<string | null>(null);

const format = computed(() => getFormatOrDefault(doc.value.formatId));
const selected = computed(() => doc.value.nodes.find((n) => n.id === selectedId.value) ?? null);
const overflow = computed(() => overflowNodes(doc.value, format.value));
const locked = computed(() => isLocked(phase.value));

const ADD_TYPES: NodeType[] = ["text", "foodGrid", "foodItem", "banner", "image", "shape"];
const NODE_LABEL: Record<NodeType, string> = {
  text: "Text", foodGrid: "Food grid", foodItem: "Dish", banner: "Banner",
  image: "Image", shape: "Shape", section: "Section",
};

// --- Edit history (in-session undo/redo) -----------------------------------
// Every mutation funnels through commit(), so commit() is the single place that
// records a snapshot. Undo/redo assign `doc` directly via applySnapshot,
// bypassing commit so a restore is not itself recorded. A `coalesceKey` folds
// a continuous gesture (one drag, one burst of typing) into a single step.
// Destructure so the history *wrapper object* is never a top-level binding: a
// plain object wrapping a Vue ref breaks Nuxt's SSR structured-clone. Only the
// `state` ref + bare method fns are exposed (functions drop from the payload).
const { state: historyState, push: historyPush, undo: historyUndo, redo: historyRedo, seal: historySeal, reset: historyReset } = createHistory(doc.value);

function applySnapshot(d: CanvasDoc | null) {
  if (d) doc.value = d;
}
function undo() { applySnapshot(historyUndo()); }
function redo() { applySnapshot(historyRedo()); }

// --- Mutation helpers (immutable doc updates trigger Vue + autosave) --------
function commit(nodes: CanvasNode[], coalesceKey?: string) {
  doc.value = { ...doc.value, nodes };
  historyPush(doc.value, coalesceKey);
}
function patchNode(id: string, patch: Partial<CanvasNode>, coalesceKey?: string) {
  commit(
    doc.value.nodes.map((n) => (n.id === id ? ({ ...n, ...patch } as CanvasNode) : n)),
    coalesceKey,
  );
}
function getPath(node: CanvasNode, path: string): unknown {
  if (path.includes(".")) {
    const [a, b] = path.split(".");
    const sub = (node as Record<string, unknown>)[a] as Record<string, unknown> | undefined;
    return sub?.[b];
  }
  return (node as unknown as Record<string, unknown>)[path];
}
function setPath(id: string, path: string, value: unknown) {
  const node = doc.value.nodes.find((n) => n.id === id);
  if (!node) return;
  // Continuous typing into one field collapses to a single undo step; the
  // field's change (blur/commit) seals it so a later edit is a new step.
  const key = `field:${id}.${path}`;
  if (path === "role") {
    patchNode(id, { role: value as TypeRole, style: styleForRole(value as TypeRole) } as Partial<CanvasNode>, key);
    return;
  }
  if (path.includes(".")) {
    const [a, b] = path.split(".");
    const sub = { ...(((node as Record<string, unknown>)[a] as Record<string, unknown>) ?? {}), [b]: value };
    patchNode(id, { [a]: sub } as Partial<CanvasNode>, key);
    return;
  }
  patchNode(id, { [path]: value } as Partial<CanvasNode>, key);
}

function addNode(type: NodeType) {
  const id = uniqueNodeId(doc.value, type);
  const node = createNode(type, { id });
  if (doc.value.mode === "canvas") {
    node.x = Math.round((format.value.px.width - node.w) / 2);
    node.y = 80;
    node.z = doc.value.nodes.length;
  } else {
    node.z = doc.value.nodes.length;
  }
  commit([...doc.value.nodes, node]);
  selectedId.value = id;
}
function deleteNode(id: string) {
  commit(doc.value.nodes.filter((n) => n.id !== id));
  if (selectedId.value === id) selectedId.value = null;
}
function moveLayer(id: string, delta: number) {
  const i = doc.value.nodes.findIndex((n) => n.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= doc.value.nodes.length) return;
  const nodes = [...doc.value.nodes];
  [nodes[i], nodes[j]] = [nodes[j], nodes[i]];
  nodes.forEach((n, k) => (n.z = k));
  commit(nodes);
}
function toggleVisible(id: string) {
  const n = doc.value.nodes.find((x) => x.id === id);
  if (n) patchNode(id, { visible: !n.visible });
}

function setMode(mode: LayoutMode) {
  doc.value = { ...doc.value, mode };
  historyPush(doc.value);
}
function setFormat(formatId: string) {
  doc.value = { ...doc.value, formatId };
  historyPush(doc.value);
}

// --- Selection box: measured from the live DOM, animated via CSS ------------
const stageEl = ref<HTMLDivElement | null>(null);
const scale = ref(0);
const selBox = ref<{ x: number; y: number; w: number; h: number } | null>(null);

function measure() {
  if (!stageEl.value || !selectedId.value) {
    selBox.value = null;
    return;
  }
  const el = stageEl.value.querySelector(`[data-node-id="${selectedId.value}"]`) as HTMLElement | null;
  if (!el) { selBox.value = null; return; }
  const s = stageEl.value.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  selBox.value = { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
}
onUpdated(measure);

function onStageClick(e: MouseEvent) {
  const el = (e.target as HTMLElement).closest("[data-node-id]") as HTMLElement | null;
  selectedId.value = el?.dataset.nodeId ?? null;
}

// --- Canvas-mode direct manipulation (move + SE resize) ---------------------
// Each drag gets a unique gesture key so its many intermediate moves collapse
// to ONE undo step, yet two separate drags of the same node stay distinct.
type Drag = { kind: "move" | "resize"; id: string; key: string; sx: number; sy: number; ox: number; oy: number; ow: number; oh: number };
const drag = ref<Drag | null>(null);
let dragSeq = 0;

function onDrag(e: PointerEvent) {
  if (!drag.value || !scale.value) return;
  const d = drag.value;
  const dx = Math.round((e.clientX - d.sx) / scale.value);
  const dy = Math.round((e.clientY - d.sy) / scale.value);
  if (d.kind === "move") {
    patchNode(d.id, { x: d.ox + dx, y: d.oy + dy } as Partial<CanvasNode>, d.key);
  } else {
    patchNode(d.id, { w: Math.max(20, d.ow + dx), h: Math.max(20, d.oh + dy) } as Partial<CanvasNode>, d.key);
  }
}
function endDrag() {
  drag.value = null;
  historySeal();
  window.removeEventListener("pointermove", onDrag);
}
function startDrag(kind: "move" | "resize", e: PointerEvent) {
  if (doc.value.mode !== "canvas" || !selected.value || locked.value) return;
  e.preventDefault();
  dragSeq += 1;
  const sel = selected.value;
  drag.value = { kind, id: sel.id, key: `drag:${sel.id}:${dragSeq}`, sx: e.clientX, sy: e.clientY, ox: sel.x, oy: sel.y, ow: sel.w, oh: sel.h };
  window.addEventListener("pointermove", onDrag);
  window.addEventListener("pointerup", endDrag, { once: true });
}

// --- Phase + persistence -----------------------------------------------------
function preview() {
  phase.value = transition(phase.value, { type: phase.value === "previewing" ? "edit" : "preview" });
  if (phase.value !== "editing") selectedId.value = null;
}
function save() { props.onSave?.(doc.value); }
function publish() { props.onPublish?.(doc.value); }

// --- Shared menu-item editing (writes backend; affects every screen) --------
// These are NOT design-local and so are intentionally absent from the undo stack
// — "undo" of a shared change is editing the value back.
const foodNode = computed(() => (selected.value && selected.value.type === "foodItem") ? selected.value : null);
const boundItem = computed(() => {
  const fn = foodNode.value;
  return fn && fn.menuItemId ? props.data.item(fn.menuItemId) : undefined;
});

function sharedValue(key: string): string {
  const bi = boundItem.value;
  return bi ? String((bi as unknown as Record<string, unknown>)[key] ?? "") : "";
}
async function editShared(menuItemId: string, label: string, key: string, e: Event) {
  const input = e.currentTarget as HTMLInputElement;
  const next = input.value;
  const prev = sharedValue(key);
  if (next === prev) return;
  const ok = typeof window !== "undefined"
    && window.confirm(`Change ${label} to "${next}" on every screen and the public menu?`);
  if (!ok) { input.value = prev; return; } // cancel reverts to the stored value
  await props.onEditMenuItem?.(menuItemId, { [key]: next });
}

async function selectFromLayer(id: string) {
  selectedId.value = id;
  await nextTick();
  measure();
}

// --- Keyboard: Ctrl/Cmd+Z undo, Ctrl+Shift+Z / Ctrl+Y redo ------------------
function onKeydown(e: KeyboardEvent) {
  if (!(e.metaKey || e.ctrlKey) || e.isComposing) return;
  const k = e.key.toLowerCase();
  if (k === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
  else if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); redo(); }
}
onMounted(() => window.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));
</script>

<template>
  <div class="editor" :class="{ locked }">
    <!-- ===== Toolbar ===== -->
    <header class="toolbar">
      <input v-model="doc.name" class="doc-name" aria-label="Document name" />

      <div class="seg" role="group" aria-label="History">
        <button title="Undo (Ctrl/Z)" :disabled="!historyState.value.canUndo" @click="undo">↶</button>
        <button title="Redo (Ctrl/Shift+Z)" :disabled="!historyState.value.canRedo" @click="redo">↷</button>
      </div>

      <div class="seg" role="group" aria-label="Layout mode">
        <button
          v-for="m in (['flow', 'canvas', 'document'] as const)"
          :key="m"
          :class="{ on: doc.mode === m }"
          @click="setMode(m)"
        >{{ m }}</button>
      </div>

      <label class="fmt">
        <select :value="doc.formatId" @change="setFormat(($event.target as HTMLSelectElement).value)">
          <option v-for="f in PAGE_FORMATS" :key="f.id" :value="f.id">{{ f.label }}</option>
        </select>
      </label>

      <span v-if="overflow.length > 0" class="overflow" :title="overflow.map((n) => n.id).join(', ')">⚠ {{ overflow.length }} off-frame</span>
      <span v-else class="fits">✓ fits</span>

      <div class="spacer"></div>
      <span class="save-state">{{ saveLabel }}</span>
      <button class="ghost" @click="preview">{{ phase === 'previewing' ? 'Edit' : 'Preview' }}</button>
      <button class="ghost" @click="save">Save</button>
      <button class="primary" @click="publish">Publish to TV</button>
    </header>

    <div class="workspace">
      <!-- ===== Layers ===== -->
      <aside class="rail">
        <div class="rail-head">Layers</div>
        <ul class="layers">
          <li v-for="node in doc.nodes" :key="node.id" :class="{ sel: selectedId === node.id }">
            <button class="layer-name" @click="selectFromLayer(node.id)">
              <span class="dot" :class="`dot-${node.type}`"></span>{{ NODE_LABEL[node.type] }}
            </button>
            <button class="ic" title="Visibility" @click="toggleVisible(node.id)">{{ node.visible ? '●' : '○' }}</button>
            <button class="ic" title="Up" @click="moveLayer(node.id, -1)">↑</button>
            <button class="ic" title="Down" @click="moveLayer(node.id, 1)">↓</button>
            <button class="ic danger" title="Delete" @click="deleteNode(node.id)">✕</button>
          </li>
        </ul>
        <div class="add">
          <button v-for="t in ADD_TYPES" :key="t" @click="addNode(t)">+ {{ NODE_LABEL[t] }}</button>
        </div>
      </aside>

      <!-- ===== Canvas ===== -->
      <div class="canvas-col">
        <div ref="stageEl" class="stage" @click="onStageClick">
          <PreviewStage v-if="phase === 'previewing'" :width="format.px.width" :height="format.px.height">
            <CanvasRenderer :doc="doc" :data="data" :guides="false" />
          </PreviewStage>

          <template v-else>
            <FitStage :width="format.px.width" :height="format.px.height" v-model:scale="scale">
              <CanvasRenderer :doc="doc" :data="data" :guides="!locked" />
            </FitStage>

            <div
              v-if="selBox && !locked"
              class="selbox"
              :style="{ left: `${selBox.x}px`, top: `${selBox.y}px`, width: `${selBox.w}px`, height: `${selBox.h}px` }"
            >
              <div v-if="doc.mode === 'canvas'" class="move" @pointerdown="(e) => startDrag('move', e)"></div>
              <div v-if="doc.mode === 'canvas'" class="handle se" @pointerdown="(e) => startDrag('resize', e)"></div>
            </div>
          </template>
        </div>
      </div>

      <!-- ===== Inspector (anchored) ===== -->
      <aside class="rail inspector">
        <div class="rail-head">Inspector</div>
        <p v-if="!selected" class="empty">Select a layer or click the canvas.</p>
        <Transition v-else name="fade">
          <div :key="selected.id" class="fields" @focusout="historySeal()">
            <div class="node-kind">{{ NODE_LABEL[selected.type] }}</div>

            <div v-if="doc.mode === 'canvas'" class="geom">
              <label v-for="([k, lbl]) in ([['x', 'X'], ['y', 'Y'], ['w', 'W'], ['h', 'H']] as const)" :key="k" class="g">{{ lbl }}
                <input
                  type="number"
                  :value="(selected as any)[k]"
                  @input="patchNode(selected!.id, { [k]: Number(($event.target as HTMLInputElement).value) })"
                />
              </label>
            </div>

            <label v-for="f in fieldsFor(selected.type)" :key="f.key" class="field">
              <span class="lbl">{{ f.label }}</span>

              <select v-if="f.kind === 'role'" :value="(selected as any).role"
                @change="setPath(selected!.id, 'role', ($event.target as HTMLSelectElement).value)">
                <option v-for="r in (['display', 'headline', 'subhead', 'body', 'price', 'caption', 'label'] as const)" :key="r" :value="r">{{ r }}</option>
              </select>

              <textarea v-else-if="f.kind === 'textarea'" rows="2"
                :value="String(getPath(selected, f.key) ?? '')"
                @input="setPath(selected!.id, f.key, ($event.target as HTMLTextAreaElement).value)"></textarea>

              <input v-else-if="f.kind === 'text'" type="text"
                :value="String(getPath(selected, f.key) ?? '')"
                @input="setPath(selected!.id, f.key, ($event.target as HTMLInputElement).value)" />

              <input v-else-if="f.kind === 'number'" type="number" :min="f.min" :max="f.max"
                :value="Number(getPath(selected, f.key) ?? 0)"
                @input="setPath(selected!.id, f.key, Number(($event.target as HTMLInputElement).value))" />

              <input v-else-if="f.kind === 'boolean'" type="checkbox"
                :checked="Boolean(getPath(selected, f.key))"
                @change="setPath(selected!.id, f.key, ($event.target as HTMLInputElement).checked)" />

              <input v-else-if="f.kind === 'color'" type="text" placeholder="#rrggbb"
                :value="String(getPath(selected, f.key) ?? '')"
                @input="setPath(selected!.id, f.key, ($event.target as HTMLInputElement).value)" />

              <select v-else-if="f.kind === 'select'"
                :value="String(getPath(selected, f.key) ?? '')"
                @change="setPath(selected!.id, f.key, ($event.target as HTMLSelectElement).value)">
                <option v-for="o in (f.options ?? [])" :key="o" :value="o">{{ o }}</option>
              </select>

              <select v-else-if="f.kind === 'category'"
                :value="String(getPath(selected, f.key) ?? '')"
                @change="setPath(selected!.id, f.key, ($event.target as HTMLSelectElement).value)">
                <option value="">— pick —</option>
                <option v-for="c in data.categories()" :key="c.name" :value="c.name">{{ c.displayName }}</option>
              </select>

              <select v-else-if="f.kind === 'menuItem'"
                :value="String(getPath(selected, f.key) ?? '')"
                @change="setPath(selected!.id, f.key, ($event.target as HTMLSelectElement).value)">
                <option value="">— pick —</option>
                <template v-for="c in data.categories()" :key="c.name">
                  <option v-for="it in data.itemsInCategory(c.name)" :key="it.id" :value="it.id">{{ it.nameLocal || it.name }}</option>
                </template>
              </select>
            </label>

            <div v-if="foodNode && foodNode.menuItemId" class="shared-block">
              <div class="shared-head"><span class="shared-dot"></span>Shared menu item</div>
              <p class="shared-note">Editing these changes this dish on every screen and the public menu.</p>
              <template v-if="boundItem">
                <label v-for="f in sharedFieldsFor(foodNode.type)" :key="f.key" class="field">
                  <span class="lbl">{{ f.label }}</span>
                  <input type="text" :value="sharedValue(f.key)" :disabled="!onEditMenuItem"
                    @change="editShared(foodNode.menuItemId, f.label, f.key, $event)" />
                </label>
                <p v-if="!onEditMenuItem" class="shared-note">Read-only here (no menu connection).</p>
              </template>
              <p v-else class="shared-note">Bind a dish above to edit its shared details.</p>
            </div>
          </div>
        </Transition>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.editor {
  --paper: #fcfbf8; --panel: #fff; --ink: #1c1b19; --muted: #8a857c; --faint: #b6b1a6;
  --line: #e7e4db; --line-strong: #d9d5ca; --accent: #c8412b; --accent-soft: #f7ece9; --ok: #3f7d4e;
  --mono: 'DM Mono', ui-monospace, monospace; --ui: 'Inter', system-ui, sans-serif;
  font-family: var(--ui); color: var(--ink); display: flex; flex-direction: column;
  height: 100%; min-height: 0;
}
/* ---- Toolbar ---- */
.toolbar { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-bottom: 1px solid var(--line); background: var(--panel); }
.doc-name { font: 600 15px var(--ui); border: 1px solid transparent; border-radius: 6px; padding: 4px 8px; max-width: 220px; }
.doc-name:focus { outline: none; border-color: var(--line-strong); }
.seg { display: inline-flex; border: 1px solid var(--line-strong); border-radius: 7px; overflow: hidden; }
.seg button { border: none; background: var(--panel); padding: 5px 12px; font: 500 11px var(--mono); text-transform: uppercase; letter-spacing: 0.04em; cursor: pointer; color: var(--muted); }
.seg button.on { background: var(--ink); color: var(--paper); }
.seg button:disabled { opacity: 0.32; cursor: default; }
.fmt select { border: 1px solid var(--line-strong); border-radius: 7px; padding: 5px 8px; font: 500 12px var(--ui); }
.overflow { font: 500 11px var(--mono); color: var(--accent); background: var(--accent-soft); padding: 4px 8px; border-radius: 6px; }
.fits { font: 500 11px var(--mono); color: var(--ok); }
.spacer { flex: 1; }
.save-state { font: 500 11px var(--mono); color: var(--faint); }
.toolbar .ghost { border: 1px solid var(--line-strong); background: var(--panel); border-radius: 7px; padding: 6px 12px; font: 500 12px var(--ui); cursor: pointer; }
.toolbar .primary { border: none; background: var(--accent); color: #fff; border-radius: 7px; padding: 6px 14px; font: 600 12px var(--ui); cursor: pointer; }

/* ---- Workspace: three anchored columns ---- */
.workspace { flex: 1; min-height: 0; display: grid; grid-template-columns: 220px 1fr 300px; gap: 0; }
.rail { border-right: 1px solid var(--line); display: flex; flex-direction: column; min-height: 0; background: var(--panel); }
.inspector { border-right: none; border-left: 1px solid var(--line); }
.rail-head { font: 500 11px var(--mono); text-transform: uppercase; letter-spacing: 0.1em; color: var(--muted); padding: 12px 14px 8px; }

.layers { list-style: none; margin: 0; padding: 0 8px; overflow: auto; flex: 1; }
.layers li { display: flex; align-items: center; gap: 2px; border-radius: 7px; padding: 2px; }
.layers li.sel { background: var(--accent-soft); box-shadow: inset 0 0 0 1px var(--accent); }
.layer-name { flex: 1; display: flex; align-items: center; gap: 7px; border: none; background: none; text-align: left; padding: 6px 6px; font: 500 12px var(--ui); cursor: pointer; color: var(--ink); min-width: 0; }
.dot { width: 8px; height: 8px; border-radius: 2px; background: var(--faint); flex-shrink: 0; }
.dot-text { background: #2563eb; } .dot-foodGrid { background: var(--accent); } .dot-banner { background: #b45309; }
.dot-image { background: #7c3aed; } .dot-shape { background: #0891b2; } .dot-foodItem { background: #16a34a; }
.ic { border: none; background: none; color: var(--faint); cursor: pointer; font-size: 12px; padding: 4px 5px; border-radius: 5px; }
.ic:hover { color: var(--ink); background: var(--paper); }
.ic.danger:hover { color: var(--accent); }
.add { display: flex; flex-wrap: wrap; gap: 5px; padding: 10px; border-top: 1px solid var(--line); }
.add button { border: 1px solid var(--line-strong); background: var(--panel); border-radius: 6px; padding: 5px 8px; font: 500 11px var(--mono); cursor: pointer; }
.add button:hover { border-color: var(--accent); color: var(--accent); }

/* ---- Canvas ---- */
.canvas-col { min-width: 0; min-height: 0; background: #ece9e2; padding: 16px; }
.stage { position: relative; width: 100%; height: 100%; }
.selbox { position: absolute; box-shadow: 0 0 0 2px var(--accent); border-radius: 2px; pointer-events: none; transition: left 0.16s ease, top 0.16s ease, width 0.16s ease, height 0.16s ease; }
.move { position: absolute; inset: 0; pointer-events: auto; cursor: move; }
.handle { position: absolute; width: 14px; height: 14px; background: #fff; border: 2px solid var(--accent); border-radius: 3px; pointer-events: auto; }
.handle.se { right: -8px; bottom: -8px; cursor: nwse-resize; }

/* ---- Inspector ---- */
.fields { padding: 0 14px 16px; overflow: auto; display: flex; flex-direction: column; gap: 10px; }
.node-kind { font: 600 13px var(--ui); color: var(--ink); }
.geom { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.g { display: flex; align-items: center; gap: 4px; font: 500 11px var(--mono); color: var(--muted); }
.g input { width: 100%; }
.field { display: flex; flex-direction: column; gap: 4px; }
.lbl { font: 500 10px var(--mono); text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); }
.fields input[type='text'], .fields input[type='number'], .fields textarea, .fields select {
  border: 1px solid var(--line-strong); border-radius: 6px; padding: 6px 8px; font: 400 13px var(--ui); color: var(--ink); width: 100%; box-sizing: border-box;
}
.fields input:focus, .fields textarea:focus, .fields select:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.empty { padding: 14px; color: var(--faint); font: 400 13px var(--ui); }
.locked .stage { pointer-events: none; }

/* ---- Shared (menu-wide) edit block ---- */
.shared-block { margin-top: 6px; padding: 10px; border: 1px dashed var(--accent); border-radius: 8px; background: var(--accent-soft); display: flex; flex-direction: column; gap: 8px; }
.shared-head { display: flex; align-items: center; gap: 7px; font: 600 11px var(--mono); text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); }
.shared-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); }
.shared-note { margin: 0; font: 400 11px var(--ui); color: var(--muted); line-height: 1.4; }
.shared-block input:disabled { opacity: 0.6; cursor: not-allowed; }

/* ---- Transitions (replaces Svelte in:fade) ---- */
.fade-enter-active, .fade-leave-active { transition: opacity 0.12s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
