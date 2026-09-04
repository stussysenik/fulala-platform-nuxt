<script setup lang="ts">
// ============================================================================
// Admin theme — Theme Editor page. Faithful port of the reference
// /admin/theme. Loads the active theme + presets, keeps a working copy with
// change tracking, saves/resets/loads/saves-as presets, and offers live preview
// links. Composes <ThemeEditor> (4-tab editor) + presets sidebar + mapping card.
// ============================================================================

import { useAuth } from '~/composables/useAuth.ts'
import { useLocale } from '~/composables/useLocale.ts'
import type { ThemeConfig } from '~/utils/theme/defaults.ts'
import { defaultTheme, themePresets } from '~/utils/theme/defaults.ts'

definePageMeta({ layout: 'admin' })

const auth = useAuth()
const locale = useLocale()
const router = useRouter()

onMounted(async () => {
  await auth.fetchMe()
  if (!auth.isAuthenticated.value) router.push('/admin/login')
})

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let workingTheme = ref<ThemeConfig>({ ...defaultTheme })
const hasChanges = ref(false)
const loading = ref(true)

const presetName = ref('')
const showSavePreset = ref(false)
const saving = ref(false)

interface PresetRow {
  name: string
  theme: ThemeConfig
}
const savedPresets = ref<PresetRow[]>([])

type ToastType = 'success' | 'error' | 'info'
const toast = ref<{ message: string; type: ToastType } | null>(null)
let toastTimer: ReturnType<typeof setTimeout> | null = null

function showToast(message: string, type: ToastType = 'success') {
  if (toastTimer) clearTimeout(toastTimer)
  toast.value = { message, type }
  toastTimer = setTimeout(() => {
    toast.value = null
  }, 3000)
}

// ---------------------------------------------------------------------------
// Load active theme + presets (browser-only)
// ---------------------------------------------------------------------------
const { data: themeData } = await useFetch<{ theme: ThemeConfig | null }>(
  '/api/admin/settings/theme',
  { server: false },
)
const { data: presetsData } = await useFetch<PresetRow[]>('/api/admin/settings/presets', {
  server: false,
})

watchEffect(() => {
  if (!hasChanges.value && themeData.value?.theme) {
    workingTheme.value = JSON.parse(JSON.stringify(themeData.value.theme))
  }
  if (presetsData.value) savedPresets.value = presetsData.value
  if (themeData.value || presetsData.value) loading.value = false
})

// ---------------------------------------------------------------------------
// Theme editing
// ---------------------------------------------------------------------------
function _onThemeChange(theme: ThemeConfig) {
  workingTheme.value = theme
  hasChanges.value = true
}

async function _saveTheme() {
  saving.value = true
  try {
    await $fetch('/api/admin/settings/theme', {
      method: 'PUT',
      body: { theme: workingTheme.value },
    })
    hasChanges.value = false
    showToast(locale.t('admin.acThemeSaved'), 'success')
  } catch {
    showToast(locale.t('admin.acThemeSaveFailed'), 'error')
  } finally {
    saving.value = false
  }
}

function _discardChanges() {
  workingTheme.value = themeData.value?.theme
    ? JSON.parse(JSON.stringify(themeData.value.theme))
    : { ...defaultTheme }
  hasChanges.value = false
  showToast(locale.t('admin.acThemeChangesDiscarded'), 'info')
}

// ---------------------------------------------------------------------------
// Presets
// ---------------------------------------------------------------------------
function _loadBuiltInPreset(name: string) {
  const preset = themePresets[name]
  if (!preset) return
  workingTheme.value = JSON.parse(JSON.stringify(preset))
  hasChanges.value = true
  showToast(
    `${locale.t('admin.acThemeAppliedPre')}${name}${locale.t('admin.acThemeAppliedPost')}`,
    'info',
  )
}

async function _saveAsPreset() {
  const name = presetName.value.trim()
  if (!name) return
  saving.value = true
  try {
    await $fetch('/api/admin/settings/presets', {
      method: 'POST',
      body: { name, theme: workingTheme.value },
    })
    presetName.value = ''
    showSavePreset.value = false
    // refresh saved list
    const list = await $fetch<PresetRow[]>('/api/admin/settings/presets')
    savedPresets.value = list
    showToast(
      `${locale.t('admin.acThemePresetSavedPre')}${name}${locale.t('admin.acThemePresetSavedPost')}`,
      'success',
    )
  } catch {
    showToast(locale.t('admin.acThemePresetSaveFailed'), 'error')
  } finally {
    saving.value = false
  }
}

