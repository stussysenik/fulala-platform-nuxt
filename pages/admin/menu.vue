<script setup lang="ts">
// ============================================================================
// Menu Manager — drag-and-drop "lego block" builder with live TV preview.
//
// State is owned by an XState v5 machine (utils/menu/machine.ts). Every
// mutation does an OPTIMISTIC local update via pure immutable transitions
// (utils/menu/transitions.ts), snapshots the previous state, then runs the
// Effect.ts API layer (utils/menu/api.ts). On success the optimistic state
// stands; on failure we ROLL BACK and surface a typed error. No silent
// catches, no empty states — load errors render an explicit Retry affordance.
// ============================================================================

import { useMachine } from '@xstate/vue'
import { useAuth } from '~/composables/useAuth.ts'
import { useLocale } from '~/composables/useLocale.ts'
import { menuMachine } from '~/utils/menu/machine.ts'
import type { Category, MenuItem } from '~/utils/types.ts'

definePageMeta({ layout: 'admin' })

const auth = useAuth()
const locale = useLocale()
const router = useRouter()

// ── Machine ────────────────────────────────────────────────────────────────
const { snapshot, send } = useMachine(menuMachine)

const groups = computed(() => snapshot.value.context.groups)
const isLoading = computed(() => snapshot.value.matches('loading'))
const isLoadError = computed(() => snapshot.value.matches('loadError'))
const lastError = computed(() => snapshot.value.context.lastError)
const saving = computed(() => snapshot.value.context.saving)

// ── Audit history (retraceable per any user) ───────────────────────────────
const auditEntries = computed(() => snapshot.value.context.auditEntries)
const auditLoading = computed(() => snapshot.value.context.auditLoading)

/** Distinct actors that appear in the history — drives the filter dropdown. */
const auditActors = computed(() => {
  const map = new Map<string, { id: string; name: string | null; role: string }>()
  for (const e of auditEntries.value) {
    if (!map.has(e.actorId)) map.set(e.actorId, { id: e.actorId, name: e.actorName, role: e.actorRole })
  }
  return [...map.values()]
})

// Local filter state for the history panel.
const auditFilterActor = ref<string | undefined>(undefined)
const auditFilterAction = ref<string | undefined>(undefined)
const showHistory = ref(false)

const AUDIT_ACTION_LABELS: Record<string, string> = {
  create: 'Created',
  update: 'Updated',
  delete: 'Deleted',
  toggle: 'Toggled',
  reorder: 'Reordered',
}

function describeAuditEntry(e: typeof auditEntries.value[number]): string {
  const entity = e.entityId === '*' ? 'all' : e.entityId
  const action = AUDIT_ACTION_LABELS[e.action] ?? e.action
  if (e.action === 'toggle') {
    const to = e.after && typeof e.after === 'object' && 'isActive' in (e.after as object)
      ? ((e.after as { isActive: boolean }).isActive ? 'visible' : 'hidden')
      : (e.after as { isAvailable: boolean } | null)?.isAvailable ? 'available' : 'unavailable'
    return `${action} ${e.entityType} ${entity} → ${to}`
  }
  return `${action} ${e.entityType} ${entity}`
}

function fmtTime(ts: number): string {
  return new Date(ts).toLocaleString('cs', { dateStyle: 'short', timeStyle: 'medium' })
}

function applyAuditFilter() {
  send({
    type: 'LOAD_AUDIT',
    query: {
      actorId: auditFilterActor.value,
      action: auditFilterAction.value,
      limit: 200,
    },
  })
}

onMounted(async () => {
  await auth.fetchMe()
  if (!auth.isAuthenticated.value) router.push('/admin/login')
  // The machine self-loads via its `loading` invoke actor — no manual fetch.
})

// ---------------------------------------------------------------------------
// Computed: TV preview data (only active + available), stats
// ---------------------------------------------------------------------------
const tvPreviewData = computed(() =>
  groups.value
    .filter(g => g.category.isActive)
    .map(g => ({ category: g.category, items: g.items.filter(i => i.isAvailable) })),
)

const stats = computed(() => {
  const allItems = groups.value.flatMap(g => g.items)
  return {
    total: allItems.length,
    available: allItems.filter(i => i.isAvailable).length,
    categories: groups.value.filter(g => g.category.isActive).length,
    hidden: groups.value.filter(g => !g.category.isActive).length,
  }
})

// ---------------------------------------------------------------------------
// Drag state (purely visual — data lives in the machine)
// ---------------------------------------------------------------------------
const dragItem = ref<{ itemId: string; fromCatId: string } | null>(null)
const dragOverCatId = ref<string | null>(null)
const dragOverItemIndex = ref<number | null>(null)
const dragCategoryId = ref<string | null>(null)
const dragOverCategoryId = ref<string | null>(null)

function clearDrag() {
  dragItem.value = null
  dragOverCatId.value = null
  dragOverItemIndex.value = null
  dragCategoryId.value = null
  dragOverCategoryId.value = null
}

