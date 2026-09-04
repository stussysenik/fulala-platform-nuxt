<script setup lang="ts">
// ============================================================================
// Admin layout — Display Layouts configuration page. Faithful port of the
// reference /admin/layout. Display/Order page-type tabs, a grid of layout
// cards (each with activate + inline config editor), a live-preview panel
// (LayoutRenderer), and a static preview-cards section. Wires to
// /api/admin/layouts/**.
// ============================================================================

import { useAuth } from '~/composables/useAuth.ts'
import { useLocale } from '~/composables/useLocale.ts'
import type { LayoutConfig, LayoutRow, LayoutType, PageType } from '~/utils/types.ts'

definePageMeta({ layout: 'admin' })

const auth = useAuth()
const locale = useLocale()
const router = useRouter()

onMounted(async () => {
  await auth.fetchMe()
  if (!auth.isAuthenticated.value) router.push('/admin/login')
})

// ---------------------------------------------------------------------------
// Types + labels (PageType/LayoutType/LayoutRow imported from utils/types.ts)
// ---------------------------------------------------------------------------

const selectedPageType = ref<PageType>('display')
const previewLayoutType = ref<LayoutType>('standard-list')
const _showPreview = ref(false)

const _layoutLabels: Record<LayoutType, { name: string; desc: string; icon: string }> = {
  'standard-list': {
    name: () => locale.t('admin.acLayStandardName'),
    desc: () => locale.t('admin.acLayStandardDesc'),
    icon: '📋',
  },
  'dim-sum-grid': {
    name: () => locale.t('admin.acLayDimSumName'),
    desc: () => locale.t('admin.acLayDimSumDesc'),
    icon: '☑️',
  },
  'card-grid': {
    name: () => locale.t('admin.acLayCardName'),
    desc: () => locale.t('admin.acLayCardDesc'),
    icon: '🖼️',
  },
  'traditional-chinese': {
    name: () => locale.t('admin.acLayTraditionalName'),
    desc: () => locale.t('admin.acLayTraditionalDesc'),
    icon: '🏮',
  },
}

const _categoryStyles = [
  {
    value: 'header',
    label: () => locale.t('admin.acLayCatHeader'),
    desc: () => locale.t('admin.acLayCatHeaderDesc'),
  },
  {
    value: 'tabs',
    label: () => locale.t('admin.acLayCatTabs'),
    desc: () => locale.t('admin.acLayCatTabsDesc'),
  },
  {
    value: 'colored',
    label: () => locale.t('admin.acLayCatColored'),
    desc: () => locale.t('admin.acLayCatColoredDesc'),
  },
]
const _colorSchemes = [
  {
    value: 'classic-red',
    label: () => locale.t('admin.acLayColorRed'),
    desc: () => locale.t('admin.acLayColorRedDesc'),
  },
  {
    value: 'jade-green',
    label: () => locale.t('admin.acLayColorJade'),
    desc: () => locale.t('admin.acLayColorJadeDesc'),
  },
  {
    value: 'gold',
    label: () => locale.t('admin.acLayColorGold'),
    desc: () => locale.t('admin.acLayColorGoldDesc'),
  },
]

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------
const { data: layoutsResp, refresh } = await useFetch<LayoutsResponse>('/api/admin/layouts', {
  server: false,
})

const allLayouts = computed(() => layoutsResp.value?.layouts ?? [])
const _layouts = computed(() => allLayouts.value.filter(l => l.pageType === selectedPageType.value))
const _needsMigration = computed(() => allLayouts.value.some(l => !l.pageType))

// ---------------------------------------------------------------------------
// Toast + loading
// ---------------------------------------------------------------------------
type ToastType = 'success' | 'error'
const toast = ref<{ message: string; type: ToastType } | null>(null)
let toastTimer: ReturnType<typeof setTimeout> | null = null
function showToast(message: string, type: ToastType = 'success') {
  if (toastTimer) clearTimeout(toastTimer)
  toast.value = { message, type }
  toastTimer = setTimeout(() => {
    toast.value = null
  }, 3000)
}