async function _loadPreset(name: string) {
  saving.value = true
  try {
    const res = await $fetch<{ theme: ThemeConfig }>(
      `/api/admin/settings/presets/${encodeURIComponent(name)}`,
    )
    workingTheme.value = res.theme
    hasChanges.value = false
    showToast(
      `${locale.t('admin.acThemePresetSavedPre')}${name}${locale.t('admin.acThemePresetLoadedPost')}`,
      'success',
    )
  } catch {
    showToast(locale.t('admin.acThemePresetLoadFailed'), 'error')
  } finally {
    saving.value = false
  }
}

async function _resetToDefault() {
  saving.value = true
  try {
    await $fetch('/api/admin/settings/theme', { method: 'DELETE' })
    workingTheme.value = { ...defaultTheme }
    hasChanges.value = false
    showToast(locale.t('admin.acThemeResetDone'), 'success')
  } catch {
    showToast(locale.t('admin.acThemeResetFailed'), 'error')
  } finally {
    saving.value = false
  }
}

function _openPreview(url: string) {
  const width = 400,
    height = 700,
    left = window.screen.width - width - 50,
    top = 100
  window.open(url, `preview-${url}`, `width=${width},height=${height},left=${left},top=${top}`)
}

const _builtInNames = Object.keys(themePresets)
</script>

<template>
  <div class="theme-page">
    <!-- Toast -->
    <div v-if="toast" class="toast" :class="`toast-${toast.type}`">
      <span class="toast-icon">
        <svg v-if="toast.type === 'success'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
        <svg v-else-if="toast.type === 'error'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>
        <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></svg>
      </span>
      <span class="toast-message">{{ toast.message }}</span>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="loading-state">{{ locale.t("admin.acMenuLoading") }}</div>

    <template v-else>
      <!-- Header -->
      <header class="page-header">
        <div class="header-content">
          <h1>{{ locale.t("admin.acThemeTitle") }}</h1>
          <p class="subtitle">
            {{ locale.t("admin.acThemeSubtitlePre") }} <strong>/</strong> {{ locale.t("admin.acThemeSubtitleMid") }} <strong>/tv</strong>
          </p>
        </div>
        <div class="header-actions">
          <span v-if="hasChanges" class="unsaved-indicator">
            <span class="pulse-dot" />
            {{ locale.t("admin.acThemeUnsaved") }}
          </span>
          <button class="btn btn-secondary" :disabled="saving" @click="discardChanges">{{ locale.t("admin.acThemeDiscard") }}</button>
          <button class="btn btn-primary" :class="{ 'btn-saving': saving }" :disabled="saving || !hasChanges" @click="saveTheme">
            <span v-if="saving" class="spinner" />
            <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z" /><polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" /></svg>
            {{ saving ? locale.t("admin.acThemeSaving") : locale.t("admin.acThemeSaveChanges") }}
          </button>
        </div>
      </header>

      <!-- Info banner -->
      <div class="info-banner">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></svg>
        <span>{{ locale.t("admin.acThemeBannerPre") }} <strong>{{ locale.t("admin.acThemeSaveChanges") }}</strong> {{ locale.t("admin.acThemeBannerPost") }}</span>
      </div>

      <div class="content-grid">
        <!-- Editor -->
        <div class="editor-section">
          <ThemeEditor :theme="workingTheme" @change="onThemeChange" />
        </div>

        <!-- Sidebar -->
        <aside class="sidebar-section">
          <!-- Presets -->
          <div class="presets-card">
            <h3>{{ locale.t("admin.acThemePresets") }}</h3>
            <div class="preset-group">
              <h4>{{ locale.t("admin.acThemeBuiltIn") }}</h4>
              <div class="preset-list">
                <button v-for="name in builtInNames" :key="name" class="preset-btn" @click="loadBuiltInPreset(name)">
                  {{ name.charAt(0).toUpperCase() + name.slice(1) }}
                </button>
              </div>
            </div>
            <div v-if="savedPresets.length" class="preset-group">
              <h4>{{ locale.t("admin.acThemeSavedPresets") }}</h4>
              <div class="preset-list">
                <button v-for="p in savedPresets" :key="p.name" class="preset-btn" @click="loadPreset(p.name)">{{ p.name }}</button>
              </div>
            </div>
            <div class="preset-actions">
              <div v-if="showSavePreset" class="save-preset-form">
                <input v-model="presetName" type="text" :placeholder="locale.t('admin.acThemePresetNamePlaceholder')" @keydown.enter="saveAsPreset" />
                <button class="btn btn-primary btn-sm" :disabled="!presetName.trim()" @click="saveAsPreset">{{ locale.t("admin.acThemeSave") }}</button>
                <button class="btn btn-secondary btn-sm" @click="showSavePreset = false">{{ locale.t("admin.acThemeCancel") }}</button>
              </div>
              <button v-else class="btn btn-secondary" @click="showSavePreset = true">{{ locale.t("admin.acThemeSaveAsPreset") }}</button>
              <button class="btn btn-danger" @click="resetToDefault">{{ locale.t("admin.acThemeResetDefault") }}</button>
            </div>
          </div>

          <!-- Live preview -->
          <div class="preview-card">
            <h3>{{ locale.t("admin.acThemeLivePreview") }}</h3>
            <p class="preview-hint">{{ locale.t("admin.acThemePreviewHint") }}</p>
            <div class="preview-links">
              <button class="preview-link" @click="openPreview('/')">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></svg>
                {{ locale.t("admin.acThemeOpenMenuPreview") }}
                <svg class="external-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></svg>
              </button>
              <button class="preview-link" @click="openPreview('/tv')">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="15" rx="2" /><polyline points="17 2 12 7 7 2" /></svg>
                {{ locale.t("admin.acThemeOpenTvPreview") }}
                <svg class="external-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></svg>
              </button>
            </div>
            <p class="preview-note">{{ locale.t("admin.acThemePreviewNote") }}</p>
          </div>

          <!-- Property mapping -->
          <div class="mapping-card">
            <h3>{{ locale.t("admin.acThemeWhatEditing") }}</h3>
            <div class="mapping-list">
              <div class="mapping-item">
                <span class="mapping-label">{{ locale.t("admin.acThemeColorsTab") }}</span>
                <span class="mapping-desc">{{ locale.t("admin.acThemeColorsDesc") }}</span>
              </div>
              <div class="mapping-item">
                <span class="mapping-label">{{ locale.t("admin.acThemeTypoTab") }}</span>
                <span class="mapping-desc">{{ locale.t("admin.acThemeTypoDesc") }}</span>
              </div>
              <div class="mapping-item">
                <span class="mapping-label">{{ locale.t("admin.acThemeDisplayTab") }}</span>
                <span class="mapping-desc">{{ locale.t("admin.acThemeDisplayDesc") }}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </template>
  </div>
