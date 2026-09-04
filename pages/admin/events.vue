<script setup lang="ts">
// ============================================================================
// Admin events — 3-tab CRUD: Event Packages, Catering Menus, School Meals.
// Faithful port of the reference /admin/events. Each tab: a list grid, a
// create/edit form with a dish picker (left) + live MenuCardPreview (right),
// toggle-active + delete. Wires to /api/admin/events/**.
// ============================================================================

import { useAuth } from '~/composables/useAuth.ts'
import { useLocale } from '~/composables/useLocale.ts'
import type { Category, MenuItem } from '~/utils/types.ts'

definePageMeta({ layout: 'admin' })

const auth = useAuth()
const locale = useLocale()
const router = useRouter()

onMounted(async () => {
  await auth.fetchMe()
  if (!auth.isAuthenticated.value) router.push('/admin/login')
})

type Tab = 'events' | 'catering' | 'schools'
const _activeTab = ref<Tab>('events')

interface PackageRow {
  id: string
  name: string
  description: string | null
  minGuests: number
  maxGuests: number
  pricePerPerson: number
  depositRequired: number
  includedItems: string[]
  isActive: boolean
}
interface CateringRow {
  id: string
  name: string
  description: string | null
  minOrderAmount: number
  deliveryRadius: number | null
  items: string[]
  isActive: boolean
}
type DayOfWeek = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday'
interface SchoolRow {
  id: string
  weekNumber: number
  year: number
  dayOfWeek: DayOfWeek
  items: string[]
  pricePerMeal: number
  isActive: boolean
}
interface EventsData {
  packages: PackageRow[]
  catering: CateringRow[]
  schools: SchoolRow[]
  menu: { category: Category; items: MenuItem[] }[]
}

const { data, refresh } = await useFetch<EventsData>('/api/admin/events', { server: false })

const _packages = computed(() => data.value?.packages ?? [])
const _catering = computed(() => data.value?.catering ?? [])
const _schools = computed(() => data.value?.schools ?? [])
const menuCategories = computed(() => data.value?.menu ?? [])

const itemNameById = computed(() => {
  const m = new Map<string, string>()
  for (const c of menuCategories.value)
    for (const it of c.items) m.set(it.id, it.nameLocal || it.name)
  return m
})
function _pickedNames(ids: string[]): string {
  return ids.map(id => itemNameById.value.get(id) ?? '?').join(', ')
}

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------
let toastTimer: ReturnType<typeof setTimeout> | null = null
const toast = ref<{ message: string; type: 'success' | 'error' } | null>(null)
function showToast(message: string, type: 'success' | 'error' = 'success') {
  toast.value = { message, type }
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.value = null), 3000)
}

// ---------------------------------------------------------------------------
// Dish picker — one buffer shared by whichever form is open
// ---------------------------------------------------------------------------
const pickedItemIds = ref<string[]>([])
function _toggleItem(id: string) {
  pickedItemIds.value = pickedItemIds.value.includes(id)
    ? pickedItemIds.value.filter(x => x !== id)
    : [...pickedItemIds.value, id]
}

// ---------------------------------------------------------------------------
// Event package form
// ---------------------------------------------------------------------------
const showEventForm = ref(false)
const editingEventId = ref<string | null>(null)
function emptyEvent() {
  return {
    name: '',
    description: '',
    minGuests: 10,
    maxGuests: 50,
    pricePerPerson: 2500,
    depositRequired: 5000,
    isActive: true,
  }
}
const eventForm = ref(emptyEvent())

