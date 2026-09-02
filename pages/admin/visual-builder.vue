<script setup lang="ts">
// ============================================================================
// Visual Builder — the storefront design studio, Prismic-style. Every screen
// the restaurant can display is on ONE dashboard: grouped by season, live
// preview thumbnails, one-click on/off toggles, jump into the canvas editor.
// No deployment — toggle a screen off and the TV shows standby in seconds.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";
import CanvasRenderer from "~/components/canvas/CanvasRenderer.vue";
import CanvasEditor from "~/components/canvas/CanvasEditor.vue";
import { menuDataSourceFromCategories, type LiveMenuCategory } from "~/utils/canvas/data.ts";
import { TEMPLATES } from "~/utils/canvas/templates.ts";
import { defaultDoc, type CanvasDoc } from "~/utils/canvas/document.ts";

definePageMeta({ layout: "admin" });

const auth = useAuth();
const locale = useLocale();
const router = useRouter();

onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value) router.push("/admin/login");
});

// --- Types -----------------------------------------------------------------
interface Screen {
  slug: string; title: string; subtitle: string | null; defaultCategory: string | null;
  isTvScreen: boolean; archived: boolean; season: string | null; createdAt: number;
  displayActive: boolean; hasCanvas: boolean; published: boolean;
}

// --- Season metadata -------------------------------------------------------
// Drives the grouped sections. Order = display order on the page.
const SEASONS: Array<{ id: string; label: string; icon: string; blurb: string }> = [
  { id: "evergreen", label: "Always On", icon: "●", blurb: "Core screens — the everyday menu boards" },
  { id: "valentines", label: "Valentine's", icon: "♥", blurb: "Limited-run seasonal campaign" },
  { id: "easter", label: "Easter", icon: "✿", blurb: "Spring specials" },
  { id: "summer", label: "Summer", icon: "☀", blurb: "Warm-weather menu" },
  { id: "winter", label: "Winter", icon: "❄", blurb: "Holiday & cold-weather menu" },
];

// --- Data ------------------------------------------------------------------
const { data: screensResp, refresh: refreshScreens } = await useFetch<{ screens: Screen[] }>("/api/admin/displays/states");
const screens = computed(() => screensResp.value?.screens ?? []);
const menuRows = ref<LiveMenuCategory[]>([]);
const { data: menuData } = await useFetch<LiveMenuCategory[]>("/api/menu");
if (menuData.value) menuRows.value = menuData.value;

const dataSource = computed(() => menuDataSourceFromCategories(menuRows.value, (n) => `${n} Kč`));

// Group screens by season
const groupedScreens = computed(() => {
  const groups: Array<{ season: typeof SEASONS[number]; screens: Screen[] }> = [];
  for (const season of SEASONS) {
    const items = screens.value.filter((s) => (s.season ?? "evergreen") === season.id && !s.archived);
    if (items.length > 0) groups.push({ season, screens: items });
  }
  return groups;
});

// --- Canvas docs (for live thumbnails) -------------------------------------
const canvasDocs = ref<Record<string, CanvasDoc | null>>({});
const loadingDocs = ref<Record<string, boolean>>({});

async function loadCanvasDoc(slug: string) {
  loadingDocs.value[slug] = true;
  try {
    const res = await $fetch<{ doc: CanvasDoc | null }>(`/api/canvas/${slug}`);
    canvasDocs.value[slug] = res.doc ?? defaultDoc(slug, "tv-portrait");
  } catch {
    canvasDocs.value[slug] = defaultDoc(slug, "tv-portrait");
  } finally {
    loadingDocs.value[slug] = false;
  }
}

// Load canvas docs for all screens with canvases on mount
onMounted(async () => {
  const withCanvas = screens.value.filter((s) => s.hasCanvas);
  for (const s of withCanvas) {
    await loadCanvasDoc(s.slug);
  }
});

// --- Toggle display on/off -------------------------------------------------
const toggling = ref<Record<string, boolean>>({});

async function toggleDisplay(screen: Screen) {
  toggling.value[screen.slug] = true;
  const newActive = !screen.displayActive;
  try {
    await $fetch("/api/admin/displays/toggle", {
      method: "POST",
      body: { slug: screen.slug, active: newActive },
    });
    await refreshScreens();
  } finally {
    toggling.value[screen.slug] = false;
  }
}