</template>

<style scoped>
.theme-page { max-width: 1400px; padding: 1.5rem; position: relative; }
.loading-state { display: flex; align-items: center; justify-content: center; height: 50vh; color: #6B6B6B; font-size: 1rem; }

/* Toast */
.toast { position: fixed; top: 20px; right: 20px; display: flex; align-items: center; gap: 0.5rem; padding: 0.75rem 1rem; border-radius: 12px; background: #fff; box-shadow: 0 4px 20px rgba(0,0,0,0.15); z-index: 1000; animation: slideIn 0.3s ease-out; }
@keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
.toast-success { border-left: 4px solid var(--color-available, #16a34a); }
.toast-error { border-left: 4px solid var(--color-unavailable, #dc2626); }
.toast-info { border-left: 4px solid var(--color-accent, #2563eb); }
.toast-icon svg { width: 20px; height: 20px; }
.toast-success .toast-icon { color: var(--color-available, #16a34a); }
.toast-error .toast-icon { color: var(--color-unavailable, #dc2626); }
.toast-info .toast-icon { color: var(--color-accent, #2563eb); }
.toast-message { font-size: 0.875rem; color: #2c2c2c; }

/* Info banner */
.info-banner { display: flex; align-items: center; gap: 0.5rem; padding: 0.75rem 1rem; background: rgba(37,99,235,0.08); border: 1px solid rgba(37,99,235,0.2); border-radius: 8px; margin-bottom: 1rem; font-size: 0.875rem; color: #525252; }
.info-banner svg { width: 18px; height: 18px; color: var(--color-accent, #2563eb); flex-shrink: 0; }
.info-banner strong { color: var(--color-accent, #2563eb); font-family: monospace; background: rgba(37,99,235,0.1); padding: 0 4px; border-radius: 3px; }

/* Header */
.page-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1rem; gap: 1rem; flex-wrap: wrap; }
.header-content h1 { font-size: 1.5rem; font-weight: 700; color: #2c2c2c; margin: 0; }
.subtitle { font-size: 1rem; color: #525252; margin: 0.25rem 0 0; }
.subtitle strong { color: var(--color-accent, #2563eb); font-family: monospace; background: rgba(37,99,235,0.1); padding: 0 4px; border-radius: 3px; }
.header-actions { display: flex; align-items: center; gap: 0.75rem; }
.unsaved-indicator { display: flex; align-items: center; gap: 0.5rem; font-size: 0.875rem; color: var(--color-fulala-red); }
.pulse-dot { width: 8px; height: 8px; background: var(--color-fulala-red); border-radius: 50%; animation: pulse 1.5s infinite; }
@keyframes pulse { 0%,100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.5; transform: scale(1.2); } }

/* Buttons */
.btn { display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 1rem; border: none; border-radius: 8px; font-size: 0.875rem; font-weight: 500; cursor: pointer; transition: all 0.15s ease; }
.btn svg { width: 16px; height: 16px; }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-primary { background: var(--color-fulala-red); color: #fff; }
.btn-primary:hover:not(:disabled) { filter: brightness(1.1); }
.btn-saving { background: var(--color-available, #16a34a); }
.spinner { width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.btn-secondary { background: #fff; color: #2c2c2c; border: 1px solid #E8E8E4; }
.btn-secondary:hover:not(:disabled) { background: #E8E8E4; }
.btn-danger { background: transparent; color: var(--color-unavailable, #dc2626); border: 1px solid var(--color-unavailable, #dc2626); }
.btn-danger:hover:not(:disabled) { background: rgba(220,38,38,0.1); }
.btn-sm { padding: 0.25rem 0.5rem; }

/* Layout */
.content-grid { display: grid; grid-template-columns: 1fr 320px; gap: 1.25rem; }
@media (max-width: 1024px) { .content-grid { grid-template-columns: 1fr; } }
.editor-section { background: #fff; border-radius: 12px; border: 1px solid #E8E8E4; padding: 1.25rem; }
.sidebar-section { display: flex; flex-direction: column; gap: 1rem; }

/* Cards */
.presets-card, .preview-card, .mapping-card { background: #fff; border-radius: 12px; border: 1px solid #E8E8E4; padding: 1rem; }
.presets-card h3, .preview-card h3, .mapping-card h3 { font-size: 1rem; font-weight: 600; color: #2c2c2c; margin: 0 0 0.75rem; }
.preset-group { margin-bottom: 1rem; }
.preset-group h4 { font-size: 0.75rem; font-weight: 600; color: #6B6B6B; text-transform: uppercase; letter-spacing: 0.05em; margin: 0 0 0.5rem; }
.preset-list { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.preset-btn { padding: 0.25rem 0.75rem; border: 1px solid #E8E8E4; border-radius: 8px; background: #FAFAF8; color: #2c2c2c; font-size: 0.875rem; cursor: pointer; transition: all 0.15s ease; }
.preset-btn:hover { border-color: var(--color-fulala-red); color: var(--color-fulala-red); }
.preset-actions { display: flex; flex-direction: column; gap: 0.5rem; }
.save-preset-form { display: flex; gap: 0.5rem; flex-wrap: wrap; }
.save-preset-form input { flex: 1; min-width: 120px; padding: 0.5rem; border: 1px solid #E8E8E4; border-radius: 8px; font-size: 0.875rem; }
.save-preset-form input:focus { outline: none; border-color: var(--color-fulala-red); }

.preview-hint { font-size: 0.875rem; color: #6B6B6B; margin: 0 0 0.75rem; }
.preview-note { font-size: 0.75rem; color: #6B6B6B; margin: 0.75rem 0 0; padding-top: 0.5rem; border-top: 1px dashed #E8E8E4; }
.preview-links { display: flex; flex-direction: column; gap: 0.5rem; }
.preview-link { display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 0.75rem; border: 1px solid #E8E8E4; border-radius: 8px; background: #FAFAF8; color: #2c2c2c; font-size: 0.875rem; cursor: pointer; transition: all 0.15s ease; }
.preview-link:hover { border-color: var(--color-fulala-red); color: var(--color-fulala-red); }
.preview-link svg { width: 18px; height: 18px; }
.preview-link .external-icon { width: 14px; height: 14px; margin-left: auto; opacity: 0.5; }

.mapping-list { display: flex; flex-direction: column; gap: 0.5rem; }
.mapping-item { padding: 0.5rem; background: #FAFAF8; border-radius: 6px; border-left: 3px solid var(--color-fulala-red); }
.mapping-label { display: block; font-size: 0.875rem; font-weight: 600; color: #2c2c2c; margin-bottom: 2px; }
.mapping-desc { display: block; font-size: 0.75rem; color: #6B6B6B; }
</style>