function _openEventForm(pkg: PackageRow | null = null) {
  editingEventId.value = pkg?.id ?? null
  eventForm.value = pkg
    ? {
        name: pkg.name,
        description: pkg.description ?? '',
        minGuests: pkg.minGuests,
        maxGuests: pkg.maxGuests,
        pricePerPerson: pkg.pricePerPerson,
        depositRequired: pkg.depositRequired,
        isActive: pkg.isActive,
      }
    : emptyEvent()
  pickedItemIds.value = pkg ? [...pkg.includedItems] : []
  showEventForm.value = true
}
async function _submitEvent() {
  const body = { ...eventForm.value, includedItems: pickedItemIds.value }
  const url = editingEventId.value
    ? `/api/admin/events/packages/${editingEventId.value}`
    : '/api/admin/events/packages'
  try {
    await $fetch(url, { method: editingEventId.value ? 'PUT' : 'POST', body })
    showToast(
      editingEventId.value
        ? locale.t('admin.acEvEventUpdated')
        : locale.t('admin.acEvEventCreated'),
    )
    closeEventForm()
    await refresh()
  } catch {
    showToast(locale.t('admin.acEvEventSaveFailed'), 'error')
  }
}
function closeEventForm() {
  showEventForm.value = false
  editingEventId.value = null
  eventForm.value = emptyEvent()
  pickedItemIds.value = []
}
async function _toggleEventActive(id: string, isActive: boolean) {
  try {
    await $fetch(`/api/admin/events/packages/${id}`, {
      method: 'PUT',
      body: { isActive: !isActive },
    })
    showToast(
      isActive ? locale.t('admin.acEvPackageDeactivated') : locale.t('admin.acEvPackageActivated'),
    )
    await refresh()
  } catch {
    showToast(locale.t('admin.acEvPackageUpdateFailed'), 'error')
  }
}
async function _deleteEvent(id: string) {
  if (!confirm(locale.t('admin.acEvDeleteEventConfirm'))) return
  try {
    await $fetch(`/api/admin/events/packages/${id}`, { method: 'DELETE' })
    showToast(locale.t('admin.acEvPackageDeleted'))
    await refresh()
  } catch {
    showToast(locale.t('admin.acEvPackageDeleteFailed'), 'error')
  }
}

// ---------------------------------------------------------------------------
// Catering form
// ---------------------------------------------------------------------------
const showCateringForm = ref(false)
const editingCateringId = ref<string | null>(null)
function emptyCatering() {
  return { name: '', description: '', minOrderAmount: 10000, deliveryRadius: 20, isActive: true }
}
const cateringForm = ref(emptyCatering())

function _openCateringForm(menu: CateringRow | null = null) {
  editingCateringId.value = menu?.id ?? null
  cateringForm.value = menu
    ? {
        name: menu.name,
        description: menu.description ?? '',
        minOrderAmount: menu.minOrderAmount,
        deliveryRadius: menu.deliveryRadius ?? 20,
        isActive: menu.isActive,
      }
    : emptyCatering()
  pickedItemIds.value = menu ? [...menu.items] : []
  showCateringForm.value = true
}
async function _submitCatering() {
  const body = { ...cateringForm.value, items: pickedItemIds.value }
  const url = editingCateringId.value
    ? `/api/admin/events/catering/${editingCateringId.value}`
    : '/api/admin/events/catering'
  try {
    await $fetch(url, { method: editingCateringId.value ? 'PUT' : 'POST', body })
    showToast(
      editingCateringId.value
        ? locale.t('admin.acEvCateringUpdated')
        : locale.t('admin.acEvCateringCreated'),
    )
    closeCateringForm()
    await refresh()
  } catch {
    showToast(locale.t('admin.acEvCateringSaveFailed'), 'error')
  }
}
function closeCateringForm() {
  showCateringForm.value = false
  editingCateringId.value = null
  cateringForm.value = emptyCatering()
  pickedItemIds.value = []
}
async function _toggleCateringActive(id: string, isActive: boolean) {
  try {
    await $fetch(`/api/admin/events/catering/${id}`, {
      method: 'PUT',
      body: { isActive: !isActive },
    })
    showToast(
      isActive ? locale.t('admin.acEvMenuDeactivated') : locale.t('admin.acEvMenuActivated'),
    )
    await refresh()
  } catch {
    showToast(locale.t('admin.acEvMenuUpdateFailed'), 'error')
  }
}
async function _deleteCatering(id: string) {
  if (!confirm(locale.t('admin.acEvDeleteCateringConfirm'))) return
  try {
    await $fetch(`/api/admin/events/catering/${id}`, { method: 'DELETE' })
    showToast(locale.t('admin.acEvMenuDeleted'))
    await refresh()
  } catch {
    showToast(locale.t('admin.acEvMenuDeleteFailed'), 'error')
  }
}

// ---------------------------------------------------------------------------
// School meal form
// ---------------------------------------------------------------------------
const showSchoolForm = ref(false)
const editingSchoolId = ref<string | null>(null)
const schoolForm = ref({
  weekNumber: 1,
  year: new Date().getFullYear(),
  dayOfWeek: 'monday' as DayOfWeek,
  pricePerMeal: 1500,
  isActive: true,
})
const _daysOfWeek = computed(() => [
  { value: 'monday', label: locale.t('admin.acEvMonday') },
  { value: 'tuesday', label: locale.t('admin.acEvTuesday') },
  { value: 'wednesday', label: locale.t('admin.acEvWednesday') },
  { value: 'thursday', label: locale.t('admin.acEvThursday') },
  { value: 'friday', label: locale.t('admin.acEvFriday') },
])

