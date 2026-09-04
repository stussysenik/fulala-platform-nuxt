<script setup lang="ts">
// ============================================================================
// Admin preview — live multi-screen preview of every TV page. Pure UI: a theme
// toggle (portrait / valentine), a scale slider, and three iframes showing the
// TV routes. Faithful port of the reference /admin/preview. No data calls.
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

type Theme = 'portrait' | 'valentine'
const theme = ref<Theme>('portrait')
const _scale = ref(25)

const routes: Record<Theme, { dumplings: string; noodles: string; info: string }> = {
  portrait: { dumplings: '/tv/tv-dumplings', noodles: '/tv/tv-noodles', info: '/tv/tv-info' },
  valentine: {
    dumplings: '/tv/tv-dumplings-valentine',
    noodles: '/tv/tv-noodles-valentine',
    info: '/tv/tv-info-valentine',
  },
}
const _current = computed(() => routes[theme.value])
</script>

<template>
  <div class="preview-page p-6">
    <header class="flex items-start justify-between mb-6 gap-4 flex-wrap">
      <div>
        <h1 class="text-2xl font-bold m-0" style="color: #2C2C2C;">{{ locale.t("admin.previewTitle") }}</h1>
        <p class="text-sm mt-1" style="color: #6B6B6B;">{{ locale.t("admin.previewSubtitle") }}</p>
      </div>
      <div class="flex items-center gap-6">
        <div class="flex border rounded" style="border-color: #E8E8E4;">
          <button
            class="px-3 py-1.5 text-xs cursor-pointer border-none"
            :class="theme === 'portrait' ? 'text-white' : ''"
            :style="theme === 'portrait' ? 'background: #2C2C2C;' : 'background: #fff; color: #6B6B6B;'"
            @click="theme = 'portrait'"
          >{{ locale.t("admin.previewStandard") }}</button>
          <button
            class="px-3 py-1.5 text-xs cursor-pointer border-none"
            :class="theme === 'valentine' ? 'text-white' : ''"
            :style="theme === 'valentine' ? 'background: #2C2C2C;' : 'background: #fff; color: #6B6B6B;'"
            @click="theme = 'valentine'"
          >{{ locale.t("admin.previewValentine") }}</button>
        </div>
        <div class="flex items-center gap-2">
          <label class="text-xs whitespace-nowrap" style="color: #6B6B6B;">{{ locale.t("admin.previewScale") }}: {{ scale }}%</label>
          <input type="range" min="15" max="50" v-model.number="scale" class="w-24" style="accent-color: var(--color-fulala-red);" />
        </div>
      </div>
    </header>

    <div class="panels" :style="{ '--scale': scale / 100 }">
      <div class="panel" v-for="(route, key) in current" :key="key">
        <div class="panel-header">
          <h3 class="text-xs font-semibold m-0" style="color: #2C2C2C;">{{ locale.t(`admin.preview${key.charAt(0).toUpperCase() + key.slice(1)}`) }}</h3>
          <a :href="route" target="_blank" rel="noopener" class="no-underline flex items-center p-0.5" style="color: #6B6B6B;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"/>
            </svg>
          </a>
        </div>
        <div class="iframe-wrap">
          <iframe :src="route" :title="key" sandbox="allow-scripts allow-same-origin"></iframe>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.panels { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
@media (max-width: 1200px) { .panels { grid-template-columns: 1fr 1fr; } }
@media (max-width: 768px) { .panels { grid-template-columns: 1fr; } }
.panel { background: #fff; border: 1px solid #E8E8E4; border-radius: 0.5rem; overflow: hidden; }
.panel-header { display: flex; justify-content: space-between; align-items: center; padding: 0.5rem 0.75rem; border-bottom: 1px solid #E8E8E4; background: #FAFAF8; }
.iframe-wrap { width: 100%; height: 0; padding-bottom: 178%; position: relative; overflow: hidden; background: #f5f5f5; }
.iframe-wrap iframe { position: absolute; top: 0; left: 0; width: calc(100% / var(--scale)); height: calc(100% / var(--scale)); transform: scale(var(--scale)); transform-origin: top left; border: none; }
</style>