// --- Editor ----------------------------------------------------------------
const editing = ref<string | null>(null);
const editDoc = ref<CanvasDoc | null>(null);
const saveStatus = ref<"idle" | "saving" | "saved" | "error">("idle");

function startEdit(screen: Screen) {
  editing.value = screen.slug;
  editDoc.value = canvasDocs.value[screen.slug] ?? defaultDoc(screen.slug, "tv-portrait");
}

function closeEdit() {
  editing.value = null;
  editDoc.value = null;
  saveStatus.value = "idle";
}

async function saveCanvas() {
  if (!editDoc.value) return;
  saveStatus.value = "saving";
  try {
    await $fetch(`/api/canvas/${editDoc.value.slug}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ doc: editDoc.value }),
    });
    saveStatus.value = "saved";
    setTimeout(() => { saveStatus.value = "idle"; }, 2000);
  } catch {
    saveStatus.value = "error";
  }
}

async function publishCanvas() {
  if (!editDoc.value) return;
  saveStatus.value = "saving";
  try {
    await $fetch(`/api/canvas/${editDoc.value.slug}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ doc: editDoc.value }),
    });
    await $fetch(`/api/canvas/${editDoc.value.slug}/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ publish: true }),
    });
    saveStatus.value = "saved";
    await refreshScreens();
    setTimeout(() => { saveStatus.value = "idle"; }, 2000);
  } catch {
    saveStatus.value = "error";
  }
}

async function unpublish(slug: string) {
  await $fetch(`/api/canvas/${slug}/publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ publish: false }),
  });
  await refreshScreens();
}

function applyTemplate(templateId: string) {
  const t = TEMPLATES.find((x) => x.id === templateId);
  if (!t || !editing.value || !editDoc.value) return;
  editDoc.value = t.build(editing.value);
  editDoc.value.slug = editing.value;
}

// --- Create new screen -----------------------------------------------------
const showNewScreen = ref(false);
const newSlug = ref("");
const newTitle = ref("");
const newSubtitle = ref("");
const newCategory = ref("");
const newSeason = ref("evergreen");
const slugValid = computed(() => /^tv-[a-z0-9-]+$/.test(newSlug.value));

const categories = ["steamed-dumplings", "noodle-soups", "extras", "drinks", "baos-buns", "rice", "wontons"];

async function createScreen() {
  if (!slugValid.value || !newTitle.value.trim()) return;
  await $fetch("/api/admin/displays", {
    method: "POST",
    body: {
      slug: newSlug.value,
      title: newTitle.value.trim(),
      subtitle: newSubtitle.value.trim() || null,
      defaultCategory: newCategory.value || null,
      season: newSeason.value,
    },
  });
  showNewScreen.value = false;
  newSlug.value = ""; newTitle.value = ""; newSubtitle.value = ""; newCategory.value = ""; newSeason.value = "evergreen";
  await refreshScreens();
}

// --- Stats -----------------------------------------------------------------
const stats = computed(() => {
  const active = screens.value.filter((s) => !s.archived);
  return {
    total: active.length,
    on: active.filter((s) => s.displayActive).length,
    off: active.filter((s) => !s.displayActive).length,
    published: active.filter((s) => s.published).length,
  };
});
</script>

