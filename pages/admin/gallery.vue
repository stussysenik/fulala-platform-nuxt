<script setup lang="ts">
// ============================================================================
// Admin gallery — manage gallery images (add / remove / recategorize).
// Faithful port of the reference admin/gallery (shared GalleryPage surface).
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

interface GalleryImage {
  id: string
  title: string | null
  category: string
  url: string
  sortOrder: number
}

const { data, refresh } = await useFetch<{
  images: GalleryImage[]
  categories: { name: string }[]
}>('/api/gallery')
const images = computed(() => data.value?.images ?? [])
const _categories = computed(() => data.value?.categories ?? [])

const showForm = ref(false)
const newTitle = ref('')
const newCategory = ref('food')
const newUrl = ref('')

const _CAT_OPTIONS = ['food', 'interior', 'team', 'drinks']

async function _addImage() {
  if (!newUrl.value.trim()) return
  const body = {
    title: newTitle.value.trim() || null,
    category: newCategory.value,
    url: newUrl.value.trim(),
  }
  await $fetch('/api/admin/gallery', { method: 'POST', body })
  newTitle.value = ''
  newUrl.value = ''
  newCategory.value = 'food'
  showForm.value = false
  await refresh()
}

async function _removeImage(id: string) {
  if (!confirm('Remove this image?')) return
  await $fetch(`/api/admin/gallery/${id}`, { method: 'DELETE' })
  await refresh()
}

const _grouped = computed(() => {
  const map = new Map<string, GalleryImage[]>()
  for (const img of images.value) {
    const arr = map.get(img.category) ?? []
    arr.push(img)
    map.set(img.category, arr)
  }
  return map
})
</script>

<template>
  <div class="p-6">
    <div class="flex items-center justify-between mb-6">
      <h2 class="text-lg font-semibold m-0" style="color: #2C2C2C;">{{ locale.t("admin.gallery") }}</h2>
      <button class="px-4 py-2 rounded-lg border-none cursor-pointer text-sm font-semibold" style="background: var(--color-fulala-red); color: #fff;" @click="showForm = !showForm">
        {{ showForm ? locale.t("common.cancel") : '+ Add image' }}
      </button>
    </div>

    <!-- Add form -->
    <div v-if="showForm" class="mb-6 rounded-xl p-4" style="background: #FAFAF8; border: 1px solid #E8E8E4;">
      <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <input v-model="newTitle" placeholder="Title (optional)" class="px-3 py-2 rounded-lg text-sm" style="border: 1px solid #E8E8E4; background: #fff;" />
        <select v-model="newCategory" class="px-3 py-2 rounded-lg text-sm" style="border: 1px solid #E8E8E4; background: #fff;">
          <option v-for="c in CAT_OPTIONS" :key="c" :value="c">{{ c }}</option>
        </select>
        <input v-model="newUrl" placeholder="/food/image.webp" class="px-3 py-2 rounded-lg text-sm" style="border: 1px solid #E8E8E4; background: #fff;" />
        <button class="px-4 py-2 rounded-lg border-none cursor-pointer text-sm font-semibold" style="background: #16a34a; color: #fff;" @click="addImage">Add</button>
      </div>
    </div>

    <!-- Grouped grid -->
    <div v-for="[cat, items] in grouped" :key="cat" class="mb-6">
      <h3 class="text-sm font-semibold uppercase tracking-wide mb-3" style="color: #6B6B6B;">{{ cat }} ({{ items.length }})</h3>
      <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <div v-for="img in items" :key="img.id" class="relative group rounded-xl overflow-hidden" style="border: 1px solid #E8E8E4;">
          <img :src="img.url" :alt="img.title ?? ''" class="w-full h-24 object-cover" />
          <div class="p-2">
            <p class="text-xs truncate m-0" style="color: #2C2C2C;">{{ img.title ?? '—' }}</p>
          </div>
          <button class="absolute top-1 right-1 w-6 h-6 rounded-full border-none cursor-pointer text-xs opacity-0 group-hover:opacity-100 transition-opacity" style="background: var(--color-fulala-red); color: #fff;" @click="removeImage(img.id)">✕</button>
        </div>
      </div>
    </div>

    <p v-if="images.length === 0" class="text-sm text-center py-8" style="color: #6B6B6B;">No images yet</p>
  </div>
</template>
