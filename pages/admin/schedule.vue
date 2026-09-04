<script setup lang="ts">
// ============================================================================
// Admin schedule — active week + date range for the menu. Faithful port of the
// reference /admin/schedule. Wires to /api/settings/schedule.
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

interface Schedule {
  weekNumber: number
  monthLabel: string
  year: number
  startDate: string
  endDate: string
}
const { data: schedule, refresh } = await useFetch<Schedule>('/api/settings/schedule')

const form = ref({ ...schedule.value! })
watch(
  schedule,
  s => {
    if (s) form.value = { ...s }
  },
  { immediate: true },
)

const saved = ref(false)
async function _save() {
  await $fetch('/api/settings/schedule', { method: 'PUT', body: form.value })
  await refresh()
  saved.value = true
  setTimeout(() => (saved.value = false), 2000)
}
</script>

<template>
  <div class="p-6" style="max-width: 600px;">
    <header class="mb-6">
      <h1 class="text-2xl font-bold m-0" style="color: #2C2C2C;">{{ locale.t("admin.schedTitle") }}</h1>
      <p class="text-sm mt-1" style="color: #6B6B6B;">{{ locale.t("admin.schedSubtitle") }}</p>
    </header>

    <form class="p-6 rounded-xl" style="background: #fff; border: 1px solid #E8E8E4;" @submit.prevent="save">
      <div class="flex gap-3 flex-wrap">
        <div class="flex-1" style="min-width: 120px;">
          <label class="block text-xs font-medium mb-1" style="color: #2C2C2C;">{{ locale.t("admin.schedWeekNumber") }}</label>
          <input v-model.number="form.weekNumber" type="number" min="1" max="53" class="w-full" />
        </div>
        <div class="flex-1" style="min-width: 120px;">
          <label class="block text-xs font-medium mb-1" style="color: #2C2C2C;">{{ locale.t("admin.schedMonth") }}</label>
          <input v-model="form.monthLabel" type="text" class="w-full" />
        </div>
        <div class="flex-1" style="min-width: 120px;">
          <label class="block text-xs font-medium mb-1" style="color: #2C2C2C;">{{ locale.t("admin.schedYear") }}</label>
          <input v-model.number="form.year" type="number" min="2024" max="2030" class="w-full" />
        </div>
      </div>
      <div class="flex gap-3 flex-wrap mt-3">
        <div class="flex-1" style="min-width: 120px;">
          <label class="block text-xs font-medium mb-1" style="color: #2C2C2C;">{{ locale.t("admin.schedStartDate") }}</label>
          <input v-model="form.startDate" type="date" class="w-full" />
        </div>
        <div class="flex-1" style="min-width: 120px;">
          <label class="block text-xs font-medium mb-1" style="color: #2C2C2C;">{{ locale.t("admin.schedEndDate") }}</label>
          <input v-model="form.endDate" type="date" class="w-full" />
        </div>
      </div>
      <p class="p-3 rounded text-sm font-medium text-center mt-4 mb-4" style="background: #FAFAF8; color: #2C2C2C;">
        {{ locale.t("admin.schedWeekPrefix") }}{{ form.weekNumber }} — {{ form.monthLabel }} {{ form.year }} ({{ form.startDate }} – {{ form.endDate }})
      </p>
      <button type="submit" class="w-full px-4 py-2 rounded text-sm font-medium text-white cursor-pointer border-none" style="background: #2C2C2C;">
        {{ saved ? locale.t("admin.schedSaved") : locale.t("admin.schedSave") }}
      </button>
    </form>
  </div>
</template>

<style scoped>
input {
  padding: 0.5rem 0.625rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.375rem;
  font-size: 0.875rem;
  font-family: inherit;
  color: #2C2C2C;
  box-sizing: border-box;
}
input:focus { outline: none; border-color: var(--color-fulala-red); box-shadow: 0 0 0 2px rgba(232, 54, 54, 0.1); }
</style>