<template>
  <div class="vb-shell">
    <!-- ============================================================ -->
    <!-- DASHBOARD VIEW — all screens, grouped by season               -->
    <!-- ============================================================ -->
    <div v-if="!editing" class="vb-dashboard">
      <!-- Header -->
      <header class="vb-header">
        <div class="vb-header-left">
          <h2 class="vb-title">Visual Builder</h2>
          <p class="vb-subtitle">Every screen your guests see — design, toggle, publish. No deployment.</p>
        </div>
        <div class="vb-header-right">
          <div class="vb-stats">
            <span class="vb-stat"><b>{{ stats.on }}</b> on</span>
            <span class="vb-stat"><b>{{ stats.off }}</b> off</span>
            <span class="vb-stat"><b>{{ stats.published }}</b> live</span>
          </div>
          <button class="vb-new-btn" @click="showNewScreen = !showNewScreen">
            {{ showNewScreen ? "Cancel" : "+ New Screen" }}
          </button>
        </div>
      </header>

      <!-- New screen form -->
      <div v-if="showNewScreen" class="vb-new-form">
        <input v-model="newSlug" placeholder="tv-specials" :class="{ invalid: newSlug.length > 0 && !slugValid }" />
        <input v-model="newTitle" placeholder="Title (e.g. Specials)" />
        <input v-model="newSubtitle" placeholder="Subtitle (optional)" />
        <select v-model="newCategory">
          <option value="">No category (info screen)</option>
          <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
        </select>
        <select v-model="newSeason">
          <option v-for="s in SEASONS" :key="s.id" :value="s.id">{{ s.label }}</option>
        </select>
        <button :disabled="!slugValid || !newTitle.trim()" @click="createScreen">Create</button>
      </div>

      <!-- Season groups -->
      <div v-for="group in groupedScreens" :key="group.season.id" class="vb-season-group">
        <div class="vb-season-header">
          <span class="vb-season-icon">{{ group.season.icon }}</span>
          <div>
            <h3 class="vb-season-label">{{ group.season.label }}</h3>
            <p class="vb-season-blurb">{{ group.season.blurb }}</p>
          </div>
          <span class="vb-season-count">{{ group.screens.length }} screen{{ group.screens.length > 1 ? "s" : "" }}</span>
        </div>

        <div class="vb-grid">
          <div
            v-for="screen in group.screens"
            :key="screen.slug"
            class="vb-card"
            :class="{ 'is-off': !screen.displayActive, 'is-published': screen.published }"
          >
            <!-- Live preview thumbnail -->
            <div class="vb-card-preview" @click="startEdit(screen)">
              <div v-if="loadingDocs[screen.slug]" class="vb-card-loading" />
              <CanvasRenderer
                v-else-if="canvasDocs[screen.slug]"
                :doc="canvasDocs[screen.slug]!"
                :data="dataSource"
                :guides="false"
              />
              <div v-else class="vb-card-no-canvas">
                <span class="vb-no-canvas-icon">+</span>
                <span>No canvas yet</span>
              </div>
              <!-- Published badge -->
              <div v-if="screen.published" class="vb-published-badge">LIVE</div>
            </div>

            <!-- Card info -->
            <div class="vb-card-info">
              <div class="vb-card-text">
                <h4 class="vb-card-title">{{ screen.title }}</h4>
                <p class="vb-card-subtitle">{{ screen.subtitle || "—" }}</p>
                <code class="vb-card-slug">/{{ screen.slug }}</code>
              </div>

              <!-- Actions -->
              <div class="vb-card-actions">
                <button class="vb-action-btn" title="Edit canvas" @click="startEdit(screen)">
                  ✎
                </button>
                <a :href="`/${screen.slug}`" target="_blank" class="vb-action-btn" title="Open on TV">
                  ↗
                </a>
                <button
                  class="vb-toggle"
                  :class="{ active: screen.displayActive }"
                  :disabled="toggling[screen.slug]"
                  :title="screen.displayActive ? 'Click to turn off' : 'Click to turn on'"
                  @click="toggleDisplay(screen)"
                >
                  <span class="vb-toggle-dot" />
                  {{ screen.displayActive ? "ON" : "OFF" }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Empty state -->
      <div v-if="groupedScreens.length === 0" class="vb-empty">
        <div class="vb-empty-icon">🎨</div>
        <h3>No screens yet</h3>
        <p>Create your first TV screen to get started.</p>
      </div>
    </div>

    <!-- ============================================================ -->
    <!-- EDITOR VIEW — single-screen canvas editor                     -->
    <!-- ============================================================ -->
    <div v-else class="vb-editor">
      <div class="vb-editor-toolbar">
        <button class="vb-back-btn" @click="closeEdit">← Dashboard</button>
        <span class="vb-editor-slug">{{ editing }}</span>
        <span class="vb-status-pill" :class="`status-${saveStatus}`">
          {{ saveStatus === "idle" ? "Ready" : saveStatus === "saving" ? "Saving…" : saveStatus === "saved" ? "✓ Saved" : "✕ Error" }}
        </span>
        <div class="vb-toolbar-spacer" />
        <!-- Template picker -->
        <select class="vb-template-select" @change="applyTemplate(($event.target as HTMLSelectElement).value); ($event.target as HTMLSelectElement).value = ''">
          <option value="">Start from template…</option>
          <option v-for="t in TEMPLATES" :key="t.id" :value="t.id">{{ t.label }}</option>
        </select>
        <button class="vb-btn vb-btn-ghost" @click="unpublish(editing)">Unpublish</button>
      </div>
      <div class="vb-editor-canvas">
        <CanvasEditor
          v-if="editDoc"
          v-model:doc="editDoc"
          :data="dataSource"
          :on-save="saveCanvas"
          :on-publish="publishCanvas"
          save-label="Draft saved"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ── Shell ── */
.vb-shell {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 3.5rem);
  min-height: 0;
  overflow: hidden;
}