// ---------------------------------------------------------------------------
// Item drag & drop — translate DOM events into machine events
// ---------------------------------------------------------------------------
function onItemDragStart(e: DragEvent, itemId: string, fromCatId: string) {
  dragItem.value = { itemId, fromCatId }
  dragCategoryId.value = null
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', itemId)
  }
}

function onItemDragOver(e: DragEvent, catId: string, itemIndex: number) {
  e.preventDefault()
  if (dragItem.value) {
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
    dragOverCatId.value = catId
    dragOverItemIndex.value = itemIndex
  }
}

function onCatDragOver(e: DragEvent, catId: string) {
  e.preventDefault()
  if (dragItem.value) {
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
    dragOverCatId.value = catId
  }
}

function onItemDrop(_e: DragEvent, toCatId: string, toIndex: number) {
  const { itemId } = dragItem.value ?? {}
  if (!itemId) return
  // Optimistic update + persist happens inside the machine.
  send({ type: 'MOVE_ITEM', itemId, toCatId, toIndex })
  clearDrag()
}

function onItemDragEnd() {
  clearDrag()
}

// ---------------------------------------------------------------------------
// Category drag & drop (reorder)
// ---------------------------------------------------------------------------
function onCategoryDragStart(e: DragEvent, catId: string) {
  dragCategoryId.value = catId
  dragItem.value = null
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', catId)
  }
}

function onCategoryDragOver(e: DragEvent, catId: string) {
  e.preventDefault()
  if (dragCategoryId.value && dragCategoryId.value !== catId) {
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
    dragOverCategoryId.value = catId
  }
}

function onCategoryDrop(_e: DragEvent, toCatId: string) {
  const fromCatId = dragCategoryId.value
  if (!fromCatId || fromCatId === toCatId) return
  const fromIdx = groups.value.findIndex(g => g.category.id === fromCatId)
  const toIdx = groups.value.findIndex(g => g.category.id === toCatId)
  if (fromIdx === -1 || toIdx === -1) return
  send({ type: 'MOVE_CATEGORY', fromIndex: fromIdx, toIndex: toIdx })
  clearDrag()
}

// ---------------------------------------------------------------------------
// Toggles, quick add, delete — all delegated to the machine
// ---------------------------------------------------------------------------
function toggleCategoryActive(catId: string) {
  send({ type: 'TOGGLE_CATEGORY', catId })
}

function toggleItemAvailable(item: MenuItem) {
  send({ type: 'TOGGLE_ITEM', itemId: item.id })
}

function deleteItem(itemId: string) {
  if (!confirm('Archive this item? It will be hidden but kept in the database.')) return
  send({ type: 'DELETE_ITEM', itemId })
}

// Quick add item (local form state; submit goes through the machine)
const quickAddCatId = ref<string | null>(null)
const quickAddName = ref('')
const quickAddPrice = ref<number>(0)

function startQuickAdd(catId: string) {
  quickAddCatId.value = catId
  quickAddName.value = ''
  quickAddPrice.value = 0
}

function submitQuickAdd() {
  if (!quickAddCatId.value || !quickAddName.value.trim()) return
  send({
    type: 'QUICK_ADD',
    name: quickAddName.value.trim(),
    price: quickAddPrice.value,
    catId: quickAddCatId.value,
  })
  quickAddCatId.value = null
  quickAddName.value = ''
  quickAddPrice.value = 0
}

// ---------------------------------------------------------------------------
// Category modal
// ---------------------------------------------------------------------------
const showCatModal = ref(false)
const editingCat = ref<Category | null>(null)
const catForm = ref({ name: '', displayName: '', displayNameLocal: '', subtitle: '' })

function openCreateCategory() {
  editingCat.value = null
  catForm.value = { name: '', displayName: '', displayNameLocal: '', subtitle: '' }
  showCatModal.value = true
}

function openEditCategory(cat: Category) {
  editingCat.value = cat
  catForm.value = {
    name: cat.name,
    displayName: cat.displayName,
    displayNameLocal: cat.displayNameLocal ?? '',
    subtitle: cat.subtitle ?? '',
  }
  showCatModal.value = true
}

function saveCategory() {
  const f = catForm.value
  if (!f.name || !f.displayName) return
  if (editingCat.value) {
    send({
      type: 'SAVE_CATEGORY',
      id: editingCat.value.id,
      body: {
        name: f.name,
        displayName: f.displayName,
        displayNameLocal: f.displayNameLocal || undefined,
        subtitle: f.subtitle || undefined,
      },
    })
  } else {
    send({
      type: 'CREATE_CATEGORY',
      input: {
        name: f.name,
        displayName: f.displayName,
        displayNameLocal: f.displayNameLocal || undefined,
        subtitle: f.subtitle || undefined,
        sortOrder: groups.value.length,
      },
    })
  }
  showCatModal.value = false
  editingCat.value = null
}

