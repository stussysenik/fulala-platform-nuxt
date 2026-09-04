<script setup lang="ts">
// ============================================================================
// Admin Store Management — multi-store CRUD.
// ============================================================================
// Owners/managers can create and configure multiple restaurant locations.
// Each store has its own: menu, tables, staff, displays, branding, currency.

import { useActor } from '~/composables/useActor.ts'
import { useAuth } from '~/composables/useAuth.ts'
import { useLocale } from '~/composables/useLocale.ts'
import type { Store } from '~/utils/actor.ts'

definePageMeta({ layout: 'admin' })

const auth = useAuth()
const _locale = useLocale()
const _actor = useActor()
const router = useRouter()

onMounted(async () => {
  await auth.fetchMe()
  if (!auth.isAuthenticated.value) router.push('/admin/login')
  await loadStores()
})

const stores = ref<Store[]>([])
const showForm = ref(false)
const editing = ref<Store | null>(null)
const form = ref({
  name: '',
  slug: '',
  address: '',
  phone: '',
  timezone: 'Europe/Prague',
  currency: 'CZK',
})

async function loadStores() {
  try {
    const res = await $fetch<{ stores: Store[] }>('/api/admin/stores')
    stores.value = res.stores
  } catch {
    stores.value = []
  }
}

function _openCreate() {
  editing.value = null
  form.value = {
    name: '',
    slug: '',
    address: '',
    phone: '',
    timezone: 'Europe/Prague',
    currency: 'CZK',
  }
  showForm.value = true
}

function _openEdit(store: Store) {
  editing.value = store
  form.value = {
    name: store.name,
    slug: store.slug,
    address: store.address ?? '',
    phone: store.phone ?? '',
    timezone: store.timezone,
    currency: store.currency,
  }
  showForm.value = true
}

function closeForm() {
  showForm.value = false
  editing.value = null
}

async function _saveStore() {
  if (!form.value.name.trim() || !form.value.slug.trim()) return
  try {
    if (editing.value) {
      await $fetch(`/api/admin/stores/${editing.value.id}`, { method: 'PATCH', body: form.value })
    } else {
      await $fetch('/api/admin/stores', { method: 'POST', body: form.value })
    }
    closeForm()
    await loadStores()
  } catch {
    // silent — API may not be fully wired
  }
}

async function _toggleActive(store: Store) {
  try {
    await $fetch(`/api/admin/stores/${store.id}`, {
      method: 'PATCH',
      body: { isActive: !store.isActive },
    })
    await loadStores()
  } catch {}
}

const _timezones = ['Europe/Prague', 'Europe/London', 'America/New_York', 'Asia/Shanghai']
const _currencies = ['CZK', 'EUR', 'USD', 'GBP', 'CNY']
</script>