const isInitializing = ref(false)
const isMigrating = ref(false)
const activatingId = ref<string | null>(null)
const isSaving = ref(false)
const autoInitializing = ref(false)
const autoInitDone = ref(false)

// ---------------------------------------------------------------------------
// Editing
// ---------------------------------------------------------------------------
const editingLayout = ref<string | null>(null)
const editConfig = ref<LayoutConfig>({})

function _startEditing(layout: LayoutRow) {
  editingLayout.value = layout.id
  editConfig.value = { ...layout.config }
}
function cancelEditing() {
  editingLayout.value = null
  editConfig.value = {}
}
async function _saveEditing() {
  if (!editingLayout.value) return
  isSaving.value = true
  try {
    await $fetch(`/api/admin/layouts/${editingLayout.value}`, {
      method: 'PUT',
      body: { config: editConfig.value },
    })
    showToast(locale.t('admin.acLayConfigSaved'))
    cancelEditing()
    await refresh()
  } catch {
    showToast(locale.t('admin.acLayConfigSaveFailed'), 'error')
  } finally {
    isSaving.value = false
  }
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------
async function _handleInitDefaults() {
  isInitializing.value = true
  try {
    await $fetch('/api/admin/layouts/init', {
      method: 'POST',
      body: { pageType: selectedPageType.value },
    })
    showToast(locale.t('admin.acLayInitialized'))
    await refresh()
  } catch {
    showToast(locale.t('admin.acLayInitFailedToast'), 'error')
  } finally {
    isInitializing.value = false
  }
}

async function _handleMigrate() {
  isMigrating.value = true
  try {
    const res = await $fetch<{ updated: number }>('/api/admin/layouts/migrate', { method: 'POST' })
    showToast(`${locale.t('admin.acLayMigrate')} (${res.updated})`)
    await refresh()
  } catch {
    showToast(locale.t('admin.acLayMigrateFailed'), 'error')
  } finally {
    isMigrating.value = false
  }
}

async function _handleActivate(layoutId: string) {
  activatingId.value = layoutId
  try {
    await $fetch(`/api/admin/layouts/${layoutId}/activate`, { method: 'POST' })
    showToast(locale.t('admin.acLayActivated'))
    await refresh()
  } catch {
    showToast(locale.t('admin.acLayActivateFailed'), 'error')
  } finally {
    activatingId.value = null
  }
}

function _setPreviewType(type: string) {
  previewLayoutType.value = type as LayoutType
}

// Auto-initialize when nothing exists for this page type
watchEffect(async () => {
  if (process.server) return
  const resp = layoutsResp.value
  if (!resp || autoInitializing.value || autoInitDone.value) return
  const forType = resp.layouts.filter(l => l.pageType === selectedPageType.value)
  if (resp.layouts.length === 0) {
    autoInitializing.value = true
    try {
      await $fetch('/api/admin/layouts/init', { method: 'POST', body: { pageType: 'display' } })
      await $fetch('/api/admin/layouts/init', { method: 'POST', body: { pageType: 'order' } })
      showToast(locale.t('admin.acLayInitializedShort'))
      autoInitDone.value = true
      await refresh()
    } catch {
      showToast(locale.t('admin.acLayInitFailedToast'), 'error')
      autoInitializing.value = false
    }
  } else if (forType.length === 0) {
    // layouts exist for other type but not this one — seed this type
    autoInitializing.value = true
    try {
      await $fetch('/api/admin/layouts/init', {
        method: 'POST',
        body: { pageType: selectedPageType.value },
      })
      autoInitDone.value = true
      await refresh()
    } catch {
      autoInitializing.value = false
    } finally {
      autoInitializing.value = false
    }
  }
})
</script>

<template>
  <div class="layout-admin">
    <!-- Header -->
    <header class="page-header">
      <div class="header-content">
        <h1>{{ locale.t("admin.acLayTitle") }}</h1>
        <p class="subtitle">{{ locale.t("admin.acLaySubtitle") }}</p>
      </div>
      <div class="header-actions">
        <a class="preview-btn" href="/order" target="_blank" rel="noopener">{{ locale.t("admin.acLayPreviewOrder") }}</a>
        <a class="preview-btn" href="/" target="_blank" rel="noopener">{{ locale.t("admin.acLayPreviewDisplay") }}</a>
      </div>
    </header>

    <!-- Toast -->
    <div v-if="toast" class="toast" :class="{ error: toast.type === 'error' }">{{ toast.message }}</div>

    <!-- Page type tabs -->
    <div class="page-type-tabs">
      <button class="tab-btn" :class="{ active: selectedPageType === 'display' }" @click="selectedPageType = 'display'">
        <span class="tab-icon">📺</span>
        <span class="tab-label">{{ locale.t("admin.acLayTabDisplay") }}</span>
        <span class="tab-desc">{{ locale.t("admin.acLayTabDisplayDesc") }}</span>
      </button>
      <button class="tab-btn" :class="{ active: selectedPageType === 'order' }" @click="selectedPageType = 'order'">
        <span class="tab-icon">🛒</span>
        <span class="tab-label">{{ locale.t("admin.acLayTabOrder") }}</span>
        <span class="tab-desc">{{ locale.t("admin.acLayTabOrderDesc") }}</span>
      </button>
    </div>

    <!-- Migration notice -->
    <div v-if="needsMigration" class="migration-notice">
      <p>{{ locale.t("admin.acLayMigrationNotice") }}</p>
      <button class="btn primary" :disabled="isMigrating" @click="handleMigrate">
        <span v-if="isMigrating" class="spinner" />{{ isMigrating ? locale.t("admin.acLayMigrating") : locale.t("admin.acLayMigrate") }}
      </button>
    </div>

    <!-- Empty / initializing states -->
    <div v-if="autoInitializing" class="empty-state"><span class="spinner" /><p>{{ locale.t("admin.acLaySettingUp") }}</p></div>
    <div v-else-if="allLayouts.length === 0 && !autoInitDone" class="empty-state">
      <p>{{ locale.t("admin.acLayInitFailed") }}</p>
      <button class="btn primary" :disabled="isInitializing" @click="handleInitDefaults">
        <span v-if="isInitializing" class="spinner" />{{ isInitializing ? locale.t("admin.acLayRetrying") : locale.t("admin.acLayRetry") }}
      </button>
    </div>
    <div v-else-if="layouts.length === 0" class="empty-state">
      <p>{{ locale.t("admin.acLayNonePrefix") }}{{ selectedPageType === 'display' ? locale.t("admin.acLayNoneDisplay") : locale.t("admin.acLayNoneOrder") }}.</p>
      <p class="hint">{{ locale.t("admin.acLayNoneHint") }}</p>
    </div>

    <template v-else>
      <!-- Preview toggle bar -->
      <div class="preview-toggle-bar">
        <button class="btn preview-toggle" :class="{ active: showPreview }" @click="showPreview = !showPreview">
          {{ showPreview ? locale.t("admin.acLayHidePreview") : locale.t("admin.acLayShowPreview") }}
        </button>
        <div v-if="showPreview" class="preview-layout-selector">
          <span>{{ locale.t("admin.acLayPreviewLabel") }}</span>
          <button
            v-for="[type, info] in Object.entries(layoutLabels)"
            :key="type"
            class="preview-type-btn"
            :class="{ selected: previewLayoutType === type }"
            @click="setPreviewType(type)"
          >
            {{ info.icon }} {{ info.name() }}
          </button>
        </div>
      </div>

      <!-- Live preview panel -->
      <div v-if="showPreview" class="live-preview-panel">
        <div class="preview-header">
          <h3>{{ locale.t("admin.acLayLivePreviewPrefix") }}{{ layoutLabels[previewLayoutType]?.name() }} ({{ selectedPageType === 'display' ? locale.t("admin.acLayDisplayPage") : locale.t("admin.acLayOrderPage") }})</h3>
          <p class="preview-note">{{ locale.t("admin.acLayPreviewNote") }}</p>
        </div>
        <div class="preview-content">
          <LayoutRenderer :page-type="selectedPageType" :layout-override="previewLayoutType" />
        </div>
      </div>

      <!-- Layout cards grid -->
      <div class="layouts-grid">
        <article v-for="layout in layouts" :key="layout.id" class="layout-card" :class="{ active: layout.isActive }">
          <div class="layout-header">
            <div class="layout-info">
              <span class="layout-icon">{{ layoutLabels[layout.layoutType]?.icon ?? '📄' }}</span>
              <div>
                <h2>{{ layoutLabels[layout.layoutType]?.name() ?? layout.layoutType }}</h2>
                <p class="layout-desc">{{ layoutLabels[layout.layoutType]?.desc() ?? '' }}</p>
              </div>
            </div>
            <span v-if="layout.isActive" class="active-badge">{{ locale.t("admin.acLayActive") }}</span>
            <button v-else class="btn sm activate-btn" :disabled="activatingId === layout.id" @click="handleActivate(layout.id)">
              <span v-if="activatingId === layout.id" class="spinner-sm" />{{ activatingId === layout.id ? '' : locale.t("admin.acLayActivate") }}
            </button>
          </div>

          <div class="config-section">
            <h3>{{ locale.t("admin.acLayConfiguration") }}</h3>
            <div v-if="editingLayout === layout.id" class="config-form">
              <label class="form-field">
                <span>{{ locale.t("admin.acLayColumnsPerRow") }}</span>
                <input v-model.number="editConfig.columnsPerRow" type="number" min="1" max="6" />
              </label>
              <label class="form-field checkbox">
                <input v-model="editConfig.showCheckboxes" type="checkbox" />
                <span>{{ locale.t("admin.acLayShowCheckboxes") }}</span>
              </label>
              <label class="form-field checkbox">
                <input v-model="editConfig.showItemNumbers" type="checkbox" />
                <span>{{ locale.t("admin.acLayShowItemNumbers") }}</span>
              </label>
              <label class="form-field checkbox">
                <input v-model="editConfig.showImages" type="checkbox" />
                <span>{{ locale.t("admin.acLayShowImages") }}</span>
              </label>
              <label class="form-field">
                <span>{{ locale.t("admin.acLayCategoryStyle") }}</span>
                <select v-model="editConfig.categoryStyle">
                  <option v-for="s in categoryStyles" :key="s.value" :value="s.value">{{ s.label() }}</option>
                </select>
              </label>
              <template v-if="layout.layoutType === 'traditional-chinese'">
                <label class="form-field checkbox">
                  <input v-model="editConfig.showQuantityInput" type="checkbox" />
                  <span>{{ locale.t("admin.acLayShowQuantityInput") }}</span>
                </label>
                <label class="form-field">
                  <span>{{ locale.t("admin.acLayColorScheme") }}</span>
                  <select v-model="editConfig.colorScheme">
                    <option v-for="s in colorSchemes" :key="s.value" :value="s.value">{{ s.label() }}</option>
                  </select>
                </label>
              </template>
              <div class="form-actions">
                <button class="btn sm" :disabled="isSaving" @click="cancelEditing">{{ locale.t("admin.acLayCancel") }}</button>
                <button class="btn sm primary" :disabled="isSaving" @click="saveEditing">
                  <span v-if="isSaving" class="spinner-sm" />{{ isSaving ? locale.t("admin.acLaySaving") : locale.t("admin.acLaySaveChanges") }}
                </button>
              </div>
            </div>
            <div v-else class="config-display">
              <div class="config-item"><span class="config-label">{{ locale.t("admin.acLayColumns") }}</span><span class="config-value">{{ layout.config.columnsPerRow ?? 1 }}</span></div>
              <div class="config-item"><span class="config-label">{{ locale.t("admin.acLayCheckboxes") }}</span><span class="config-value">{{ layout.config.showCheckboxes ? locale.t("admin.acYes") : locale.t("admin.acNo") }}</span></div>
              <div class="config-item"><span class="config-label">{{ locale.t("admin.acLayItemNumbers") }}</span><span class="config-value">{{ layout.config.showItemNumbers ? locale.t("admin.acYes") : locale.t("admin.acNo") }}</span></div>
              <div class="config-item"><span class="config-label">{{ locale.t("admin.acLayImages") }}</span><span class="config-value">{{ layout.config.showImages ? locale.t("admin.acYes") : locale.t("admin.acNo") }}</span></div>
              <div class="config-item"><span class="config-label">{{ locale.t("admin.acLayCategoryStyleLabel") }}</span><span class="config-value">{{ layout.config.categoryStyle ?? 'header' }}</span></div>
              <template v-if="layout.layoutType === 'traditional-chinese'">
                <div class="config-item"><span class="config-label">{{ locale.t("admin.acLayQuantityInput") }}</span><span class="config-value">{{ layout.config.showQuantityInput ? locale.t("admin.acYes") : locale.t("admin.acNo") }}</span></div>
                <div class="config-item"><span class="config-label">{{ locale.t("admin.acLayColorSchemeLabel") }}</span><span class="config-value">{{ layout.config.colorScheme ?? 'classic-red' }}</span></div>
              </template>
              <button class="btn sm edit-btn" @click="startEditing(layout)">{{ locale.t("admin.acLayEditConfig") }}</button>
            </div>
          </div>
        </article>
      </div>
    </template>

    <!-- Static preview cards -->
    <section class="preview-section">
      <h2>{{ locale.t("admin.acLayPreviews") }}</h2>
      <div class="preview-cards">
        <div class="preview-card">
          <div class="preview-icon standard"><div class="line" /><div class="line" /><div class="line" /></div>
          <h4>{{ locale.t("admin.acLayStandardName") }}</h4>
          <p>{{ locale.t("admin.acLayPrevStandardDesc") }}</p>
        </div>
        <div class="preview-card">
          <div class="preview-icon dim-sum"><div class="checkbox" /><div class="checkbox" /><div class="checkbox" /><div class="checkbox" /></div>
          <h4>{{ locale.t("admin.acLayDimSumName") }}</h4>
          <p>{{ locale.t("admin.acLayPrevDimSumDesc") }}</p>
        </div>
        <div class="preview-card">
          <div class="preview-icon card-grid"><div class="card" /><div class="card" /><div class="card" /></div>
          <h4>{{ locale.t("admin.acLayCardName") }}</h4>
          <p>{{ locale.t("admin.acLayPrevCardDesc") }}</p>
        </div>
        <div class="preview-card">
          <div class="preview-icon traditional"><div class="ornament-sm">龍</div><div class="lines"><div class="row" /><div class="row" /></div></div>
          <h4>{{ locale.t("admin.acLayTraditionalName") }}</h4>
          <p>{{ locale.t("admin.acLayPrevTraditionalDesc") }}</p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.layout-admin { max-width: 1200px; padding: 1.5rem; }

/* Spinners */
.spinner { display: inline-block; width: 16px; height: 16px; border: 2px solid rgba(255,255,255,0.3); border-radius: 50%; border-top-color: #fff; animation: spin 0.8s linear infinite; }
.spinner-sm { display: inline-block; width: 12px; height: 12px; border: 2px solid rgba(0,0,0,0.2); border-radius: 50%; border-top-color: currentColor; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

/* Header */
.page-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1rem; gap: 1rem; flex-wrap: wrap; }
.header-content h1 { font-size: 1.5rem; font-weight: 700; color: #2c2c2c; margin: 0; }
.subtitle { font-size: 1rem; color: #525252; margin: 0.25rem 0 0; }
.header-actions { display: flex; gap: 0.5rem; }
.preview-btn { padding: 0.5rem 1rem; border: 1px solid #E8E8E4; border-radius: 8px; background: #fff; color: #525252; font-size: 0.875rem; text-decoration: none; transition: all 0.15s; }
.preview-btn:hover { border-color: var(--color-fulala-red); color: var(--color-fulala-red); }

/* Toast */
.toast { position: fixed; top: 20px; right: 20px; padding: 0.75rem 1rem; border-radius: 10px; background: #fff; box-shadow: 0 4px 20px rgba(0,0,0,0.15); border-left: 4px solid var(--color-available, #16a34a); z-index: 1000; font-size: 0.875rem; color: #2c2c2c; }
.toast.error { border-left-color: var(--color-unavailable, #dc2626); }

/* Page type tabs */
.page-type-tabs { display: flex; gap: 0.5rem; margin-bottom: 1.25rem; padding: 0.5rem; background: #fff; border: 1px solid #E8E8E4; border-radius: 12px; }
.tab-btn { flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 0.75rem 1rem; border: 2px solid transparent; border-radius: 10px; background: #FAFAF8; cursor: pointer; transition: all 0.15s; text-align: left; }
.tab-btn.active { border-color: var(--color-fulala-red); background: #fff; }
.tab-icon { font-size: 1.25rem; }
.tab-label { font-size: 1rem; font-weight: 600; color: #2c2c2c; }
.tab-desc { font-size: 0.75rem; color: #6B6B6B; }

/* Migration notice */
.migration-notice { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.75rem 1rem; margin-bottom: 1rem; background: rgba(234,179,8,0.1); border: 1px solid rgba(234,179,8,0.3); border-radius: 10px; font-size: 0.875rem; color: #525252; }
.migration-notice p { margin: 0; }

/* Empty state */
.empty-state { display: flex; flex-direction: column; align-items: center; gap: 0.75rem; padding: 3rem 1rem; text-align: center; color: #6B6B6B; }
.empty-state .hint { font-size: 0.8rem; }
.empty-state p { margin: 0; }

/* Buttons */
.btn { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.5rem 1rem; border: none; border-radius: 8px; font-size: 0.875rem; font-weight: 500; cursor: pointer; transition: all 0.15s; }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.btn.primary { background: var(--color-fulala-red); color: #fff; }
.btn.primary:hover:not(:disabled) { filter: brightness(1.1); }
.btn.sm { padding: 0.35rem 0.65rem; font-size: 0.8rem; }

/* Preview toggle */
.preview-toggle-bar { display: flex; align-items: center; gap: 1rem; margin-bottom: 1rem; flex-wrap: wrap; }
.preview-toggle { background: #fff; border: 1px solid #E8E8E4; color: #525252; }
.preview-toggle.active { border-color: var(--color-fulala-red); color: var(--color-fulala-red); }
.preview-layout-selector { display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; }
.preview-layout-selector span { font-size: 0.8rem; color: #6B6B6B; }
.preview-type-btn { padding: 0.3rem 0.6rem; border: 1px solid #E8E8E4; border-radius: 6px; background: #FAFAF8; font-size: 0.8rem; color: #525252; cursor: pointer; transition: all 0.15s; }
.preview-type-btn.selected { border-color: var(--color-fulala-red); color: var(--color-fulala-red); background: #fff; }

/* Live preview panel */
.live-preview-panel { margin-bottom: 1.25rem; border: 1px solid #E8E8E4; border-radius: 12px; background: #fff; overflow: hidden; }
.preview-header { padding: 0.75rem 1rem; border-bottom: 1px solid #E8E8E4; background: #FAFAF8; }
.preview-header h3 { margin: 0; font-size: 1rem; font-weight: 600; color: #2c2c2c; }
.preview-note { margin: 0.25rem 0 0; font-size: 0.75rem; color: #6B6B6B; }
.preview-content { padding: 1rem; }

/* Layout cards grid */
.layouts-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 1rem; margin-bottom: 1.5rem; }
.layout-card { background: #fff; border: 1px solid #E8E8E4; border-radius: 12px; padding: 1rem; transition: all 0.15s; }
.layout-card.active { border-color: var(--color-available, #16a34a); box-shadow: 0 0 0 1px var(--color-available, #16a34a); }
.layout-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem; margin-bottom: 1rem; }
.layout-info { display: flex; gap: 0.6rem; align-items: flex-start; }
.layout-icon { font-size: 1.5rem; }
.layout-info h2 { margin: 0; font-size: 1rem; font-weight: 600; color: #2c2c2c; }
.layout-desc { margin: 0.15rem 0 0; font-size: 0.75rem; color: #6B6B6B; }
.active-badge { padding: 0.2rem 0.5rem; background: rgba(22,163,74,0.1); color: #16a34a; font-size: 0.75rem; font-weight: 600; border-radius: 6px; white-space: nowrap; }
.activate-btn { border: 1px solid #E8E8E4; color: #525252; background: #fff; }
.activate-btn:hover:not(:disabled) { border-color: var(--color-available, #16a34a); color: #16a34a; }

/* Config section */
.config-section h3 { font-size: 0.875rem; font-weight: 600; color: #6B6B6B; text-transform: uppercase; letter-spacing: 0.05em; margin: 0 0 0.6rem; }
.config-display { display: flex; flex-direction: column; gap: 0.35rem; }
.config-item { display: flex; justify-content: space-between; font-size: 0.8rem; }
.config-label { color: #6B6B6B; }
.config-value { color: #2c2c2c; font-weight: 500; }
.edit-btn { align-self: flex-start; margin-top: 0.5rem; border: 1px solid #E8E8E4; color: #525252; background: #fff; }
.edit-btn:hover { border-color: var(--color-fulala-red); color: var(--color-fulala-red); }

/* Config form */
.config-form { display: flex; flex-direction: column; gap: 0.5rem; }
.form-field { display: flex; flex-direction: column; gap: 0.2rem; font-size: 0.8rem; }
.form-field > span { font-weight: 500; color: #2c2c2c; }
.form-field.checkbox { flex-direction: row; align-items: center; gap: 0.4rem; }
.form-field.checkbox input { width: 16px; height: 16px; }
.form-field input[type="number"], .form-field select { padding: 0.35rem 0.5rem; border: 1px solid #E8E8E4; border-radius: 6px; font-size: 0.8rem; max-width: 160px; }
.form-field input[type="number"]:focus, .form-field select:focus { outline: none; border-color: var(--color-fulala-red); }
.form-actions { display: flex; gap: 0.5rem; margin-top: 0.5rem; }
.form-actions .btn:not(.primary) { border: 1px solid #E8E8E4; color: #525252; background: #fff; }

/* Preview cards section */
.preview-section { margin-top: 1.5rem; }
.preview-section h2 { font-size: 1.125rem; font-weight: 600; color: #2c2c2c; margin: 0 0 0.75rem; }
.preview-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 1rem; }
.preview-card { background: #fff; border: 1px solid #E8E8E4; border-radius: 12px; padding: 1rem; text-align: center; }
.preview-card h4 { margin: 0.6rem 0 0.25rem; font-size: 0.9rem; font-weight: 600; color: #2c2c2c; }
.preview-card p { margin: 0; font-size: 0.75rem; color: #6B6B6B; }
.preview-icon { height: 70px; display: flex; align-items: center; justify-content: center; gap: 4px; background: #FAFAF8; border-radius: 8px; padding: 0.5rem; flex-wrap: wrap; }
.preview-icon .line { width: 80%; height: 4px; background: #c4c4c4; border-radius: 2px; }
.preview-icon .line:nth-child(2) { width: 60%; }
.preview-icon .checkbox { width: 14px; height: 14px; border: 2px solid #888; border-radius: 3px; }
.preview-icon .card { width: 30%; height: 40px; background: #e0e0e0; border-radius: 4px; }
.preview-icon.traditional { flex-direction: column; gap: 4px; }
.ornament-sm { font-size: 1.2rem; color: #b91c1c; font-weight: 700; }
.preview-icon .lines { width: 100%; display: flex; flex-direction: column; gap: 3px; }
.preview-icon .row { width: 100%; height: 3px; background: #c4c4c4; border-radius: 2px; }
</style>