function _openSchoolForm(meal: SchoolRow | null = null) {
  editingSchoolId.value = meal?.id ?? null
  if (meal)
    schoolForm.value = {
      weekNumber: meal.weekNumber,
      year: meal.year,
      dayOfWeek: meal.dayOfWeek,
      pricePerMeal: meal.pricePerMeal,
      isActive: meal.isActive,
    }
  pickedItemIds.value = meal ? [...meal.items] : []
  showSchoolForm.value = true
}
async function _submitSchool() {
  const body = { ...schoolForm.value, items: pickedItemIds.value }
  const url = editingSchoolId.value
    ? `/api/admin/events/schools/${editingSchoolId.value}`
    : '/api/admin/events/schools'
  try {
    await $fetch(url, { method: editingSchoolId.value ? 'PUT' : 'POST', body })
    showToast(
      editingSchoolId.value
        ? locale.t('admin.acEvSchoolUpdated')
        : locale.t('admin.acEvSchoolCreated'),
    )
    closeSchoolForm()
    await refresh()
  } catch {
    showToast(locale.t('admin.acEvSchoolSaveFailed'), 'error')
  }
}
function closeSchoolForm() {
  showSchoolForm.value = false
  editingSchoolId.value = null
  pickedItemIds.value = []
}
async function _toggleSchoolActive(id: string, isActive: boolean) {
  try {
    await $fetch(`/api/admin/events/schools/${id}`, {
      method: 'PUT',
      body: { isActive: !isActive },
    })
    showToast(
      isActive ? locale.t('admin.acEvMealDeactivated') : locale.t('admin.acEvMealActivated'),
    )
    await refresh()
  } catch {
    showToast(locale.t('admin.acEvMealUpdateFailed'), 'error')
  }
}
async function _deleteSchool(id: string) {
  if (!confirm(locale.t('admin.acEvDeleteSchoolConfirm'))) return
  try {
    await $fetch(`/api/admin/events/schools/${id}`, { method: 'DELETE' })
    showToast(locale.t('admin.acEvMealDeleted'))
    await refresh()
  } catch {
    showToast(locale.t('admin.acEvMealDeleteFailed'), 'error')
  }
}

function _price(cents: number): string {
  return (cents / 100).toFixed(2)
}
</script>