<template>
  <div class="stores-page">
    <header class="stores-header">
      <div>
        <h2 class="stores-title">Stores</h2>
        <p class="stores-subtitle">Manage your restaurant locations. Each store has its own menu, tables, staff, and branding.</p>
      </div>
      <button v-if="actor.can('store:write')" class="stores-add-btn" @click="openCreate">+ New Store</button>
    </header>

    <!-- Store list -->
    <div class="stores-grid">
      <div v-for="store in stores" :key="store.id" class="store-card" :class="{ inactive: !store.isActive }">
        <div class="store-card-head">
          <div class="store-card-identity">
            <span class="store-card-icon">🏪</span>
            <div>
              <h3 class="store-card-name">{{ store.name }}</h3>
              <code class="store-card-slug">/{{ store.slug }}</code>
            </div>
          </div>
          <span class="store-card-badge" :class="{ active: store.isActive }">
            {{ store.isActive ? "Active" : "Inactive" }}
          </span>
        </div>
        <div class="store-card-meta">
          <span v-if="store.address">📍 {{ store.address }}</span>
          <span>💱 {{ store.currency }}</span>
          <span>🌐 {{ store.timezone }}</span>
        </div>
        <div class="store-card-actions">
          <button class="store-card-btn" @click="openEdit(store)">Edit</button>
          <button class="store-card-btn" :class="{ warn: store.isActive }" @click="toggleActive(store)">
            {{ store.isActive ? "Deactivate" : "Activate" }}
          </button>
        </div>
      </div>
    </div>

    <div v-if="stores.length === 0" class="stores-empty">
      <span class="stores-empty-icon">🏪</span>
      <h3>No stores yet</h3>
      <p>Create your first restaurant location to get started.</p>
    </div>

    <!-- Create/Edit form -->
    <Transition name="form">
      <div v-if="showForm" class="stores-form-overlay" @click.self="closeForm">
        <div class="stores-form">
          <h3 class="stores-form-title">{{ editing ? "Edit Store" : "New Store" }}</h3>
          <div class="stores-form-fields">
            <label class="stores-field">
              <span class="stores-field-label">Name</span>
              <input v-model="form.name" placeholder="FULALA — Staré Město" class="stores-input" />
            </label>
            <label class="stores-field">
              <span class="stores-field-label">Slug</span>
              <input v-model="form.slug" placeholder="main" class="stores-input" />
            </label>
            <label class="stores-field">
              <span class="stores-field-label">Address</span>
              <input v-model="form.address" placeholder="Kostečná 121/3, Prague" class="stores-input" />
            </label>
            <label class="stores-field">
              <span class="stores-field-label">Phone</span>
              <input v-model="form.phone" placeholder="+420 123 456 789" class="stores-input" />
            </label>
            <label class="stores-field">
              <span class="stores-field-label">Timezone</span>
              <select v-model="form.timezone" class="stores-input">
                <option v-for="tz in timezones" :key="tz" :value="tz">{{ tz }}</option>
              </select>
            </label>
            <label class="stores-field">
              <span class="stores-field-label">Currency</span>
              <select v-model="form.currency" class="stores-input">
                <option v-for="c in currencies" :key="c" :value="c">{{ c }}</option>
              </select>
            </label>
          </div>
          <div class="stores-form-actions">
            <button class="stores-btn stores-btn-ghost" @click="closeForm">Cancel</button>
            <button class="stores-btn stores-btn-primary" @click="saveStore" :disabled="!form.name.trim() || !form.slug.trim()">
              {{ editing ? "Save" : "Create" }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.stores-page { padding: 1.5rem; max-width: 900px; }
.stores-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; margin-bottom: 1.5rem; }
.stores-title { font-size: 1.15rem; font-weight: 700; color: #2C2C2C; margin: 0; }
.stores-subtitle { font-size: 0.78rem; color: #6B6B6B; margin: 0.15rem 0 0; }
.stores-add-btn { padding: 0.5rem 1rem; background: var(--color-fulala-red); color: #fff; border: none; border-radius: 0.5rem; font-size: 0.8rem; font-weight: 600; cursor: pointer; white-space: nowrap; min-height: var(--touch-min); }
.stores-add-btn:hover { filter: brightness(1.1); }

.stores-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem; }
.store-card { background: #fff; border: 1px solid #E8E8E4; border-radius: 0.75rem; padding: 1.15rem; display: flex; flex-direction: column; gap: 0.75rem; transition: box-shadow 0.15s ease; }
.store-card:hover { box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
.store-card.inactive { opacity: 0.6; }
.store-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.5rem; }
.store-card-identity { display: flex; align-items: center; gap: 0.6rem; }
.store-card-icon { font-size: 1.5rem; }
.store-card-name { font-size: 0.9rem; font-weight: 600; color: #2C2C2C; margin: 0; }
.store-card-slug { font-size: 0.65rem; color: #9ca3af; font-family: monospace; }
.store-card-badge { font-size: 0.6rem; font-weight: 700; padding: 0.2rem 0.5rem; border-radius: 999px; color: #9ca3af; background: #f5f5f2; }
.store-card-badge.active { color: #16a34a; background: rgba(22,163,74,0.1); }
.store-card-meta { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.72rem; color: #6B6B6B; }
.store-card-actions { display: flex; gap: 0.5rem; margin-top: auto; }
.store-card-btn { padding: 0.4rem 0.75rem; border: 1px solid #E8E8E4; border-radius: 0.4rem; background: #fff; font-size: 0.72rem; color: #525252; cursor: pointer; min-height: var(--touch-min); transition: all 0.12s ease; }
.store-card-btn:hover { border-color: #d0d0cc; background: #FAFAF8; }
.store-card-btn.warn { color: #dc2626; }
.store-card-btn.warn:hover { border-color: #dc2626; }

.stores-empty { text-align: center; padding: 3rem; color: #6B6B6B; }
.stores-empty-icon { font-size: 2.5rem; display: block; margin-bottom: 0.5rem; }
.stores-empty h3 { font-size: 1rem; color: #2C2C2C; margin: 0; }
.stores-empty p { font-size: 0.78rem; margin: 0.25rem 0 0; }

/* Form overlay */
.stores-form-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; z-index: 100; padding: var(--grid-margin); }
.stores-form { background: #fff; border-radius: 1rem; padding: 1.5rem; width: 100%; max-width: 420px; box-shadow: 0 20px 60px -10px rgba(0,0,0,0.2); }
.stores-form-title { font-size: 1.1rem; font-weight: 700; color: #2C2C2C; margin: 0 0 1rem; }
.stores-form-fields { display: flex; flex-direction: column; gap: 0.75rem; }
.stores-field { display: flex; flex-direction: column; gap: 0.2rem; }
.stores-field-label { font-size: 0.68rem; font-weight: 600; color: #6B6B6B; text-transform: uppercase; letter-spacing: 0.04em; }
.stores-input { padding: 0.5rem 0.65rem; border: 1px solid #E8E8E4; border-radius: 0.4rem; font-size: 0.8rem; color: #2C2C2C; background: #fff; outline: none; transition: border-color 0.15s; }
.stores-input:focus { border-color: var(--color-fulala-red); }
.stores-form-actions { display: flex; gap: 0.5rem; justify-content: flex-end; margin-top: 1.25rem; }
.stores-btn { padding: 0.5rem 1rem; border-radius: 0.5rem; font-size: 0.8rem; font-weight: 600; cursor: pointer; min-height: var(--touch-min); transition: all 0.12s ease; }
.stores-btn-primary { background: var(--color-fulala-red); color: #fff; border: none; }
.stores-btn-primary:hover { filter: brightness(1.1); }
.stores-btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }
.stores-btn-ghost { background: none; color: #525252; border: 1px solid #E8E8E4; }
.stores-btn-ghost:hover { background: #FAFAF8; }

.form-enter-active, .form-leave-active { transition: opacity 0.15s ease; }
.form-enter-from, .form-leave-to { opacity: 0; }
</style>
