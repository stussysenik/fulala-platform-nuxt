<script setup lang="ts">
// ============================================================================
// Admin reservations — clear management surface. Faithful port of the reference
// reservation management: stats bar, date navigation, status filter, search by
// guest/phone, full status workflow (confirm → seat → complete, cancel), and
// table assignment from live free-table availability.
// ============================================================================
import { useAuth } from '~/composables/useAuth.ts'
import { useLocale } from '~/composables/useLocale.ts'

definePageMeta({ layout: 'admin' })
const auth = useAuth()
const _locale = useLocale()
const router = useRouter()

onMounted(async () => {
  await auth.fetchMe()
  if (!auth.isAuthenticated.value) router.push('/admin/login')
})

interface Reservation {
  id: string
  reservationType: string
  guestName: string
  phone: string
  email: string | null
  partySize: number
  date: string
  timeSlot: string
  endTime: string | null
  status: string
  tableId: string | null
  eventType: string | null
  createdAt: number
}
interface TableOpt {
  id: string
  label: string
  seats: number
  status: string
}

const isoToday = () => new Date().toISOString().split('T')[0]
const selectedDate = ref(isoToday())
const filter = ref('all')
const search = ref('')

const { data: stats } = await useFetch(
  () => `/api/admin/reservations/stats?date=${selectedDate.value}`,
)
const { data, refresh } = await useFetch<Reservation[]>(
  () => `/api/reservations?date=${selectedDate.value}`,
)

const _filtered = computed(() => {
  const rows = data.value ?? []
  const q = search.value.trim().toLowerCase()
  return rows
    .filter(r => filter.value === 'all' || r.status === filter.value)
    .filter(r => !q || r.guestName.toLowerCase().includes(q) || r.phone.toLowerCase().includes(q))
    .sort((a, b) => `${a.timeSlot}`.localeCompare(`${b.timeSlot}`))
})

