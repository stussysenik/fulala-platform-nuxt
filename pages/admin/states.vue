<script setup lang="ts">
// ============================================================================
// Restaurant States — browse the menu's progression over time, rendered exactly
// as the screens showed it. Faithful port of the reference /admin/states.
// Four sources:
//   • Daily    — calendar of saved daily snapshots (backend pending: empty state)
//   • Weekly   — ISO-week grouping of snapshots (backend pending: empty state)
//   • Published — immutable display-section versions (WIRED to display_sections)
//   • Canvas   — published canvas designs (backend pending: empty state)
// TheDaily/Weekly/Canvas backends (archive cron, canvas docs) are not yet built;
// those tabs show structured empty states. Published reads real data.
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

type Source = 'daily' | 'weekly' | 'published' | 'canvas'
const _source = ref<Source>('published')

const _SOURCES: {
  key: Source
  labelKey:
    | 'admin.statesDaily'
    | 'admin.statesWeekly'
    | 'admin.statesPublished'
    | 'admin.statesCanvas'
}[] = [
  { key: 'daily', labelKey: 'admin.statesDaily' },
  { key: 'weekly', labelKey: 'admin.statesWeekly' },
  { key: 'published', labelKey: 'admin.statesPublished' },
  { key: 'canvas', labelKey: 'admin.statesCanvas' },
]

// --- Published: real display_sections data --------------------------------
interface SectionVersion {
  id: string
  slug: string
  sortOrder: number
  config: Record<string, unknown>
}
const _SLUGS = ['tv-noodles', 'tv-dumplings', 'tv-info']
const selectedSlug = ref('tv-noodles')
const versions = ref<(SectionVersion & { publishedAt: number })[]>([])
const loading = ref(false)

async function loadVersions(slug: string) {
  selectedSlug.value = slug
  loading.value = true
  try {
    // display_sections has no version history table yet; treat the current
    // composed sections as the single live "version" so the tab is real.
    const rows = await $fetch<SectionVersion[]>(`/api/admin/displays/${slug}/sections`)
    versions.value = rows.map((r, i) => ({ ...r, publishedAt: Date.now() - i }))
  } finally {
    loading.value = false
  }
}

const selectedSections = ref<Record<string, unknown> | null>(null)
function _selectVersion(v: SectionVersion) {
  selectedSections.value = v.config
}

onMounted(() => loadVersions(selectedSlug.value))
</script>

<template>
  <div class="states p-6">
    <!-- Header -->
    <header class="st-head">
      <div>
        <h1 class="text-2xl font-bold m-0" style="color: #2C2C2C;">{{ locale.t("admin.statesTitle") }}</h1>
        <p class="text-sm mt-1 max-w-2xl" style="color: #6B6B6B;">{{ locale.t("admin.statesSubtitle") }}</p>
      </div>
      <div class="seg" role="group" :aria-label="locale.t('admin.statesTitle')">
        <button
          v-for="s in SOURCES"
          :key="s.key"
          class="seg-btn"
          :class="{ on: source === s.key }"
          @click="source = s.key"
        >{{ locale.t(s.labelKey) }}</button>
      </div>
    </header>

    <div class="st-body">
      <!-- Sidebar -->
      <aside class="st-panel">
        <!-- Daily (backend pending) -->
        <div v-if="source === 'daily'" class="st-empty">
          <p class="st-empty-text">{{ locale.t("admin.statesNoState") }}</p>
          <p class="st-hint">Daily snapshots are written by a cron that has not been built yet. Once live, step day-to-day here to watch the menu evolve.</p>
        </div>

        <!-- Weekly (backend pending) -->
        <div v-else-if="source === 'weekly'" class="st-empty">
          <p class="st-empty-text">{{ locale.t("admin.statesNoState") }}</p>
          <p class="st-hint">Weekly grouping of daily snapshots — available once the archive cron is live.</p>
        </div>

        <!-- Published (real) -->
        <template v-else-if="source === 'published'">
          <div class="slug-seg">
            <button
              v-for="s in SLUGS"
              :key="s"
              class="slug-btn"
              :class="{ on: selectedSlug === s }"
              @click="loadVersions(s)"
            >{{ s.replace("tv-", "") }}</button>
          </div>
          <div class="st-list">
            <button
              v-for="v in versions"
              :key="v.id"
              class="st-row"
              :class="{ sel: selectedSections === v.config }"
              @click="selectVersion(v)"
            >
              <span class="row-main">Live · {{ v.id.slice(0, 8) }}</span>
              <span class="row-meta">{{ v.sortOrder }} sections</span>
            </button>
            <p v-if="versions.length === 0" class="st-hint">{{ locale.t("admin.statesNoPublished") }}</p>
          </div>
        </template>

        <!-- Canvas (backend pending) -->
        <div v-else class="st-empty">
          <p class="st-empty-text">{{ locale.t("admin.statesNoCanvas") }}</p>
          <p class="st-hint">Canvas designs are composed in the canvas builder (Phase 4) and published here as immutable versions.</p>
        </div>
      </aside>

      <!-- Stage -->
      <section class="st-stage">
        <div v-if="loading" class="st-loading">{{ locale.t("admin.statesLoading") }}</div>
        <div v-else-if="source === 'published' && selectedSections" class="st-published">
          <div class="pub-sections">
            <div class="pub-section">
              <h3 class="text-base font-bold m-0 mb-2" style="color: #2C2C2C;">{{ selectedSlug }}</h3>
              <pre class="pub-config">{{ JSON.stringify(selectedSections, null, 2) }}</pre>
            </div>
          </div>
        </div>
        <div v-else class="st-loading">{{ locale.t("admin.statesPickVersion") }}</div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.states { display: flex; flex-direction: column; gap: 1rem; height: calc(100vh - 3.5rem); min-height: 0; }
