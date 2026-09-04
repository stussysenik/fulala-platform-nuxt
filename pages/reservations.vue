<script setup lang="ts">
// ============================================================================
// Public reservations — table / space / manage tabs. Faithful port of the
// reference /reservations (web-site). Posts to /api/reservations.
// ============================================================================
import { useLocale } from '~/composables/useLocale.ts'
import type { SlotAvailability, SpaceBlockAvailability } from '~/utils/types.ts'

definePageMeta({ layout: 'default' })
const locale = useLocale()

type Tab = 'table' | 'space' | 'manage'
const _activeTab = ref<Tab>('table')
const _inputClass = 'w-full rounded-lg border px-3 py-2 outline-none transition-colors'
const today = new Date().toISOString().split('T')[0]

// table form — live slot availability (ports reference getAvailableSlots).
const selectedDate = ref(today)
const selectedTime = ref('')
const partySize = ref(2)
const tableForm = reactive({ guestName: '', phone: '', email: '', specialRequests: '' })
const slots = ref<SlotAvailability[]>([])
const loadingSlots = ref(false)

async function loadSlots() {
  if (!selectedDate.value) return
  loadingSlots.value = true
  try {
    const res = await $fetch<{ slots: SlotAvailability[] }>('/api/reservations/availability', {
      query: { date: selectedDate.value, partySize: partySize.value },
    })
    slots.value = res.slots
    // Clear a selected time if it just became unavailable.
    if (
      selectedTime.value &&
      !slots.value.some(s => s.time === selectedTime.value && s.available)
    ) {
      selectedTime.value = ''
    }
  } catch {
    slots.value = []
  } finally {
    loadingSlots.value = false
  }
}

// React to date / party-size changes (reference re-queries on both).
watch([selectedDate, partySize], loadSlots, { immediate: true })

// space form — live block availability (ports reference getSpaceAvailability).
const spaceDate = ref(today)
const selectedBlock = ref('')
const spacePartySize = ref(10)
const eventType = ref('')
const spaceForm = reactive({ guestName: '', phone: '', email: '', specialRequests: '' })
const spaceBlocks = ref<SpaceBlockAvailability[]>([])
const loadingBlocks = ref(false)

const _SPACE_BLOCK_LABELS: Record<string, string> = {
  morning: '11:00 – 15:00',
  afternoon: '15:00 – 18:00',
  evening: '18:00 – 22:00',
  full_day: '11:00 – 22:00',
}

async function loadBlocks() {
  if (!spaceDate.value) return
  loadingBlocks.value = true
  try {
    const res = await $fetch<{ blocks: SpaceBlockAvailability[] }>('/api/reservations/space', {
      query: { date: spaceDate.value },
    })
    spaceBlocks.value = res.blocks
    if (
      selectedBlock.value &&
      !spaceBlocks.value.some(b => b.id === selectedBlock.value && b.available)
    ) {
      selectedBlock.value = ''
    }
  } catch {
    spaceBlocks.value = []
  } finally {
    loadingBlocks.value = false
  }
}

watch(spaceDate, loadBlocks, { immediate: true })

// Status badge helpers (reference getStatusLabel / getStatusColor).
function _statusColor(status: string) {
  if (status === 'confirmed') return 'bg-green-100 text-green-800'
  if (status === 'pending') return 'bg-yellow-100 text-yellow-800'
  if (status === 'cancelled' || status === 'no_show') return 'bg-red-100 text-red-800'
  if (status === 'seated') return 'bg-blue-100 text-blue-800'
  return 'bg-neutral-100 text-neutral-800'
}
function _statusLabel(status: string) {
  const key = `reservations.manageStatus${status.charAt(0).toUpperCase() + status.slice(1)}`
  const t = locale.t(key)
  return t === key ? status : t
}

// manage form
const lookupPhone = ref('')
const lookupResults = ref<any[] | null>(null)
const lookingUp = ref(false)
const cancellingId = ref<string | null>(null)
const cancelSuccess = ref('')

const submitted = ref(false)
const submitting = ref(false)
const error = ref('')
const confirmation = ref<{
  type: Tab
  guestName: string
  date: string
  time: string
  endTime?: string
  partySize: number
} | null>(null)