// ---------------------------------------------------------------------------
// Full item edit modal
// ---------------------------------------------------------------------------
const showItemModal = ref(false)
const editingItem = ref<MenuItem | null>(null)
const itemForm = ref({
  name: '',
  nameLocal: '',
  nameChinese: '',
  nameGerman: '',
  description: '',
  price: 0,
  categoryId: '',
  quantity: '',
  signatureEmoji: '',
  imageUrl: '',
  isAvailable: true,
  isFeatured: false,
  isSweet: false,
  isGlutenFree: false,
})

function openEditItem(item: MenuItem) {
  editingItem.value = item
  itemForm.value = {
    name: item.name,
    nameLocal: item.nameLocal ?? '',
    nameChinese: item.nameChinese ?? '',
    nameGerman: item.nameGerman ?? '',
    description: item.description ?? '',
    price: item.price,
    categoryId: item.categoryId,
    quantity: item.quantity ?? '',
    signatureEmoji: item.signatureEmoji ?? '',
    imageUrl: item.imageUrl ?? '',
    isAvailable: item.isAvailable,
    isFeatured: !!item.isFeatured,
    isSweet: !!item.isSweet,
    isGlutenFree: !!item.isGlutenFree,
  }
  showItemModal.value = true
}

function saveItem() {
  const f = itemForm.value
  if (!f.name || !f.categoryId || !editingItem.value) return
  send({
    type: 'SAVE_ITEM',
    id: editingItem.value.id,
    body: {
      name: f.name,
      nameLocal: f.nameLocal || undefined,
      nameChinese: f.nameChinese || undefined,
      nameGerman: f.nameGerman || undefined,
      description: f.description || undefined,
      price: f.price,
      categoryId: f.categoryId,
      quantity: f.quantity || undefined,
      signatureEmoji: f.signatureEmoji || undefined,
      imageUrl: f.imageUrl || undefined,
      isAvailable: f.isAvailable,
      isFeatured: f.isFeatured,
      isSweet: f.isSweet,
      isGlutenFree: f.isGlutenFree,
    },
  })
  // Modal closes via the watcher below when the persist returns to `ready`.
}

// Close the item modal once the save/delete persist returns to `ready`.
watch(
  [() => snapshot.value.value, () => snapshot.value.context.lastError],
  ([state, err], [prevState]) => {
    const terminal = ['loading', 'loadError', 'ready']
    const wasPersisting = !terminal.includes(prevState as string)
    if (wasPersisting && state === 'ready' && !err && showItemModal.value) {
      showItemModal.value = false
      editingItem.value = null
    }
  },
)
</script>

