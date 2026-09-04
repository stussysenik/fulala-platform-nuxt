<script setup lang="ts">
// ============================================================================
// Admin displays compose — edit the section composition for a TV screen.
// Faithful port of the reference admin/displays/compose/[slug]. Sections are
// menu-category blocks; reorder/remove/add. Persists to display_sections.
// ============================================================================
import { useAuth } from '~/composables/useAuth.ts'
import { useLocale } from '~/composables/useLocale.ts'

definePageMeta({ layout: 'admin' })
const auth = useAuth()
const _locale = useLocale()
const router = useRouter()
const route = useRoute()
const slug = route.params.slug as string

onMounted(async () => {
  await auth.fetchMe()
  if (!auth.isAuthenticated.value) router.push('/admin/login')
})

interface Section {
  id: string
  slug: string
  sortOrder: number
  config: Record<string, unknown>
}
interface Screen {
  title: string
  subtitle: string | null
}

const { data: screenData } = await useFetch<Screen>(`/api/tv/${slug}`)
const { data, refresh } = await useFetch<Section[]>(`/api/admin/displays/${slug}/sections`)
const sections = computed(() => data.value ?? [])

const _CAT_OPTIONS = [
  'steamed-dumplings',
  'noodle-soups',
  'extras',
  'drinks',
  'baos-buns',
  'rice',
  'wontons',
]

function _addSection() {
  const cfg = { type: 'menu-category', title: 'New section', category: 'steamed-dumplings' }
  const newSec: Section = {
    id: crypto.randomUUID(),
    slug,
    sortOrder: sections.value.length + 1,
    config: cfg,
  }
  save([...sections.value, newSec])
}

function _removeSection(id: string) {
  save(sections.value.filter(s => s.id !== id))
}

function _updateConfig(id: string, config: Record<string, unknown>) {
  save(sections.value.map(s => (s.id === id ? { ...s, config } : s)))
}

async function save(list: Section[]) {
  await $fetch(`/api/admin/displays/${slug}/sections`, { method: 'PUT', body: list })
  await refresh()
}
</script>

<template>
  <div class="p-6">
    <div class="flex items-center justify-between mb-6">
      <div>
        <h2 class="text-lg font-semibold m-0" style="color: #2C2C2C;">Compose — {{ screenData?.title ?? slug }}</h2>
        <p class="text-sm mt-1 m-0" style="color: #6B6B6B;">/{{ slug }} · arrange the sections shown on this screen</p>
      </div>
      <button class="px-4 py-2 rounded-lg border-none cursor-pointer text-sm font-semibold" style="background: var(--color-fulala-red); color: #fff;" @click="addSection">+ Add section</button>
    </div>

    <div class="space-y-3">
      <div v-for="(s, i) in sections" :key="s.id" class="rounded-xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center" style="background: #fff; border: 1px solid #E8E8E4;">
        <span class="text-xs font-mono w-6 text-center" style="color: #9ca3af;">{{ i + 1 }}</span>
        <div class="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold mb-1" style="color: #2C2C2C;">Title</label>
            <input :value="s.config.title as string" class="w-full px-3 py-2 rounded-lg text-sm" style="border: 1px solid #E8E8E4; background: #fff;" @input="updateConfig(s.id, { ...s.config, title: ($event.target as HTMLInputElement).value })" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1" style="color: #2C2C2C;">Category</label>
            <select :value="s.config.category as string" class="w-full px-3 py-2 rounded-lg text-sm" style="border: 1px solid #E8E8E4; background: #fff;" @change="updateConfig(s.id, { ...s.config, category: ($event.target as HTMLSelectElement).value })">
              <option v-for="c in CAT_OPTIONS" :key="c" :value="c">{{ c }}</option>
            </select>
          </div>
        </div>
        <div class="flex gap-1.5">
          <button class="px-2 py-1 rounded border-none cursor-pointer text-xs" style="background: #FAFAF8; color: #525252;" :disabled="i === 0" @click="save([sections[i - 1], s, ...sections.slice(i + 1)])">↑</button>
          <button class="px-2 py-1 rounded border-none cursor-pointer text-xs" style="background: #FAFAF8; color: #525252;" :disabled="i === sections.length - 1" @click="save([...sections.slice(0, i), sections[i + 1], s])">↓</button>
          <button class="px-2 py-1 rounded border-none cursor-pointer text-xs" style="background: rgba(220,38,38,0.1); color: #dc2626;" @click="removeSection(s.id)">✕</button>
        </div>
      </div>
    </div>

    <p v-if="sections.length === 0" class="text-sm text-center py-8" style="color: #6B6B6B;">No sections yet — add one to show menu items on this screen.</p>
  </div>
</template>