/* ── Dashboard ── */
.vb-dashboard {
  flex: 1;
  overflow-y: auto;
  padding: 1.25rem 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

/* ── Header ── */
.vb-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}
.vb-title { font-size: 1.15rem; font-weight: 700; color: #2C2C2C; margin: 0; }
.vb-subtitle { font-size: 0.78rem; color: #6B6B6B; margin: 0.15rem 0 0; }
.vb-header-right { display: flex; align-items: center; gap: 1rem; }
.vb-stats { display: flex; gap: 0.75rem; font-size: 0.75rem; color: #6B6B6B; }
.vb-stats b { color: #2C2C2C; font-weight: 700; }

.vb-new-btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 8px;
  background: var(--color-fulala-red, #E83636);
  color: #fff;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: filter 0.15s;
  white-space: nowrap;
}
.vb-new-btn:hover { filter: brightness(1.1); }

/* ── New screen form ── */
.vb-new-form {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 1rem;
  background: #fff;
  border: 1px solid #E8E8E4;
  border-radius: 10px;
}
.vb-new-form input, .vb-new-form select {
  padding: 0.5rem;
  border: 1px solid #E8E8E4;
  border-radius: 6px;
  font-size: 0.8rem;
  background: #fff;
}
.vb-new-form input:focus, .vb-new-form select:focus { outline: none; border-color: var(--color-fulala-red, #E83636); }
.vb-new-form input.invalid { border-color: #dc2626; }
.vb-new-form button {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 6px;
  background: #2C2C2C;
  color: #fff;
  font-weight: 600;
  font-size: 0.8rem;
  cursor: pointer;
}
.vb-new-form button:disabled { opacity: 0.4; cursor: not-allowed; }

/* ── Season group ── */
.vb-season-group {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.vb-season-header {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding-bottom: 0.4rem;
  border-bottom: 1px solid #E8E8E4;
}
.vb-season-icon { font-size: 1.1rem; }
.vb-season-label { font-size: 0.9rem; font-weight: 700; color: #2C2C2C; margin: 0; }
.vb-season-blurb { font-size: 0.7rem; color: #9ca3af; margin: 0; }
.vb-season-count {
  margin-left: auto;
  font-size: 0.7rem;
  color: #9ca3af;
  background: #F5F5F2;
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
}

/* ── Grid ── */
.vb-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1rem;
}

/* ── Card ── */
.vb-card {
  background: #fff;
  border: 1px solid #E8E8E4;
  border-radius: 10px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: box-shadow 0.2s, border-color 0.2s;
}
.vb-card:hover {
  box-shadow: 0 4px 16px -4px rgba(0,0,0,0.08);
  border-color: #d4d4d0;
}
.vb-card.is-off { opacity: 0.6; }
.vb-card.is-published { border-color: rgba(22,163,74,0.3); }

/* Preview thumbnail */
.vb-card-preview {
  position: relative;
  aspect-ratio: 16 / 9;
  background: #f8f6f0;
  overflow: hidden;
  cursor: pointer;
}
.vb-card-preview :deep(> *) {
  transform: scale(0.4);
  transform-origin: top left;
  width: 250%;
  height: 250%;
}
.vb-card-loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9ca3af;
  font-size: 0.75rem;
}
.vb-card-no-canvas {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  color: #9ca3af;
  font-size: 0.75rem;
}
.vb-no-canvas-icon {
  font-size: 1.5rem;
  color: #d4d4d0;
}
.vb-published-badge {
  position: absolute;
  top: 6px;
  right: 6px;
  padding: 2px 8px;
  border-radius: 4px;
  background: #16a34a;
  color: #fff;
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.05em;
}

/* Card info */
.vb-card-info {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 0.6rem 0.75rem;
  gap: 0.5rem;
}
.vb-card-text { min-width: 0; }
.vb-card-title { font-size: 0.85rem; font-weight: 600; color: #2C2C2C; margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vb-card-subtitle { font-size: 0.7rem; color: #9ca3af; margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vb-card-slug { font-size: 0.65rem; color: #9ca3af; font-family: monospace; }

/* Card actions */
.vb-card-actions { display: flex; align-items: center; gap: 0.3rem; flex-shrink: 0; }
.vb-action-btn {
  width: 28px; height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #E8E8E4;
  border-radius: 6px;
  background: #fff;
  color: #525252;
  font-size: 0.8rem;
  cursor: pointer;
  text-decoration: none;
  transition: all 0.1s;
}
.vb-action-btn:hover { border-color: var(--color-fulala-red, #E83636); color: var(--color-fulala-red, #E83636); }

/* Toggle switch */
.vb-toggle {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.25rem 0.5rem;
  border: 1px solid #E8E8E4;
  border-radius: 999px;
  background: #fff;
  font-size: 0.65rem;
  font-weight: 700;
  color: #9ca3af;
  cursor: pointer;
  transition: all 0.15s;
}
.vb-toggle:disabled { opacity: 0.5; cursor: wait; }
.vb-toggle-dot {
  width: 6px; height: 6px;
  border-radius: 50%;
  background: #d4d4d0;
}
.vb-toggle.active {
  border-color: rgba(22,163,74,0.3);
  color: #16a34a;
  background: rgba(22,163,74,0.06);
}
.vb-toggle.active .vb-toggle-dot { background: #16a34a; }

/* ── Empty state ── */
.vb-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  color: #6B6B6B;
  text-align: center;
  padding: 3rem;
}
.vb-empty-icon { font-size: 3rem; }
.vb-empty h3 { font-size: 1.1rem; color: #2C2C2C; margin: 0; }
.vb-empty p { font-size: 0.85rem; margin: 0; }

/* ── Editor view ── */
.vb-editor {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.vb-editor-toolbar {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem 1rem;
  border-bottom: 1px solid #E8E8E4;
  background: #fff;
  flex-shrink: 0;
}
.vb-back-btn {
  border: 1px solid #E8E8E4;
  background: #fff;
  border-radius: 6px;
  padding: 0.35rem 0.7rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: #525252;
  cursor: pointer;
}
.vb-back-btn:hover { border-color: var(--color-fulala-red, #E83636); color: var(--color-fulala-red, #E83636); }
.vb-editor-slug { font-weight: 700; font-size: 0.85rem; color: #2C2C2C; font-family: monospace; }
.vb-toolbar-spacer { flex: 1; }

.vb-status-pill {
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 600;
}
.vb-status-pill.status-idle { background: #FAFAF8; color: #6B6B6B; }
.vb-status-pill.status-saving { background: rgba(37,99,235,0.1); color: #2563eb; }
.vb-status-pill.status-saved { background: rgba(22,163,74,0.1); color: #16a34a; }
.vb-status-pill.status-error { background: rgba(220,38,38,0.1); color: #dc2626; }

.vb-template-select {
  border: 1px solid #E8E8E4;
  border-radius: 6px;
  padding: 0.35rem 0.5rem;
  font-size: 0.75rem;
  background: #fff;
}

.vb-btn {
  padding: 0.4rem 0.8rem;
  border-radius: 6px;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.vb-btn-primary { background: var(--color-fulala-red, #E83636); color: #fff; border: none; }
.vb-btn-primary:hover { filter: brightness(1.1); }
.vb-btn-secondary { background: #fff; color: #2C2C2C; border: 1px solid #E8E8E4; }
.vb-btn-secondary:hover { background: #FAFAF8; }
.vb-btn-ghost { background: transparent; color: #525252; border: 1px solid #E8E8E4; }
.vb-btn-ghost:hover { border-color: var(--color-fulala-red, #E83636); color: var(--color-fulala-red, #E83636); }
.vb-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.vb-editor-canvas {
  flex: 1;
  min-height: 0;
  background: #ece9e2;
  overflow: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}
.vb-editor-canvas :deep(> *) {
  max-width: 100%;
  max-height: 100%;
}
</style>