function _formatDate(d: string) {
  return new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

async function _handleTableSubmit() {
  error.value = ''
  if (!selectedTime.value) {
    error.value = 'Please select a time slot'
    return
  }
  submitting.value = true
  try {
    await $fetch('/api/reservations', {
      method: 'POST',
      body: {
        reservationType: 'table',
        guestName: tableForm.guestName,
        phone: tableForm.phone,
        email: tableForm.email || undefined,
        partySize: partySize.value,
        date: selectedDate.value,
        timeSlot: selectedTime.value,
        specialRequests: tableForm.specialRequests || undefined,
      },
    })
    confirmation.value = {
      type: 'table',
      guestName: tableForm.guestName,
      date: selectedDate.value,
      time: selectedTime.value,
      partySize: partySize.value,
    }
    submitted.value = true
  } catch {
    error.value = 'Failed to create reservation. Please try again.'
  } finally {
    submitting.value = false
  }
}

async function _handleSpaceSubmit() {
  error.value = ''
  if (!selectedBlock.value || !eventType.value) {
    error.value = 'Please select a time block and event type'
    return
  }
  const block = spaceBlocks.value.find(b => b.id === selectedBlock.value)
  if (!block) return
  submitting.value = true
  try {
    await $fetch('/api/reservations', {
      method: 'POST',
      body: {
        reservationType: 'space',
        guestName: spaceForm.guestName,
        phone: spaceForm.phone,
        email: spaceForm.email || undefined,
        partySize: spacePartySize.value,
        date: spaceDate.value,
        timeSlot: block.start,
        endTime: block.end,
        eventType: eventType.value,
        specialRequests: spaceForm.specialRequests || undefined,
      },
    })
    confirmation.value = {
      type: 'space',
      guestName: spaceForm.guestName,
      date: spaceDate.value,
      time: block.start,
      endTime: block.end,
      partySize: spacePartySize.value,
    }
    submitted.value = true
  } catch {
    error.value = 'Failed to create booking. Please try again.'
  } finally {
    submitting.value = false
  }
}

async function handleLookup() {
  if (!lookupPhone.value.trim()) return
  lookingUp.value = true
  try {
    const res = await $fetch<any[]>('/api/reservations', {
      query: { phone: lookupPhone.value.trim() },
    })
    const todayIso = new Date().toISOString().split('T')[0]
    lookupResults.value = res
      .filter(r => r.date >= todayIso && r.status !== 'completed')
      .sort((a, b) => a.date.localeCompare(b.date))
  } catch {
    lookupResults.value = []
  } finally {
    lookingUp.value = false
  }
}

async function _handleCancel(id: string) {
  if (!confirm(locale.t('reservations.manageCancelConfirm'))) return
  cancellingId.value = id
  try {
    await $fetch(`/api/reservations/${id}`, { method: 'PATCH', body: { status: 'cancelled' } })
    cancelSuccess.value = locale.t('reservations.manageCancelled')
    await handleLookup()
  } finally {
    cancellingId.value = null
  }
}

function _resetAll() {
  submitted.value = false
  confirmation.value = null
  error.value = ''
  selectedTime.value = ''
  selectedBlock.value = ''
  eventType.value = ''
}
</script>

<template>
  <main class="min-h-screen pt-24 pb-16 bg-tiger-orange/30">
    <div class="mx-auto max-w-2xl px-4">
      <div class="mb-8 text-center">
        <h1 class="text-5xl md:text-6xl font-bold m-0 text-fulala-red">{{ locale.t("reservations.title") }}</h1>
      </div>

      <!-- Tabs -->
      <div class="mb-8 flex rounded-full p-1 bg-surface border border-border">
        <button
          v-for="t in (['table', 'space', 'manage'] as const)"
          :key="t"
          class="flex-1 py-2 rounded-full text-sm font-medium border-none cursor-pointer transition-colors"
          :class="activeTab === t ? 'bg-fulala-red text-white' : 'bg-transparent text-text-muted'"
          @click="activeTab = t; error = ''"
        >{{ locale.t(`reservations.${t === 'table' ? 'reserveTable' : t === 'space' ? 'reserveSpace' : 'manageReservation'}`) }}</button>
      </div>

      <!-- Confirmation -->
      <div v-if="submitted && confirmation" class="rounded-2xl p-8 text-center bg-surface">
        <div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-available/20">
          <span class="text-3xl">✓</span>
        </div>
        <h2 class="text-3xl font-bold m-0 text-fulala-red">{{ locale.t("reservations.confirmed") }}</h2>
        <p class="mt-2 text-soy-brown">{{ locale.t("reservations.confirmedDesc") }}, {{ confirmation.guestName }}!</p>
        <div class="mt-6 rounded-xl p-6 text-left bg-tiger-orange/50">
          <div class="grid gap-4 sm:grid-cols-2">
            <div><p class="text-sm m-0 text-soy-brown/70">{{ locale.t("reservations.date") }}</p><p class="font-medium m-0 text-soy-brown">{{ formatDate(confirmation.date) }}</p></div>
            <div><p class="text-sm m-0 text-soy-brown/70">{{ locale.t("reservations.time") }}</p><p class="font-medium m-0 text-soy-brown">{{ confirmation.time }}{{ confirmation.endTime ? ` – ${confirmation.endTime}` : '' }}</p></div>
            <div><p class="text-sm m-0 text-soy-brown/70">{{ locale.t("reservations.partySize") }}</p><p class="font-medium m-0 text-soy-brown">{{ confirmation.partySize }} {{ locale.t("reservations.guests") }}</p></div>
          </div>
        </div>
        <p class="mt-6 text-sm text-soy-brown/70">{{ locale.t("reservations.arriveNote") }}</p>
        <div class="mt-6 flex justify-center gap-3">
          <a href="/menu" class="px-5 py-2 rounded-full text-sm font-medium no-underline bg-surface text-text border border-border">{{ locale.t("reservations.viewMenu") }}</a>
          <button class="px-5 py-2 rounded-full text-sm font-medium border-none cursor-pointer bg-fulala-red text-white" @click="resetAll">{{ locale.t("reservations.reserveAnother") }}</button>
        </div>
      </div>

      <!-- Table form -->
      <form v-else-if="activeTab === 'table'" class="rounded-2xl p-6 space-y-6 bg-surface" @submit.prevent="handleTableSubmit">
        <p class="text-sm m-0 text-soy-brown/70">{{ locale.t("reservations.tableDesc") }}</p>
        <div v-if="error" class="rounded-lg p-4 text-sm bg-fulala-red/10 text-red-600">{{ error }}</div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div><label class="mb-1.5 block text-sm font-medium text-soy-brown">{{ locale.t("reservations.date") }}</label><input type="date" v-model="selectedDate" :min="today" :class="inputClass" class="border-border" required /></div>
          <div><label class="mb-1.5 block text-sm font-medium text-soy-brown">{{ locale.t("reservations.partySize") }}</label>
            <select v-model="partySize" :class="inputClass" class="border-border">
              <option v-for="s in [1,2,3,4,5,6,7,8,10,12]" :key="s" :value="s">{{ s }} {{ s === 1 ? locale.t("reservations.guest") : locale.t("reservations.guests") }}</option>
            </select>
          </div>
        </div>
        <div><label class="mb-1.5 block text-sm font-medium text-soy-brown">{{ locale.t("reservations.time") }}</label>
          <div v-if="loadingSlots" class="animate-pulse h-10 rounded-lg bg-neutral-200" />
          <p v-else-if="slots.length > 0 && !slots.some((s) => s.available)" class="rounded-lg p-3 text-sm bg-yellow-50 text-yellow-800">{{ locale.t("reservations.noSlots") }}</p>
          <div v-else class="grid grid-cols-4 gap-2 sm:grid-cols-6">
            <button v-for="slot in slots" :key="slot.time" type="button" class="rounded-lg border px-3 py-2 text-sm transition-colors"
              :class="selectedTime === slot.time ? 'border-fulala-red bg-fulala-red text-white' : slot.available ? 'border-border bg-surface text-text cursor-pointer hover:border-fulala-red hover:bg-fulala-red/5' : 'border-neutral-200 bg-neutral-100 text-neutral-400 cursor-not-allowed'"
              :disabled="!slot.available" @click="slot.available && (selectedTime = slot.time)">
              {{ slot.time }}<span v-if="slot.available" class="block text-[10px] mt-0.5 opacity-70">{{ slot.tablesAvailable }} {{ locale.t("reservations.tables") }}</span>
            </button>
          </div>
        </div>
        <div class="border-t border-border pt-6">
          <h3 class="mb-4 font-medium text-soy-brown">{{ locale.t("reservations.contactInfo") }}</h3>
          <div class="space-y-4">
            <div><label class="mb-1.5 block text-sm font-medium text-soy-brown">{{ locale.t("reservations.name") }}</label><input v-model="tableForm.guestName" :class="inputClass" class="border-border" required /></div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div><label class="mb-1.5 block text-sm font-medium text-soy-brown">{{ locale.t("reservations.phone") }}</label><input v-model="tableForm.phone" placeholder="+420 XXX XXX XXX" :class="inputClass" class="border-border" required /></div>
              <div><label class="mb-1.5 block text-sm font-medium text-soy-brown">{{ locale.t("reservations.email") }}</label><input v-model="tableForm.email" type="email" placeholder="you@example.com" :class="inputClass" class="border-border" /></div>
            </div>
            <div><label class="mb-1.5 block text-sm font-medium text-soy-brown">{{ locale.t("reservations.specialRequests") }}</label><textarea v-model="tableForm.specialRequests" rows="3" :class="inputClass" class="border-border"></textarea></div>
          </div>
        </div>
        <button type="submit" class="w-full py-3 rounded-xl border-none cursor-pointer font-semibold bg-fulala-red text-white" :disabled="submitting">{{ submitting ? locale.t("reservations.submitting") : locale.t("reservations.submit") }}</button>
        <p class="text-center text-xs m-0 text-soy-brown/60">{{ locale.t("reservations.cancelPolicy") }}</p>
      </form>

      <!-- Space form -->
      <form v-else-if="activeTab === 'space'" class="rounded-2xl p-6 space-y-6 bg-surface" @submit.prevent="handleSpaceSubmit">
        <div class="rounded-lg p-4 bg-tiger-orange/50">
          <p class="font-medium m-0 text-soy-brown">{{ locale.t("reservations.spaceDesc") }}</p>
          <p class="text-sm mt-1 m-0 text-soy-brown/70">{{ locale.t("reservations.spaceCapacity") }}</p>
        </div>
        <div v-if="error" class="rounded-lg p-4 text-sm bg-fulala-red/10 text-red-600">{{ error }}</div>
        <div><label class="mb-1.5 block text-sm font-medium text-soy-brown">{{ locale.t("reservations.date") }}</label><input type="date" v-model="spaceDate" :min="today" :class="inputClass" class="border-border" required /></div>
        <div><label class="mb-1.5 block text-sm font-medium text-soy-brown">{{ locale.t("reservations.timeBlock") }}</label>
          <div v-if="loadingBlocks" class="animate-pulse h-10 rounded-lg bg-neutral-200" />
          <div v-else class="grid grid-cols-2 gap-3">
            <button v-for="block in spaceBlocks" :key="block.id" type="button" class="rounded-lg border-2 px-4 py-3 text-sm font-medium transition-colors"
              :class="selectedBlock === block.id ? 'border-fulala-red bg-fulala-red text-white' : block.available ? 'border-border bg-surface text-text cursor-pointer hover:border-fulala-red hover:bg-fulala-red/5' : 'border-neutral-200 bg-neutral-100 text-neutral-400 cursor-not-allowed'"
              :disabled="!block.available" @click="block.available && (selectedBlock = block.id)">
              {{ block.label }}
              <span v-if="!block.available" class="block text-xs mt-0.5">{{ locale.t("reservations.spaceBooked") }}</span>
            </button>
          </div>
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div><label class="mb-1.5 block text-sm font-medium text-soy-brown">{{ locale.t("reservations.eventType") }}</label>
            <select v-model="eventType" :class="inputClass" class="border-border" required>
              <option value="">{{ locale.t("reservations.selectEventType") }}</option>
              <option value="party">{{ locale.t("reservations.eventParty") }}</option>
              <option value="meeting">{{ locale.t("reservations.eventMeeting") }}</option>
              <option value="dinner">{{ locale.t("reservations.eventDinner") }}</option>
              <option value="workshop">{{ locale.t("reservations.eventWorkshop") }}</option>
              <option value="other">{{ locale.t("reservations.eventOther") }}</option>
            </select>
          </div>
          <div><label class="mb-1.5 block text-sm font-medium text-soy-brown">{{ locale.t("reservations.partySize") }}</label>
            <select v-model="spacePartySize" :class="inputClass" class="border-border">
              <option v-for="s in [5,10,15,20,25,30]" :key="s" :value="s">{{ s }} {{ locale.t("reservations.guests") }}</option>
            </select>
          </div>
        </div>
        <div class="border-t border-border pt-6">
          <h3 class="mb-4 font-medium text-soy-brown">{{ locale.t("reservations.contactInfo") }}</h3>
          <div class="space-y-4">
            <div><label class="mb-1.5 block text-sm font-medium text-soy-brown">{{ locale.t("reservations.name") }}</label><input v-model="spaceForm.guestName" :class="inputClass" class="border-border" required /></div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div><label class="mb-1.5 block text-sm font-medium text-soy-brown">{{ locale.t("reservations.phone") }}</label><input v-model="spaceForm.phone" placeholder="+420 XXX XXX XXX" :class="inputClass" class="border-border" required /></div>
              <div><label class="mb-1.5 block text-sm font-medium text-soy-brown">{{ locale.t("reservations.email") }}</label><input v-model="spaceForm.email" type="email" placeholder="you@example.com" :class="inputClass" class="border-border" /></div>
            </div>
            <div><label class="mb-1.5 block text-sm font-medium text-soy-brown">{{ locale.t("reservations.specialRequests") }}</label><textarea v-model="spaceForm.specialRequests" rows="3" :class="inputClass" class="border-border"></textarea></div>
          </div>
        </div>
        <button type="submit" class="w-full py-3 rounded-xl border-none cursor-pointer font-semibold bg-fulala-red text-white" :disabled="submitting">{{ submitting ? locale.t("reservations.submitting") : locale.t("reservations.submit") }}</button>
      </form>

      <!-- Manage -->
      <div v-else class="rounded-2xl p-6 space-y-6 bg-surface">
        <p class="text-sm m-0 text-soy-brown/70">{{ locale.t("reservations.manageDesc") }}</p>
        <div class="flex gap-3">
          <input v-model="lookupPhone" :placeholder="locale.t('reservations.managePhonePlaceholder')" :class="inputClass" class="border-border" />
          <button class="px-5 py-2 rounded-lg border-none cursor-pointer font-medium shrink-0 bg-fulala-red text-white" :disabled="lookingUp" @click="handleLookup">{{ locale.t("reservations.manageLookup") }}</button>
        </div>
        <div v-if="cancelSuccess" class="rounded-lg p-4 text-sm bg-green-50 text-green-700">{{ cancelSuccess }}</div>
        <div v-if="lookupResults !== null">
          <p v-if="lookupResults.length === 0" class="text-center py-8 text-soy-brown/60">{{ locale.t("reservations.manageNoResults") }}</p>
          <div v-else class="space-y-3">
            <h3 class="text-sm font-medium text-soy-brown">{{ locale.t("reservations.manageUpcoming") }}</h3>
            <div v-for="r in lookupResults" :key="r.id" class="rounded-lg border border-border p-4 flex items-start justify-between gap-4">
              <div class="flex-1">
                <div class="flex items-center gap-2 mb-1">
                  <span class="font-medium text-soy-brown">{{ r.reservationType === 'space' ? '🏠' : '🍽️' }} {{ formatDate(r.date) }}</span>
                  <span class="inline-block rounded-full px-2 py-0.5 text-xs font-medium" :class="statusColor(r.status)">{{ statusLabel(r.status) }}</span>
                </div>
                <p class="text-sm mt-1 m-0 text-soy-brown/70">{{ r.timeSlot }}{{ r.endTime ? ` – ${r.endTime}` : '' }} · {{ r.partySize }} {{ locale.t("reservations.guests") }}</p>
              </div>
              <button v-if="r.status !== 'cancelled'" class="px-3 py-1 rounded-lg border-none cursor-pointer text-sm font-medium shrink-0 bg-fulala-red/10 text-fulala-red" :disabled="cancellingId === r.id" @click="handleCancel(r.id)">{{ locale.t("reservations.manageCancelBtn") }}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>