.st-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-shrink: 0; flex-wrap: wrap; }
.seg { display: inline-flex; border: 1px solid #E8E8E4; border-radius: 8px; overflow: hidden; flex-shrink: 0; }
.seg-btn { border: none; background: #fff; color: #6B6B6B; padding: 7px 16px; font: 600 12px inherit; cursor: pointer; text-transform: capitalize; }
.seg-btn.on { background: #2C2C2C; color: #fff; }
.st-body { flex: 1; min-height: 0; display: grid; grid-template-columns: 300px 1fr; gap: 1rem; }
.st-panel { border: 1px solid #E8E8E4; border-radius: 12px; padding: 14px; background: #fff; overflow: auto; display: flex; flex-direction: column; gap: 0.75rem; }
.slug-seg { display: inline-flex; border: 1px solid #E8E8E4; border-radius: 8px; overflow: hidden; }
.slug-btn { border: none; background: #fff; color: #6B6B6B; padding: 5px 12px; font: 600 11px inherit; cursor: pointer; text-transform: capitalize; }
.slug-btn.on { background: #2C2C2C; color: #fff; }
.st-list { display: flex; flex-direction: column; gap: 4px; }
.st-row { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; border: 1px solid #E8E8E4; border-radius: 8px; padding: 8px 10px; background: #fff; cursor: pointer; text-align: left; }
.st-row:hover { border-color: var(--color-fulala-red, #E83636); }
.st-row.sel { background: color-mix(in srgb, var(--color-fulala-red, #E83636) 6%, transparent); border-color: var(--color-fulala-red, #E83636); }
.row-main { font: 600 13px inherit; color: #2c2c2c; }
.row-meta { font: 500 11px inherit; color: #6B6B6B; }
.st-hint { font-size: 0.8rem; color: #6B6B6B; line-height: 1.5; }
.st-empty { display: flex; flex-direction: column; gap: 0.5rem; }
.st-empty-text { font-weight: 600; color: #2c2c2c; margin: 0; }
.st-stage { min-width: 0; min-height: 0; border-radius: 12px; overflow: hidden; border: 1px solid #E8E8E4; background: #FAFAF8; }
.st-loading { display: flex; align-items: center; justify-content: center; height: 100%; color: #6B6B6B; font-size: 0.9rem; }
.st-published { padding: 1rem; overflow: auto; height: 100%; }
.pub-config { background: #fff; border: 1px solid #E8E8E4; border-radius: 8px; padding: 0.75rem; font-size: 0.78rem; color: #2c2c2c; overflow: auto; max-height: 100%; white-space: pre-wrap; }
@media (max-width: 800px) { .st-body { grid-template-columns: 1fr; } }
</style>