<template>
  <div class="mm-shell">
    <!-- ============================================================ -->
    <!-- HEADER                                                    -->
    <!-- ============================================================ -->
    <header class="mm-header">
      <div class="mm-header-left">
        <h1>Menu Builder</h1>
        <p class="mm-subtitle">
          Drag & drop to organize · {{ stats.total }} items · {{ stats.categories }} categories
          <span v-if="stats.hidden" class="mm-hidden-badge">{{ stats.hidden }} hidden</span>
        </p>
      </div>
      <div class="mm-header-actions">
        <button
          class="mm-btn mm-btn-ghost"
          :class="{ 'mm-btn-active': showHistory }"
          title="Show full change history"
          @click="showHistory = !showHistory"
        >
          📜 History
        </button>
        <button class="mm-btn mm-btn-secondary" @click="openCreateCategory">+ Category</button>
        <a href="/menu" target="_blank" class="mm-btn mm-btn-ghost">👁 Preview</a>
      </div>
    </header>

    <!-- ============================================================ -->
    <!-- MAIN: two-pane                                          -->
    <!-- ============================================================ -->
    <div class="mm-panes">
      <!-- LEFT: Drag builder -->
      <div class="mm-builder">
        <!-- Operation error banner (never silent) -->
        <div v-if="lastError" class="mm-error-banner">
          <span>{{ lastError }}</span>
          <button class="mm-error-dismiss" title="Dismiss" @click="send({ type: 'DISMISS_ERROR' })">✕</button>
        </div>

        <div v-if="isLoading" class="mm-loading">Loading…</div>

        <div v-else-if="isLoadError" class="mm-load-error">
          <p>Couldn't load the menu</p>
          <p class="mm-load-error-detail">{{ lastError }}</p>
          <button class="mm-btn mm-btn-primary" @click="send({ type: 'RETRY' })">Retry</button>
        </div>

        <div v-else class="mm-groups">
          <div
            v-for="(group, gIdx) in groups"
            :key="group.category.id"
            class="mm-group"
            :class="{
              'is-drag-over-cat': dragOverCategoryId === group.category.id && dragCategoryId,
              'is-inactive': !group.category.isActive,
            }"
            draggable="true"
            @dragstart="onCategoryDragStart($event, group.category.id)"
            @dragover.prevent="onCategoryDragOver($event, group.category.id)"
            @drop="onCategoryDrop($event, group.category.id)"
            @dragend="onItemDragEnd"
          >
            <!-- Category header -->
            <div class="mm-group-header" :style="{ borderLeftColor: group.category.isActive ? '#E83636' : '#d1d5db' }">
              <div class="mm-group-title-row">
                <span class="mm-drag-handle-cat" title="Drag to reorder category">⋮⋮</span>
                <h2 class="mm-group-title">{{ group.category.displayName }}</h2>
                <span v-if="group.category.displayNameLocal" class="mm-group-local">{{ group.category.displayNameLocal }}</span>
                <span class="mm-group-count">{{ group.items.length }}</span>
              </div>
              <div class="mm-group-actions">
                <button
                  class="mm-icon-btn"
                  :class="{ 'is-active': group.category.isActive }"
                  :title="group.category.isActive ? 'Hide from TV' : 'Show on TV'"
                  @click="toggleCategoryActive(group.category.id)"
                >
                  {{ group.category.isActive ? '👁' : '🚫' }}
                </button>
                <button class="mm-icon-btn" title="Edit category" @click="openEditCategory(group.category)">✎</button>
                <button class="mm-icon-btn mm-icon-btn-add" title="Add item to this category" @click="startQuickAdd(group.category.id)">+</button>
              </div>
            </div>

            <!-- Items in this category -->
            <div
              class="mm-items"
              @dragover.prevent="onCatDragOver($event, group.category.id)"
              @drop="onItemDrop($event, group.category.id, group.items.length)"
            >
              <div
                v-for="(item, iIdx) in group.items"
                :key="item.id"
                class="mm-item"
                :class="{
                  'is-dragging': dragItem?.itemId === item.id,
                  'is-drag-over': dragOverCatId === group.category.id && dragOverItemIndex === iIdx && dragItem?.itemId !== item.id,
                  'is-unavailable': !item.isAvailable,
                }"
                draggable="true"
                @dragstart="onItemDragStart($event, item.id, group.category.id)"
                @dragover.prevent="onItemDragOver($event, group.category.id, iIdx)"
                @drop.stop="onItemDrop($event, group.category.id, iIdx)"
                @dragend="onItemDragEnd"
              >
                <span class="mm-drag-handle" title="Drag to move">⋮⋮</span>
                <div class="mm-item-emoji">{{ item.signatureEmoji || '🍽️' }}</div>
                <div class="mm-item-info">
                  <span class="mm-item-name">{{ item.nameLocal || item.name }}</span>
                  <span class="mm-item-price">{{ locale.money(item.price) }}</span>
                </div>
                <div class="mm-item-badges">
                  <span v-if="item.isFeatured" class="mm-badge mm-badge-feat">★</span>
                  <span v-if="item.isSweet" class="mm-badge">🍰</span>
                  <span v-if="item.isGlutenFree" class="mm-badge">GF</span>
                </div>
                <div class="mm-item-actions">
                  <button
                    class="mm-toggle"
                    :class="{ off: !item.isAvailable }"
                    :title="item.isAvailable ? 'Available' : 'Hidden'"
                    @click="toggleItemAvailable(item)"
                  >
                    {{ item.isAvailable ? '✓' : '✗' }}
                  </button>
                  <button class="mm-icon-btn sm" @click="openEditItem(item)">✎</button>
                  <button class="mm-icon-btn sm danger" @click="deleteItem(item.id)">✕</button>
                </div>
              </div>

              <!-- Empty state -->
              <div v-if="group.items.length === 0" class="mm-items-empty">
                No items — drag items here or click + to add
              </div>

              <!-- Quick add row -->
              <div v-if="quickAddCatId === group.category.id" class="mm-quick-add">
                <input
                  v-model="quickAddName"
                  class="mm-qa-name"
                  placeholder="Dish name…"
                  @keydown.enter="submitQuickAdd"
                  autofocus
                />
                <input
                  v-model.number="quickAddPrice"
                  type="number"
                  class="mm-qa-price"
                  placeholder="Price"
                />
                <button class="mm-btn mm-btn-primary sm" :disabled="!quickAddName.trim()" @click="submitQuickAdd">Add</button>
                <button class="mm-btn mm-btn-ghost sm" @click="quickAddCatId = null">✕</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- RIGHT: Live TV preview -->
      <div class="mm-preview">
        <div class="mm-preview-header">
          <h3>📺 Live TV Preview</h3>
          <span class="mm-preview-note">Exactly what guests see</span>
        </div>
        <div class="mm-tv-frame">
          <div class="mm-tv-screen">
            <div class="mm-tv-inner">
              <LayoutRenderer
                v-if="tvPreviewData.length > 0"
                :menu-data="tvPreviewData"
                page-type="display"
                layout-override="standard-list"
              />
              <div v-else class="mm-tv-empty">
                <p>No active categories</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ============================================================ -->
    <!-- ITEM EDIT MODAL                                              -->
    <!-- ============================================================ -->
    <div v-if="showItemModal" class="mm-modal-overlay" @click="showItemModal = false">
      <div class="mm-modal" @click.stop>
        <h3 class="mm-modal-title">Edit dish</h3>
        <div class="mm-modal-body">
          <div class="mm-form-row">
            <label>Name *</label>
            <input v-model="itemForm.name" placeholder="Shrimp Har Gow" />
          </div>
          <div class="mm-form-grid">
            <div class="mm-form-row">
              <label>Czech</label>
              <input v-model="itemForm.nameLocal" placeholder="Krevetové knedlíčky" />
            </div>
            <div class="mm-form-row">
              <label>Chinese</label>
              <input v-model="itemForm.nameChinese" placeholder="虾饺" />
            </div>
          </div>
          <div class="mm-form-row">
            <label>German</label>
            <input v-model="itemForm.nameGerman" placeholder="Garnelen-Dumplings" />
          </div>
          <div class="mm-form-row">
            <label>Description</label>
            <input v-model="itemForm.description" placeholder="Crystal shrimp dumplings" />
          </div>
          <div class="mm-form-grid">
            <div class="mm-form-row">
              <label>Price (CZK) *</label>
              <input v-model.number="itemForm.price" type="number" />
            </div>
            <div class="mm-form-row">
              <label>Category</label>
              <select v-model="itemForm.categoryId">
                <option v-for="g in groups" :key="g.category.id" :value="g.category.id">{{ g.category.displayName }}</option>
              </select>
            </div>
          </div>
          <div class="mm-form-grid">
            <div class="mm-form-row">
              <label>Quantity</label>
              <input v-model="itemForm.quantity" placeholder="6ks" />
            </div>
            <div class="mm-form-row">
              <label>Emoji</label>
              <input v-model="itemForm.signatureEmoji" placeholder="🦐" />
            </div>
          </div>
          <div class="mm-form-row">
            <label>Image URL</label>
            <input v-model="itemForm.imageUrl" placeholder="/food/shrimp-dumplings.webp" />
          </div>
          <div class="mm-form-row">
            <label>Flags</label>
            <div class="mm-flags">
              <label class="mm-flag"><input v-model="itemForm.isAvailable" type="checkbox" /> Available</label>
              <label class="mm-flag"><input v-model="itemForm.isFeatured" type="checkbox" /> Featured</label>
              <label class="mm-flag"><input v-model="itemForm.isSweet" type="checkbox" /> Sweet</label>
              <label class="mm-flag"><input v-model="itemForm.isGlutenFree" type="checkbox" /> Gluten-free</label>
            </div>
          </div>
        </div>
        <div class="mm-modal-footer">
          <button class="mm-btn mm-btn-secondary" @click="showItemModal = false">Cancel</button>
          <button class="mm-btn mm-btn-primary" :disabled="!itemForm.name || !itemForm.categoryId" @click="saveItem">Save</button>
        </div>
      </div>
    </div>

    <!-- ============================================================ -->
    <!-- CATEGORY MODAL                                               -->
    <!-- ============================================================ -->
    <div v-if="showCatModal" class="mm-modal-overlay" @click="showCatModal = false">
      <div class="mm-modal sm" @click.stop>
        <h3 class="mm-modal-title">{{ editingCat ? 'Edit category' : 'New category' }}</h3>
        <div class="mm-modal-body">
          <div class="mm-form-row">
            <label>Slug *</label>
            <input v-model="catForm.name" placeholder="noodle-soups" />
          </div>
          <div class="mm-form-row">
            <label>Display name *</label>
            <input v-model="catForm.displayName" placeholder="NOODLE SOUPS" />
          </div>
          <div class="mm-form-row">
            <label>Czech name</label>
            <input v-model="catForm.displayNameLocal" placeholder="POLÉVKY S NUDLEMI" />
          </div>
          <div class="mm-form-row">
            <label>Subtitle</label>
            <input v-model="catForm.subtitle" placeholder="Mains / Hlavní jídla" />
          </div>
        </div>
        <div class="mm-modal-footer">
          <button class="mm-btn mm-btn-secondary" @click="showCatModal = false">Cancel</button>
          <button class="mm-btn mm-btn-primary" :disabled="!catForm.name || !catForm.displayName" @click="saveCategory">
            {{ editingCat ? 'Save' : 'Create' }}
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- ============================================================ -->
  <!-- AUDIT HISTORY — retraceable record of every change, per user -->
  <!-- ============================================================ -->
  <div v-if="showHistory" class="mm-history-overlay" @click="showHistory = false">
    <div class="mm-history" @click.stop>
      <div class="mm-history-header">
        <h2>Change history</h2>
        <div class="mm-history-filters">
          <select v-model="auditFilterActor" class="mm-select" @change="applyAuditFilter">
            <option :value="undefined">All users</option>
            <option v-for="a in auditActors" :key="a.id" :value="a.id">
              {{ a.name || a.id }} ({{ a.role }})
            </option>
          </select>
          <select v-model="auditFilterAction" class="mm-select" @change="applyAuditFilter">
            <option :value="undefined">All actions</option>
            <option v-for="label in AUDIT_ACTION_LABELS" :key="label" :value="label.toLowerCase()">{{ label }}</option>
          </select>
          <button class="mm-btn mm-btn-secondary" @click="applyAuditFilter">Refresh</button>
        </div>
        <button class="mm-icon-btn" title="Close" @click="showHistory = false">✕</button>
      </div>

      <p class="mm-history-note">
        Hash-chained &amp; tamper-evident — every create, update, delete, toggle, and reorder is recorded with who, when, and before/after.
      </p>

      <div v-if="auditLoading" class="mm-loading">Loading history…</div>
      <div v-else-if="auditEntries.length === 0" class="mm-history-empty">No changes recorded yet.</div>
      <ul v-else class="mm-history-list">
        <li v-for="e in auditEntries" :key="e.id" class="mm-history-row">
          <span class="mm-history-action" :class="`mm-action-${e.action}`">{{ AUDIT_ACTION_LABELS[e.action] ?? e.action }}</span>
          <span class="mm-history-desc">{{ describeAuditEntry(e) }}</span>
          <span class="mm-history-meta">
            <strong>{{ e.actorName || e.actorId }}</strong> · {{ e.actorRole }} · {{ fmtTime(e.at) }}
          </span>
          <code class="mm-history-hash" :title="e.hash">{{ e.hash.slice(0, 8) }}</code>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