<template>
  <div class="events-admin p-4 flex flex-col gap-4" style="max-width: 1200px;">
    <header class="flex items-baseline justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold m-0" style="color: #2C2C2C;">{{ locale.t("admin.acEvTitle") }}</h1>
        <p class="m-0 text-sm" style="color: #6B6B6B;">{{ locale.t("admin.acEvSubtitle") }}</p>
      </div>
    </header>

    <div v-if="toast" class="toast" :class="{ error: toast.type === 'error' }">{{ toast.message }}</div>

    <nav class="tab-nav">
      <button v-for="t in (['events','catering','schools'] as Tab[])" :key="t" class="tab-btn" :class="{ active: activeTab === t }" @click="activeTab = t">
        {{ locale.t(`admin.acEvTab${t.charAt(0).toUpperCase()}${t.slice(1)}` as any) }}
      </button>
    </nav>

    <!-- ===================== EVENT PACKAGES ===================== -->
    <section v-if="activeTab === 'events'" class="tab-content">
      <div class="section-header">
        <h2 class="section-title">{{ locale.t("admin.acEvTabEvents") }}</h2>
        <button class="btn primary" @click="openEventForm()">{{ locale.t("admin.acEvNewPackage") }}</button>
      </div>

      <form v-if="showEventForm" class="form-card" @submit.prevent="submitEvent">
        <div class="form-split">
          <div class="form-main">
            <h3>{{ editingEventId ? locale.t("admin.acEvEditEvent") : locale.t("admin.acEvCreateEvent") }}</h3>
            <div class="form-grid">
              <label class="form-field"><span>{{ locale.t("admin.acEvPackageName") }}</span><input v-model="eventForm.name" type="text" required /></label>
              <label class="form-field full"><span>{{ locale.t("admin.acEvDescription") }}</span><textarea v-model="eventForm.description" rows="2"></textarea></label>
              <label class="form-field"><span>{{ locale.t("admin.acEvMinGuests") }}</span><input v-model.number="eventForm.minGuests" type="number" min="1" /></label>
              <label class="form-field"><span>{{ locale.t("admin.acEvMaxGuests") }}</span><input v-model.number="eventForm.maxGuests" type="number" min="1" /></label>
              <label class="form-field"><span>{{ locale.t("admin.acEvPricePerson") }}</span><input v-model.number="eventForm.pricePerPerson" type="number" min="0" /></label>
              <label class="form-field"><span>{{ locale.t("admin.acEvDeposit") }}</span><input v-model.number="eventForm.depositRequired" type="number" min="0" /></label>
            </div>
            <fieldset class="item-picker">
              <legend>{{ locale.t("admin.acEvDishesLegend") }} ({{ pickedItemIds.length }} {{ locale.t("admin.acEvPicked") }})</legend>
              <div v-for="c in menuCategories" :key="c.category.id" class="picker-category">
                <h4>{{ c.category.displayNameLocal || c.category.displayName }}</h4>
                <div class="picker-grid">
                  <label v-for="it in c.items" :key="it.id" class="picker-item">
                    <input type="checkbox" :checked="pickedItemIds.includes(it.id)" @change="toggleItem(it.id)" />
                    <span>{{ it.nameLocal || it.name }}</span>
                  </label>
                </div>
              </div>
            </fieldset>
            <div class="form-actions">
              <button type="button" class="btn" @click="closeEventForm">{{ locale.t("admin.acEvCancel") }}</button>
              <button type="submit" class="btn primary">{{ editingEventId ? locale.t("admin.acEvSave") : locale.t("admin.acEvCreate") }}</button>
            </div>
          </div>
          <MenuCardPreview
            :title="eventForm.name"
            :subtitle="`${eventForm.minGuests}–${eventForm.maxGuests} ${locale.t('admin.acEvGuests')}`"
            :price-line="`${(eventForm.pricePerPerson / 100).toFixed(0)} Kč / ${locale.t('admin.acEvPerson')}`"
            :picked-item-ids="pickedItemIds"
            :menu-categories="menuCategories"
          />
        </div>
      </form>

      <div class="items-grid">
        <article v-for="pkg in packages" :key="pkg.id" class="item-card" :class="{ inactive: !pkg.isActive }">
          <div class="item-header">
            <h3>{{ pkg.name }}</h3>
            <span class="status-badge" :class="{ active: pkg.isActive }">{{ pkg.isActive ? locale.t("admin.acEvActive") : locale.t("admin.acEvInactive") }}</span>
          </div>
          <p v-if="pkg.description" class="item-desc">{{ pkg.description }}</p>
          <div class="item-details">
            <span>{{ pkg.minGuests }} - {{ pkg.maxGuests }} {{ locale.t("admin.acEvGuests") }}</span>
            <span>${{ price(pkg.pricePerPerson) }}/{{ locale.t("admin.acEvPerson") }}</span>
            <span>{{ locale.t("admin.acEvDepositLabel") }} ${{ price(pkg.depositRequired) }}</span>
          </div>
          <p v-if="pkg.includedItems.length" class="item-dishes">🍽 {{ pickedNames(pkg.includedItems) }}</p>
          <div class="item-actions">
            <button class="btn sm" @click="openEventForm(pkg)">{{ locale.t("admin.acEvEdit") }}</button>
            <button class="btn sm" @click="toggleEventActive(pkg.id, pkg.isActive)">{{ pkg.isActive ? locale.t("admin.acEvDeactivate") : locale.t("admin.acEvActivate") }}</button>
            <button class="btn sm danger" @click="deleteEvent(pkg.id)">{{ locale.t("admin.acEvDelete") }}</button>
          </div>
        </article>
        <p v-if="!packages.length" class="empty-state">{{ locale.t("admin.acEvNoEvents") }}</p>
      </div>
    </section>

    <!-- ===================== CATERING ===================== -->
    <section v-if="activeTab === 'catering'" class="tab-content">
      <div class="section-header">
        <h2 class="section-title">{{ locale.t("admin.acEvTabCatering") }}</h2>
        <button class="btn primary" @click="openCateringForm()">{{ locale.t("admin.acEvNewMenu") }}</button>
      </div>

      <form v-if="showCateringForm" class="form-card" @submit.prevent="submitCatering">
        <div class="form-split">
          <div class="form-main">
            <h3>{{ editingCateringId ? locale.t("admin.acEvEditCatering") : locale.t("admin.acEvCreateCatering") }}</h3>
            <div class="form-grid">
              <label class="form-field"><span>{{ locale.t("admin.acEvMenuName") }}</span><input v-model="cateringForm.name" type="text" required /></label>
              <label class="form-field full"><span>{{ locale.t("admin.acEvDescription") }}</span><textarea v-model="cateringForm.description" rows="2"></textarea></label>
              <label class="form-field"><span>{{ locale.t("admin.acEvMinOrder") }}</span><input v-model.number="cateringForm.minOrderAmount" type="number" min="0" /></label>
              <label class="form-field"><span>{{ locale.t("admin.acEvDeliveryRadius") }}</span><input v-model.number="cateringForm.deliveryRadius" type="number" min="0" /></label>
            </div>
            <fieldset class="item-picker">
              <legend>{{ locale.t("admin.acEvDishesLegend") }} ({{ pickedItemIds.length }} {{ locale.t("admin.acEvPicked") }})</legend>
              <div v-for="c in menuCategories" :key="c.category.id" class="picker-category">
                <h4>{{ c.category.displayNameLocal || c.category.displayName }}</h4>
                <div class="picker-grid">
                  <label v-for="it in c.items" :key="it.id" class="picker-item">
                    <input type="checkbox" :checked="pickedItemIds.includes(it.id)" @change="toggleItem(it.id)" />
                    <span>{{ it.nameLocal || it.name }}</span>
                  </label>
                </div>
              </div>
            </fieldset>
            <div class="form-actions">
              <button type="button" class="btn" @click="closeCateringForm">{{ locale.t("admin.acEvCancel") }}</button>
              <button type="submit" class="btn primary">{{ editingCateringId ? locale.t("admin.acEvSave") : locale.t("admin.acEvCreate") }}</button>
            </div>
          </div>
          <MenuCardPreview
            :title="cateringForm.name"
            :subtitle="cateringForm.deliveryRadius ? `${locale.t('admin.acEvDeliveryUpTo')} ${cateringForm.deliveryRadius} km` : ''"
            :price-line="`${locale.t('admin.acEvMinOrderShort')} ${(cateringForm.minOrderAmount / 100).toFixed(0)} Kč`"
            :picked-item-ids="pickedItemIds"
            :menu-categories="menuCategories"
          />
        </div>
      </form>

      <div class="items-grid">
        <article v-for="m in catering" :key="m.id" class="item-card" :class="{ inactive: !m.isActive }">
          <div class="item-header">
            <h3>{{ m.name }}</h3>
            <span class="status-badge" :class="{ active: m.isActive }">{{ m.isActive ? locale.t("admin.acEvActive") : locale.t("admin.acEvInactive") }}</span>
          </div>
          <p v-if="m.description" class="item-desc">{{ m.description }}</p>
          <div class="item-details">
            <span>{{ locale.t("admin.acEvMinOrderLabel") }} ${{ price(m.minOrderAmount) }}</span>
            <span v-if="m.deliveryRadius">{{ locale.t("admin.acEvDeliveryLabel") }} {{ m.deliveryRadius }}km</span>
          </div>
          <p v-if="m.items.length" class="item-dishes">🍽 {{ pickedNames(m.items) }}</p>
          <div class="item-actions">
            <button class="btn sm" @click="openCateringForm(m)">{{ locale.t("admin.acEvEdit") }}</button>
            <button class="btn sm" @click="toggleCateringActive(m.id, m.isActive)">{{ m.isActive ? locale.t("admin.acEvDeactivate") : locale.t("admin.acEvActivate") }}</button>
            <button class="btn sm danger" @click="deleteCatering(m.id)">{{ locale.t("admin.acEvDelete") }}</button>
          </div>
        </article>
        <p v-if="!catering.length" class="empty-state">{{ locale.t("admin.acEvNoCatering") }}</p>
      </div>
    </section>

    <!-- ===================== SCHOOL MEALS ===================== -->
    <section v-if="activeTab === 'schools'" class="tab-content">
      <div class="section-header">
        <h2 class="section-title">{{ locale.t("admin.acEvSchoolProgram") }}</h2>
        <button class="btn primary" @click="openSchoolForm()">{{ locale.t("admin.acEvNewMeal") }}</button>
      </div>

      <form v-if="showSchoolForm" class="form-card" @submit.prevent="submitSchool">
        <div class="form-split">
          <div class="form-main">
            <h3>{{ editingSchoolId ? locale.t("admin.acEvEditSchool") : locale.t("admin.acEvCreateSchool") }}</h3>
            <div class="form-grid">
              <label class="form-field"><span>{{ locale.t("admin.acEvYear") }}</span><input v-model.number="schoolForm.year" type="number" min="2024" max="2030" /></label>
              <label class="form-field"><span>{{ locale.t("admin.acEvWeekNumber") }}</span><input v-model.number="schoolForm.weekNumber" type="number" min="1" max="52" /></label>
              <label class="form-field"><span>{{ locale.t("admin.acEvDayOfWeek") }}</span>
                <select v-model="schoolForm.dayOfWeek">
                  <option v-for="d in daysOfWeek" :key="d.value" :value="d.value">{{ d.label }}</option>
                </select>
              </label>
              <label class="form-field"><span>{{ locale.t("admin.acEvPricePerMeal") }}</span><input v-model.number="schoolForm.pricePerMeal" type="number" min="0" /></label>
            </div>
            <fieldset class="item-picker">
              <legend>{{ locale.t("admin.acEvDishesLegend") }} ({{ pickedItemIds.length }} {{ locale.t("admin.acEvPicked") }})</legend>
              <div v-for="c in menuCategories" :key="c.category.id" class="picker-category">
                <h4>{{ c.category.displayNameLocal || c.category.displayName }}</h4>
                <div class="picker-grid">
                  <label v-for="it in c.items" :key="it.id" class="picker-item">
                    <input type="checkbox" :checked="pickedItemIds.includes(it.id)" @change="toggleItem(it.id)" />
                    <span>{{ it.nameLocal || it.name }}</span>
                  </label>
                </div>
              </div>
            </fieldset>
            <div class="form-actions">
              <button type="button" class="btn" @click="closeSchoolForm">{{ locale.t("admin.acEvCancel") }}</button>
              <button type="submit" class="btn primary">{{ editingSchoolId ? locale.t("admin.acEvSave") : locale.t("admin.acEvCreate") }}</button>
            </div>
          </div>
          <MenuCardPreview
            :title="`${locale.t('admin.acEvSchoolMenuPrefix')}${schoolForm.dayOfWeek}`"
            :subtitle="`${locale.t('admin.acEvWeekLabel')} ${schoolForm.weekNumber}, ${schoolForm.year}`"
            :price-line="`${(schoolForm.pricePerMeal / 100).toFixed(0)} Kč / ${locale.t('admin.acEvPerMeal')}`"
            :picked-item-ids="pickedItemIds"
            :menu-categories="menuCategories"
          />
        </div>
      </form>

      <div class="items-grid">
        <article v-for="meal in schools" :key="meal.id" class="item-card" :class="{ inactive: !meal.isActive }">
          <div class="item-header">
            <h3 class="capitalize">{{ meal.dayOfWeek }}</h3>
            <span class="status-badge" :class="{ active: meal.isActive }">{{ meal.isActive ? locale.t("admin.acEvActive") : locale.t("admin.acEvInactive") }}</span>
          </div>
          <div class="item-details">
            <span>{{ locale.t("admin.acEvWeekLabel") }} {{ meal.weekNumber }}, {{ meal.year }}</span>
            <span>${{ price(meal.pricePerMeal) }}/{{ locale.t("admin.acEvPerMeal") }}</span>
            <span>{{ meal.items.length }} {{ locale.t("admin.acEvItems") }}</span>
          </div>
          <p v-if="meal.items.length" class="item-dishes">🍽 {{ pickedNames(meal.items) }}</p>
          <div class="item-actions">
            <button class="btn sm" @click="openSchoolForm(meal)">{{ locale.t("admin.acEvEdit") }}</button>
            <button class="btn sm" @click="toggleSchoolActive(meal.id, meal.isActive)">{{ meal.isActive ? locale.t("admin.acEvDeactivate") : locale.t("admin.acEvActivate") }}</button>
            <button class="btn sm danger" @click="deleteSchool(meal.id)">{{ locale.t("admin.acEvDelete") }}</button>
          </div>
        </article>
        <p v-if="!schools.length" class="empty-state">{{ locale.t("admin.acEvNoSchools") }}</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.tab-nav { display: flex; gap: 0.5rem; border-bottom: 1px solid #E8E8E4; padding-bottom: 0.5rem; }
.tab-btn { padding: 0.5rem 1rem; border: none; background: transparent; font-size: 0.95rem; font-weight: 500; color: #6B6B6B; cursor: pointer; border-radius: 8px; transition: all 0.15s ease; }
.tab-btn:hover { background: rgba(0,0,0,0.05); }
.tab-btn.active { background: var(--color-fulala-red); color: #fff; }
.section-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
.section-title { font-size: 1.125rem; font-weight: 600; margin: 0; }
.btn { padding: 0.5rem 1rem; border: 1px solid #E8E8E4; border-radius: 8px; background: #fff; font-size: 0.875rem; font-weight: 500; cursor: pointer; color: #525252; }
.btn.primary { background: var(--color-fulala-red); color: #fff; border-color: var(--color-fulala-red); }
.btn.danger { color: #dc2626; border-color: #dc2626; }
.btn.sm { padding: 0.25rem 0.75rem; font-size: 0.75rem; }
.form-card { background: #fff; border: 1px solid #E8E8E4; border-radius: 12px; padding: 1rem; margin-bottom: 1rem; }
.form-card h3 { margin: 0 0 1rem; font-size: 1rem; }
.form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.75rem; }
.form-field { display: flex; flex-direction: column; gap: 0.25rem; }
.form-field.full { grid-column: span 2; }
.form-field span { font-size: 0.875rem; color: #6B6B6B; }
.form-field input, .form-field textarea, .form-field select { padding: 0.5rem; border: 1px solid #E8E8E4; border-radius: 8px; font-size: 0.875rem; font-family: inherit; }
.form-actions { display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 1rem; }
.form-split { display: grid; grid-template-columns: minmax(0, 1fr) minmax(250px, 320px); gap: 1.25rem; align-items: start; }
@media (max-width: 900px) { .form-split { grid-template-columns: 1fr; } }
.item-picker { border: 1px solid #E8E8E4; border-radius: 8px; padding: 0.75rem 1rem; margin-top: 1rem; }
.item-picker legend { font-size: 0.8125rem; font-weight: 600; color: #2c2c2c; padding: 0 6px; }
.picker-category h4 { font-size: 0.75rem; font-weight: 650; text-transform: uppercase; letter-spacing: 0.05em; color: #6B6B6B; margin: 0.625rem 0 0.375rem; }
.picker-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 0.25rem 1rem; }
.picker-item { display: flex; align-items: center; gap: 0.5rem; font-size: 0.8125rem; color: #2c2c2c; cursor: pointer; }
.picker-item input { width: 16px; height: 16px; }
.item-dishes { font-size: 0.75rem; color: #6B6B6B; line-height: 1.4; }
.items-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1rem; }
.item-card { background: #fff; border: 1px solid #E8E8E4; border-radius: 12px; padding: 1rem; }
.item-card.inactive { opacity: 0.6; }
.item-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; }
.item-header h3 { font-size: 1rem; font-weight: 600; margin: 0; }
.capitalize { text-transform: capitalize; }
.status-badge { font-size: 0.75rem; font-weight: 600; padding: 2px 8px; border-radius: 12px; background: rgba(0,0,0,0.1); color: #6B6B6B; }
.status-badge.active { background: rgba(22,163,74,0.1); color: #16a34a; }
.item-desc { font-size: 0.875rem; color: #6B6B6B; margin: 0 0 0.75rem; }
.item-details { display: flex; flex-wrap: wrap; gap: 0.5rem; font-size: 0.875rem; color: #6B6B6B; margin-bottom: 0.75rem; }
.item-details span { background: rgba(0,0,0,0.05); padding: 2px 8px; border-radius: 4px; }
.item-actions { display: flex; gap: 0.5rem; }
.empty-state { grid-column: 1 / -1; text-align: center; padding: 2rem; color: #6B6B6B; }
.toast { position: fixed; top: 1rem; right: 1rem; padding: 0.75rem 1rem; background: #16a34a; color: #fff; border-radius: 8px; font-weight: 500; z-index: 100; }
.toast.error { background: #dc2626; }
@media (max-width: 600px) { .form-grid { grid-template-columns: 1fr; } .form-field.full { grid-column: span 1; } .items-grid { grid-template-columns: 1fr; } }
</style>