function _shiftDate(delta: number) {
  const d = new Date(`${selectedDate.value}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + delta)
  selectedDate.value = d.toISOString().split('T')[0]
}

async function _setStatus(id: string, status: string) {
  await $fetch(`/api/reservations/${id}`, { method: 'PATCH', body: { status } })
  await refresh()
}

// --- table assignment ----------------------------------------------------
const assignFor = ref<string | null>(null)
const freeTables = ref<TableOpt[]>([])
const assigning = ref(false)

async function _openAssign(r: Reservation) {
  assignFor.value = r.id
  assigning.value = true
  try {
    const res = await $fetch<{ tables: TableOpt[] }>('/api/admin/reservations/free-tables', {
      query: { date: r.date, timeSlot: r.timeSlot, partySize: r.partySize },
    })
    freeTables.value = res.tables
  } finally {
    assigning.value = false
  }
}
async function _assign(r: Reservation, tableId: string) {
  assigning.value = true
  try {
    await $fetch(`/api/reservations/${r.id}/assign`, { method: 'POST', body: { tableId } })
    assignFor.value = null
    await refresh()
  } finally {
    assigning.value = false
  }
}
async function _unassign(r: Reservation) {
  assigning.value = true
  try {
    await $fetch(`/api/reservations/${r.id}/assign`, { method: 'POST', body: { tableId: '' } })
    await refresh()
  } finally {
    assigning.value = false
  }
}

function _statusColor(status: string) {
  switch (status) {
    case 'confirmed':
      return { bg: 'rgba(22,163,74,0.12)', color: '#16a34a' }
    case 'pending':
      return { bg: 'rgba(234,179,8,0.12)', color: '#a16207' }
    case 'seated':
      return { bg: 'rgba(37,99,235,0.12)', color: '#1d4ed8' }
    case 'completed':
      return { bg: 'rgba(107,107,107,0.12)', color: '#525252' }
    case 'cancelled':
    case 'no_show':
      return { bg: 'rgba(220,38,38,0.12)', color: '#dc2626' }
    default:
      return { bg: 'rgba(107,107,107,0.12)', color: '#525252' }
  }
}
const _STATUS_OPTIONS = [
  'all',
  'pending',
  'confirmed',
  'seated',
  'completed',
  'cancelled',
  'no_show',
] as const
</script>

<template>
  <div class="p-6">
    <!-- stats bar -->
    <div class="stats">
      <div class="stat"><span class="stat-num">{{ stats?.total ?? 0 }}</span><span class="stat-label">{{ locale.t("admin.resStatsToday") }}</span></div>
      <div class="stat"><span class="stat-num" style="color:#a16207;">{{ stats?.pending ?? 0 }}</span><span class="stat-label">{{ locale.t("admin.resStatsPending") }}</span></div>
      <div class="stat"><span class="stat-num" style="color:#16a34a;">{{ stats?.confirmed ?? 0 }}</span><span class="stat-label">{{ locale.t("admin.resStatsConfirmed") }}</span></div>
      <div class="stat"><span class="stat-num" style="color:#1d4ed8;">{{ stats?.seated ?? 0 }}</span><span class="stat-label">{{ locale.t("admin.resStatsSeated") }}</span></div>
      <div class="stat"><span class="stat-num">{{ stats?.totalGuests ?? 0 }}</span><span class="stat-label">{{ locale.t("admin.resStatsGuests") }}</span></div>
    </div>

    <!-- controls: date nav + search + filter -->
    <div class="controls">
      <div class="date-nav">
        <button class="icon-btn" aria-label="Previous day" @click="shiftDate(-1)">‹</button>
        <input type="date" v-model="selectedDate" class="date-input" />
        <button class="icon-btn" aria-label="Next day" @click="shiftDate(1)">›</button>
        <button class="btn-ghost" @click="selectedDate = isoToday()">{{ locale.t("admin.resStatsToday") }}</button>
      </div>
      <input v-model="search" :placeholder="locale.t('admin.resSearchPlaceholder')" class="search" />
      <div class="filters">
        <button v-for="f in STATUS_OPTIONS" :key="f" class="chip" :class="{ active: filter === f }" @click="filter = f">{{ f === 'no_show' ? 'no-show' : f }}</button>
      </div>
    </div>

    <!-- table -->
    <div class="rounded-xl overflow-hidden" style="background: #fff; border: 1px solid #E8E8E4;">
      <table class="w-full text-sm">
        <thead>
          <tr style="background: #FAFAF8;">
            <th class="text-left px-4 py-2 font-medium" style="color: #525252;">Guest</th>
            <th class="text-left px-4 py-2 font-medium" style="color: #525252;">Time</th>
            <th class="text-center px-4 py-2 font-medium" style="color: #525252;">Party</th>
            <th class="text-left px-4 py-2 font-medium" style="color: #525252;">Table</th>
            <th class="text-center px-4 py-2 font-medium" style="color: #525252;">Status</th>
            <th class="text-right px-4 py-2 font-medium" style="color: #525252;">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, i) in filtered" :key="r.id" :class="i % 2 === 0 ? 'row-even' : 'row-odd'">
            <td class="px-4 py-2" style="color: #2C2C2C;">
              <div class="font-medium">{{ r.guestName }}</div>
              <div class="text-xs" style="color: #6B6B6B;">{{ r.phone }}</div>
            </td>
            <td class="px-4 py-2" style="color: #525252;">{{ r.timeSlot }}{{ r.endTime ? `–${r.endTime}` : '' }}</td>
            <td class="px-4 py-2 text-center" style="color: #525252;">{{ r.partySize }}</td>
            <td class="px-4 py-2" style="color: #525252;">
              <template v-if="r.tableId">{{ r.tableId }}</template>
              <button v-else class="link-btn" :disabled="assigning" @click="openAssign(r)">{{ locale.t("admin.resAssignTable") }}</button>
              <!-- assignment picker -->
              <div v-if="assignFor === r.id" class="assign-picker">
                <p v-if="assigning" class="muted small">…</p>
                <template v-else>
                  <button v-for="t in freeTables" :key="t.id" class="pick-btn" @click="assign(r, t.id)">{{ t.label }} ({{ t.seats }})</button>
                  <p v-if="freeTables.length === 0" class="muted small">{{ locale.t("admin.resNoFreeTables") }}</p>
                  <button class="link-btn" @click="assignFor = null">✕</button>
                </template>
              </div>
            </td>
            <td class="px-4 py-2 text-center">
              <span class="px-2 py-0.5 rounded-full text-xs font-medium capitalize" :style="statusColor(r.status)">{{ r.status === 'no_show' ? 'no-show' : r.status }}</span>
            </td>
            <td class="px-4 py-2 text-right actions">
              <button v-if="r.status === 'pending'" class="btn-sm confirm" @click="setStatus(r.id, 'confirmed')">{{ locale.t("admin.resStatsConfirmed") }}</button>
              <button v-if="r.status === 'confirmed'" class="btn-sm seat" @click="setStatus(r.id, 'seated')">{{ locale.t("admin.resSeat") }}</button>
              <button v-if="r.tableId && (r.status === 'confirmed' || r.status === 'seated')" class="btn-sm ghost" :disabled="assigning" @click="unassign(r)">{{ locale.t("admin.resUnassign") }}</button>
              <button v-if="r.status === 'seated'" class="btn-sm complete" @click="setStatus(r.id, 'completed')">{{ locale.t("admin.resComplete") }}</button>
              <button v-if="!['cancelled', 'completed', 'no_show'].includes(r.status)" class="btn-sm danger" @click="setStatus(r.id, 'cancelled')">{{ locale.t("reservations.manageCancelBtn") }}</button>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="filtered.length === 0" class="px-4 py-6 text-center text-sm" style="color: #6B6B6B;">No reservations</div>
    </div>
  </div>
</template>

<style scoped>
.stats { display: flex; flex-wrap: wrap; gap: 1.5rem; margin-bottom: 1.25rem; padding: 1rem; background: #fff; border: 1px solid #E8E8E4; border-radius: 0.75rem; }
.stat { display: flex; flex-direction: column; }
.stat-num { font-size: 1.5rem; font-weight: 800; line-height: 1; }
.stat-label { font-size: 0.75rem; color: #6B6B6B; margin-top: 0.25rem; }
.controls { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; margin-bottom: 1rem; }
.date-nav { display: flex; align-items: center; gap: 0.25rem; }
.icon-btn { width: 32px; height: 32px; border: 1px solid #E8E8E4; background: #fff; border-radius: 0.5rem; cursor: pointer; font-size: 1rem; color: #525252; }
.date-input { border: 1px solid #E8E8E4; border-radius: 0.5rem; padding: 0.4rem 0.6rem; font-size: 0.875rem; }
.btn-ghost { border: 1px solid #E8E8E4; background: #fff; border-radius: 0.5rem; padding: 0.4rem 0.7rem; font-size: 0.8rem; cursor: pointer; color: #525252; }
.search { flex: 1; min-width: 200px; border: 1px solid #E8E8E4; border-radius: 0.5rem; padding: 0.5rem 0.75rem; font-size: 0.875rem; }
.filters { display: flex; flex-wrap: wrap; gap: 0.25rem; }
.chip { padding: 0.3rem 0.6rem; border-radius: 999px; border: 1px solid #E8E8E4; background: #fff; font-size: 0.75rem; text-transform: capitalize; cursor: pointer; color: #525252; }
.chip.active { background: var(--color-fulala-red); color: #fff; border-color: var(--color-fulala-red); }
.link-btn { background: none; border: none; color: var(--color-fulala-red); cursor: pointer; font-size: 0.8rem; padding: 0; text-decoration: underline; }
.link-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.assign-picker { margin-top: 0.4rem; display: flex; flex-wrap: wrap; gap: 0.25rem; align-items: center; }
.pick-btn { border: 1px solid #E8E8E4; background: #FAFAF8; border-radius: 0.4rem; padding: 0.2rem 0.5rem; font-size: 0.75rem; cursor: pointer; }
.pick-btn:hover { border-color: var(--color-fulala-red); }
.muted { color: #6B6B6B; }
.small { font-size: 0.75rem; }
.actions { display: flex; gap: 0.25rem; justify-content: flex-end; flex-wrap: wrap; }
.btn-sm { padding: 0.3rem 0.6rem; border: none; border-radius: 0.4rem; font-size: 0.75rem; font-weight: 500; cursor: pointer; }
.btn-sm.confirm { background: rgba(22,163,74,0.12); color: #16a34a; }
.btn-sm.seat { background: rgba(37,99,235,0.12); color: #1d4ed8; }
.btn-sm.complete { background: rgba(107,107,107,0.12); color: #525252; }
.btn-sm.danger { background: rgba(220,38,38,0.12); color: #dc2626; }
.btn-sm.ghost { background: transparent; color: #6B6B6B; border: 1px solid #E8E8E4; }
.btn-sm:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