/* ── Shell ── */
.mm-shell {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 3.5rem);
  min-height: 0;
  overflow: hidden;
}

/* ── Header ── */
.mm-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #E8E8E4;
  background: #fff;
  flex-shrink: 0;
}
.mm-header-left h1 {
  font-size: 1.15rem;
  font-weight: 700;
  color: #2C2C2C;
  margin: 0;
}
.mm-subtitle {
  font-size: 0.75rem;
  color: #6B6B6B;
  margin: 0.15rem 0 0;
}
.mm-hidden-badge {
  display: inline-block;
  margin-left: 0.5rem;
  padding: 0.1rem 0.4rem;
  background: rgba(156, 163, 175, 0.15);
  border-radius: 999px;
  font-size: 0.65rem;
  font-weight: 600;
  color: #6B6B6B;
}
.mm-header-actions {
  display: flex;
  gap: 0.5rem;
}

/* ── Buttons ── */
.mm-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.85rem;
  border: none;
  border-radius: 0.5rem;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
  text-decoration: none;
}
.mm-btn.sm { padding: 0.3rem 0.6rem; font-size: 0.72rem; }
.mm-btn-primary { background: #E83636; color: #fff; }
.mm-btn-primary:hover { filter: brightness(1.1); }
.mm-btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }
.mm-btn-secondary { background: #FAFAF8; color: #525252; border: 1px solid #E8E8E4; }
.mm-btn-secondary:hover { border-color: #2C2C2C; color: #2C2C2C; }
.mm-btn-ghost { background: transparent; color: #525252; border: 1px solid #E8E8E4; }
.mm-btn-ghost:hover { border-color: #2563eb; color: #2563eb; }

/* ── Two panes ── */
.mm-panes {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0;
}
@media (max-width: 1100px) {
  .mm-panes { grid-template-columns: 1fr; grid-template-rows: 1fr 1fr; }
}

/* ── Builder (left) ── */
.mm-builder {
  overflow-y: auto;
  padding: 1rem;
  border-right: 1px solid #E8E8E4;
  background: #f8f6f0;
}
.mm-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #6B6B6B;
}

/* ── Error banner (operation failed) ── */
.mm-error-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin: 0.75rem 0.75rem 0;
  padding: 0.6rem 0.85rem;
  background: rgba(232, 54, 54, 0.08);
  border: 1px solid rgba(232, 54, 54, 0.3);
  border-radius: 0.5rem;
  font-size: 0.78rem;
  color: #b91c1c;
  font-weight: 500;
}
.mm-error-dismiss {
  border: none;
  background: transparent;
  color: #b91c1c;
  cursor: pointer;
  font-size: 0.8rem;
  opacity: 0.7;
}
.mm-error-dismiss:hover { opacity: 1; }

/* ── Load error (initial fetch failed) ── */
.mm-load-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 100%;
  color: #6B6B6B;
  text-align: center;
  padding: 2rem;
}
.mm-load-error p:first-child {
  font-weight: 700;
  color: #2C2C2C;
  margin: 0;
}
.mm-load-error-detail {
  font-size: 0.72rem;
  color: #b91c1c;
  max-width: 24rem;
  margin: 0;
}

/* ── Category groups ── */
.mm-groups {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.mm-group {
  background: #fff;
  border: 1px solid #E8E8E4;
  border-radius: 0.6rem;
  overflow: hidden;
  transition: border-color 0.15s, box-shadow 0.15s, opacity 0.15s;
}
.mm-group:hover {
  border-color: #d4d4d0;
}
.mm-group.is-drag-over-cat {
  border-color: #E83636;
  box-shadow: 0 0 0 2px rgba(232, 54, 54, 0.15);
}
.mm-group.is-inactive {
  opacity: 0.65;
  border-style: dashed;
}

/* ── Group header ── */
.mm-group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.6rem 0.75rem;
  border-bottom: 1px solid #F0F0EC;
  border-left: 3px solid;
}
.mm-group-title-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.mm-drag-handle-cat {
  font-size: 0.75rem;
  color: #d4d4d0;
  cursor: grab;
  user-select: none;
  letter-spacing: -2px;
}
.mm-drag-handle-cat:active { cursor: grabbing; }
.mm-group-title {
  font-size: 0.85rem;
  font-weight: 700;
  color: #2C2C2C;
  margin: 0;
}
.mm-group-local {
  font-size: 0.65rem;
  color: #9ca3af;
}
.mm-group-count {
  font-size: 0.6rem;
  color: #9ca3af;
  background: #F5F5F2;
  padding: 0.05rem 0.35rem;
  border-radius: 999px;
  font-weight: 600;
}
.mm-group-actions {
  display: flex;
  gap: 0.2rem;
}

/* ── Icon buttons ── */
.mm-icon-btn {
  width: 1.65rem;
  height: 1.65rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #E8E8E4;
  border-radius: 0.35rem;
  background: #fff;
  font-size: 0.7rem;
  cursor: pointer;
  transition: all 0.1s;
}
.mm-icon-btn:hover { border-color: #d4d4d0; background: #FAFAF8; }
.mm-icon-btn.is-active { border-color: #16a34a; background: rgba(22, 163, 74, 0.06); }
.mm-icon-btn-add { border-color: #E83636; color: #E83636; }
.mm-icon-btn-add:hover { background: rgba(232, 54, 54, 0.06); border-color: #E83636; }
.mm-icon-btn.sm { width: 1.4rem; height: 1.4rem; font-size: 0.65rem; }
.mm-icon-btn.danger:hover { border-color: #E83636; color: #E83636; }

/* ── Items list ── */
.mm-items {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 0.25rem;
  min-height: 2rem;
}
.mm-items-empty {
  padding: 0.75rem;
  text-align: center;
  font-size: 0.7rem;
  color: #9ca3af;
}

/* ── Item row (lego block) ── */
.mm-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.55rem;
  border: 1px solid transparent;
  border-radius: 0.4rem;
  cursor: grab;
  transition: all 0.15s;
  position: relative;
}
.mm-item:hover {
  background: #FAFAF8;
  border-color: #E8E8E4;
}
.mm-item:active { cursor: grabbing; }
.mm-item.is-dragging {
  opacity: 0.4;
  background: rgba(232, 54, 54, 0.04);
}
.mm-item.is-drag-over {
  border-color: #E83636;
  background: rgba(232, 54, 54, 0.04);
}
.mm-item.is-drag-over::before {
  content: '';
  position: absolute;
  top: -1px;
  left: 0;
  right: 0;
  height: 2px;
  background: #E83636;
  border-radius: 1px;
}
.mm-item.is-unavailable {
  opacity: 0.5;
}
.mm-drag-handle {
  font-size: 0.65rem;
  color: #d4d4d0;
  user-select: none;
  letter-spacing: -2px;
  flex-shrink: 0;
}
.mm-item-emoji {
  font-size: 1rem;
  flex-shrink: 0;
}
.mm-item-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.05rem;
}
.mm-item-name {
  font-size: 0.78rem;
  font-weight: 600;
  color: #2C2C2C;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mm-item-price {
  font-size: 0.7rem;
  color: #6B6B6B;
  font-weight: 500;
}
.mm-item-badges {
  display: flex;
  gap: 0.15rem;
  flex-shrink: 0;
}
.mm-badge {
  font-size: 0.6rem;
  padding: 0.05rem 0.25rem;
  background: #F5F5F2;
  border-radius: 4px;
}
.mm-badge-feat {
  background: rgba(232, 54, 54, 0.1);
  color: #E83636;
}
.mm-item-actions {
  display: flex;
  gap: 0.15rem;
  flex-shrink: 0;
  align-items: center;
}

/* ── Toggle ── */
.mm-toggle {
  width: 1.4rem;
  height: 1.4rem;
  border-radius: 50%;
  border: 1px solid #16a34a;
  background: rgba(22, 163, 74, 0.08);
  color: #16a34a;
  font-size: 0.6rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}
.mm-toggle.off {
  border-color: #d1d5db;
  background: rgba(156, 163, 175, 0.08);
  color: #9ca3af;
}
.mm-toggle:hover { transform: scale(1.1); }

/* ── Quick add ── */
.mm-quick-add {
  display: flex;
  gap: 0.35rem;
  padding: 0.4rem;
  border-top: 1px dashed #E8E8E4;
  margin-top: 0.25rem;
}
.mm-qa-name {
  flex: 1;
  padding: 0.35rem 0.5rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.35rem;
  font-size: 0.78rem;
}
.mm-qa-name:focus { outline: none; border-color: #E83636; }
.mm-qa-price {
  width: 4.5rem;
  padding: 0.35rem 0.5rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.35rem;
  font-size: 0.78rem;
}
.mm-qa-price:focus { outline: none; border-color: #E83636; }

/* ── Preview (right) ── */
.mm-preview {
  display: flex;
  flex-direction: column;
  background: #ece9e2;
  border-left: 1px solid #E8E8E4;
  overflow: hidden;
}
.mm-preview-header {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #E8E8E4;
  background: #fff;
  flex-shrink: 0;
}
.mm-preview-header h3 {
  font-size: 0.85rem;
  font-weight: 700;
  color: #2C2C2C;
  margin: 0;
}
.mm-preview-note {
  font-size: 0.65rem;
  color: #9ca3af;
}

/* ── TV frame ── */
.mm-tv-frame {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  overflow: hidden;
}
.mm-tv-screen {
  width: 100%;
  max-width: 380px;
  aspect-ratio: 9 / 16;
  background: #fff;
  border-radius: 0.75rem;
  box-shadow: 0 8px 30px -8px rgba(0, 0, 0, 0.18), 0 0 0 1px rgba(0, 0, 0, 0.06);
  overflow: hidden;
  position: relative;
}
.mm-tv-inner {
  position: absolute;
  inset: 0;
  overflow-y: auto;
  padding: 0.75rem;
  font-size: 0.7rem;
}
.mm-tv-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #9ca3af;
  font-size: 0.8rem;
}

/* ── Modal ── */
.mm-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: rgba(0, 0, 0, 0.5);
}
.mm-modal {
  width: 100%;
  max-width: 32rem;
  max-height: 90vh;
  overflow-y: auto;
  background: #fff;
  border-radius: 1rem;
  border: 1px solid #E8E8E4;
  box-shadow: 0 20px 60px -15px rgba(0, 0, 0, 0.2);
}
.mm-modal.sm { max-width: 24rem; }
.mm-modal-title {
  font-size: 1rem;
  font-weight: 700;
  color: #2C2C2C;
  padding: 1.25rem 1.5rem 0;
}
.mm-modal-body {
  padding: 1rem 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}
.mm-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  padding: 1rem 1.5rem;
  border-top: 1px solid #E8E8E4;
}

/* ── Form ── */
.mm-form-row { display: flex; flex-direction: column; gap: 0.2rem; }
.mm-form-row label {
  font-size: 0.65rem;
  font-weight: 600;
  color: #6B6B6B;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.mm-form-row input,
.mm-form-row select {
  padding: 0.45rem 0.65rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.35rem;
  font-size: 0.82rem;
  color: #2C2C2C;
}
.mm-form-row input:focus,
.mm-form-row select:focus {
  outline: none;
  border-color: #E83636;
  box-shadow: 0 0 0 3px rgba(232, 54, 54, 0.08);
}
.mm-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.65rem;
}
.mm-flags {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
}
.mm-flag {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.78rem;
  color: #525252;
  cursor: pointer;
}
.mm-flag input { accent-color: #E83636; }

/* ── History toggle (header) ── */
.mm-btn-active { box-shadow: inset 0 0 0 2px #E83636; }

/* ── History panel ── */
.mm-history-overlay {
  position: fixed; inset: 0; background: rgba(0, 0, 0, 0.45);
  display: flex; align-items: center; justify-content: center; z-index: 200;
}
.mm-history {
  background: #fff; border-radius: 12px; width: min(860px, 94vw); max-height: 86vh;
  display: flex; flex-direction: column; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.3); overflow: hidden;
}
.mm-history-header {
  display: flex; align-items: center; gap: 1rem; padding: 1rem 1.25rem;
  border-bottom: 1px solid #eee;
}
.mm-history-header h2 { font-size: 1.1rem; margin: 0; flex-shrink: 0; }
.mm-history-filters { display: flex; gap: 0.5rem; flex: 1; align-items: center; }
.mm-select {
  padding: 0.4rem 0.6rem; border: 1px solid #d1d5db; border-radius: 6px;
  font-size: 0.82rem; background: #fff;
}
.mm-history-note {
  margin: 0; padding: 0.6rem 1.25rem; font-size: 0.75rem; color: #737373;
  background: #fafafa; border-bottom: 1px solid #eee;
}
.mm-history-list { list-style: none; margin: 0; padding: 0; overflow-y: auto; }
.mm-history-empty { padding: 2rem; text-align: center; color: #a3a3a3; }
.mm-history-row {
  display: grid; grid-template-columns: 80px 1fr auto auto; gap: 0.75rem; align-items: center;
  padding: 0.7rem 1.25rem; border-bottom: 1px solid #f5f5f5; font-size: 0.82rem;
}
.mm-history-row:last-child { border-bottom: none; }
.mm-history-action {
  font-weight: 600; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.03em;
  padding: 0.15rem 0.4rem; border-radius: 4px; text-align: center; color: #fff;
}
.mm-action-create { background: #16a34a; }
.mm-action-update { background: #2563eb; }
.mm-action-delete { background: #dc2626; }
.mm-action-toggle { background: #d97706; }
.mm-action-reorder { background: #7c3aed; }
.mm-history-desc { color: #262626; }
.mm-history-meta { color: #737373; font-size: 0.74rem; white-space: nowrap; }
.mm-history-hash { font-size: 0.68rem; color: #a3a3a3; background: #f5f5f5; padding: 0.1rem 0.3rem; border-radius: 3px; }
</style>
