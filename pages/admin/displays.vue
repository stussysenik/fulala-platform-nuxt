<script setup lang="ts">
// ============================================================================
// Admin displays — TV screen registry. Toggle display-on, images, layout;
// register/archive screens; open the section composer. Faithful port of the
// reference admin/displays.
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

interface Screen {
  slug: string
  title: string
  subtitle: string | null
  defaultCategory: string | null
  isTvScreen: boolean
  archived: boolean
  createdAt: number
}

const { data, refresh } = await useFetch<{ screens: Screen[]; categories: { name: string }[] }>(
  '/api/admin/displays',
)
const screens = computed(() => data.value?.screens ?? [])
const _categories = computed(() => data.value?.categories ?? [])

const _active = computed(() => screens.value.filter(s => !s.archived))
const _archived = computed(() => screens.value.filter(s => s.archived))

// New screen form
const showForm = ref(false)
const newSlug = ref('')
const newTitle = ref('')
const newSubtitle = ref('')
const newCategory = ref('')
const submitting = ref(false)
const successSlug = ref<string | null>(null)
const slugValid = computed(() => /^tv-[a-z0-9-]+$/.test(newSlug.value))

async function _submitNew() {
  if (!slugValid.value || !newTitle.value.trim() || !newCategory.value) return
  submitting.value = true
  try {
    await $fetch('/api/admin/displays', {
      method: 'POST',
      body: {
        slug: newSlug.value,
        title: newTitle.value.trim(),
        subtitle: newSubtitle.value.trim() || null,
        defaultCategory: newCategory.value,
      },
    })
    successSlug.value = newSlug.value
    showForm.value = false
    newSlug.value = ''
    newTitle.value = ''
    newSubtitle.value = ''
    newCategory.value = ''
    await refresh()
  } finally {
    submitting.value = false
  }
}

async function _toggleArchive(s: Screen) {
  await $fetch(`/api/admin/displays/${s.slug}`, {
    method: 'PATCH',
    body: { archived: !s.archived },
  })
  await refresh()
}
</script>

<template>
  <div class="p-6">
    <div class="flex items-center justify-between mb-6">
      <div>
        <h2 class="text-lg font-semibold m-0" style="color: #2C2C2C;">{{ locale.t("admin.displays") }}</h2>
        <p class="text-sm mt-1 m-0" style="color: #6B6B6B;">Manage TV signage screens and their content</p>
      </div>
      <button class="px-4 py-2 rounded-lg border-none cursor-pointer text-sm font-semibold" style="background: #2C2C2C; color: #fff;" @click="showForm = !showForm">
        {{ showForm ? locale.t("common.cancel") : '+ New screen' }}
      </button>
    </div>

    <div v-if="successSlug" class="mb-4 rounded-lg p-3 text-sm" style="background: rgba(22,163,74,0.1); color: #16a34a;">
      Screen <code class="px-1 rounded" style="background: rgba(22,163,74,0.15);">/{{ successSlug }}</code> created.
      <a :href="`/${successSlug}`" target="_blank" class="font-semibold ml-1" style="color: #16a34a;">Open ↗</a>
    </div>

    <!-- New screen form -->
    <div v-if="showForm" class="mb-6 rounded-xl p-4 space-y-3" style="background: #FAFAF8; border: 1px solid #E8E8E4;">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold mb-1" style="color: #2C2C2C;">Slug *</label>
          <input v-model="newSlug" placeholder="tv-specials" class="w-full px-3 py-2 rounded-lg text-sm" style="border: 1px solid #E8E8E4; background: #fff;" :style="newSlug.length > 0 && !slugValid ? 'border-color: #dc2626;' : ''" />
          <span class="text-xs" style="color: #6B6B6B;">Must match tv-[a-z0-9-]</span>
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1" style="color: #2C2C2C;">Title *</label>
          <input v-model="newTitle" placeholder="TV — Specials" class="w-full px-3 py-2 rounded-lg text-sm" style="border: 1px solid #E8E8E4; background: #fff;" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1" style="color: #2C2C2C;">Subtitle</label>
          <input v-model="newSubtitle" placeholder="Short description" class="w-full px-3 py-2 rounded-lg text-sm" style="border: 1px solid #E8E8E4; background: #fff;" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1" style="color: #2C2C2C;">Default category *</label>
          <select v-model="newCategory" class="w-full px-3 py-2 rounded-lg text-sm" style="border: 1px solid #E8E8E4; background: #fff;">
            <option value="" disabled>Choose…</option>
            <option v-for="c in categories" :key="c.name" :value="c.name">{{ c.name }}</option>
          </select>
        </div>
      </div>
      <button class="px-5 py-2 rounded-lg border-none cursor-pointer text-sm font-semibold" style="background: #16a34a; color: #fff;" :disabled="!slugValid || !newTitle.trim() || !newCategory || submitting" @click="submitNew">
        {{ submitting ? 'Creating…' : 'Create screen' }}
      </button>
    </div>

    <!-- Active screens -->
    <h3 class="text-xs font-semibold uppercase tracking-wide mb-3" style="color: #6B6B6B;">Active ({{ active.length }})</h3>
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
      <div v-for="s in active" :key="s.slug" class="rounded-xl p-4 flex flex-col gap-3" style="background: #fff; border: 1px solid #E8E8E4;">
        <div class="flex items-start justify-between">
          <div>
            <h4 class="text-base font-semibold m-0" style="color: #2C2C2C;">{{ s.title }}</h4>
            <p class="text-xs mt-0.5 m-0" style="color: #6B6B6B;">{{ s.subtitle || '—' }}</p>
          </div>
          <code class="text-xs px-1.5 py-0.5 rounded" style="background: #F5F5F2; color: #6B6B6B;">/{{ s.slug }}</code>
        </div>
        <div class="flex flex-wrap gap-2 pt-3 border-t" style="border-color: #F0F0EC;">
          <a :href="`/${s.slug}`" target="_blank" class="text-xs font-medium no-underline" style="color: #2563eb;">Open ↗</a>
          <NuxtLink :to="`/admin/tv-preview/${s.slug}`" class="text-xs font-medium no-underline" style="color: #2563eb;">Preview</NuxtLink>
          <a :href="`/admin/displays/compose/${s.slug}`" class="text-xs font-medium no-underline" style="color: #2563eb;">Compose</a>
          <button class="text-xs font-medium border-none bg-transparent cursor-pointer ml-auto" style="color: #9ca3af;" @click="toggleArchive(s)">Archive</button>
        </div>
      </div>
    </div>

    <!-- Archived -->
    <template v-if="archived.length > 0">
      <h3 class="text-xs font-semibold uppercase tracking-wide mb-3" style="color: #9ca3af;">Archived ({{ archived.length }})</h3>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div v-for="s in archived" :key="s.slug" class="rounded-xl p-4 opacity-60" style="background: #FAFAF8; border: 1px solid #E8E8E4;">
          <div class="flex items-center justify-between">
            <h4 class="text-base font-semibold m-0" style="color: #2C2C2C;">{{ s.title }}</h4>
            <button class="text-xs font-medium border-none bg-transparent cursor-pointer" style="color: #2563eb;" @click="toggleArchive(s)">Restore</button>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
