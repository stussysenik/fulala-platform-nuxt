<script setup lang="ts">
// ============================================================================
// Visual Builder — the storefront design studio. Pick a screen, compose a
// canvas design with the live editor, save drafts, and publish to the TV.
// This is the "showcase our storefront" surface: every visual state the
// restaurant can display is built and managed here.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";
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

// --- Screen list -----------------------------------------------------------
interface Screen { slug: string; title: string; subtitle: string | null; archived: boolean }
const { data: screens, refresh: refreshScreens } = await useFetch<{ screens: Screen[] }>("/api/admin/displays");
const selectedScreen = ref<string | null>(null);

// --- Canvas doc ------------------------------------------------------------
const doc = ref<CanvasDoc | null>(null);
const loading = ref(false);
const menuRows = ref<LiveMenuCategory[]>([]);
const { data: menuData } = await useFetch<LiveMenuCategory[]>("/api/menu");
if (menuData.value) menuRows.value = menuData.value;

const dataSource = computed(() => menuDataSourceFromCategories(menuRows.value, (n) => `${n} Kč`));

async function selectScreen(slug: string) {
  selectedScreen.value = slug;
  loading.value = true;
  try {
    const res = await $fetch<{ doc: CanvasDoc | null }>(`/api/canvas/${slug}`);
    doc.value = res.doc ?? defaultDoc(slug, "tv-portrait");
  } catch {
    doc.value = defaultDoc(slug, "tv-portrait");
  } finally {
    loading.value = false;
  }
}

function applyTemplate(templateId: string) {
  const t = TEMPLATES.find((x) => x.id === templateId);
  if (!t || !selectedScreen.value) return;
  doc.value = t.build(selectedScreen.value);
  if (doc.value) doc.value.slug = selectedScreen.value;
}

// --- Persistence -----------------------------------------------------------
const saveStatus = ref<"idle" | "saving" | "saved" | "error">("idle");

async function saveCanvas(d: CanvasDoc) {
  saveStatus.value = "saving";
  try {
    await $fetch(`/api/canvas/${d.slug}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doc: d }) });
    saveStatus.value = "saved";
    setTimeout(() => { saveStatus.value = "idle"; }, 2000);
  } catch {
    saveStatus.value = "error";
  }
}

async function publishCanvas(d: CanvasDoc) {
  saveStatus.value = "saving";
  try {
    await $fetch(`/api/canvas/${d.slug}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doc: d }) });
    await $fetch(`/api/canvas/${d.slug}/publish`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ publish: true }) });
    saveStatus.value = "saved";
    setTimeout(() => { saveStatus.value = "idle"; }, 2000);
  } catch {
    saveStatus.value = "error";
  }
}

async function unpublish(slug: string) {
  await $fetch(`/api/canvas/${slug}/publish`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ publish: false }) });
  await refreshScreens();
}

// --- Create new screen -----------------------------------------------------
const showNewScreen = ref(false);
const newSlug = ref("");
const newTitle = ref("");
const newSubtitle = ref("");
const newCategory = ref("");

const categories = ["steamed-dumplings", "noodle-soups", "extras", "drinks", "baos-buns", "rice", "wontons"];
const slugValid = computed(() => /^tv-[a-z0-9-]+$/.test(newSlug.value));

async function createScreen() {
  if (!slugValid.value || !newTitle.value.trim()) return;
  await $fetch("/api/admin/displays", {
    method: "POST",
    body: { slug: newSlug.value, title: newTitle.value.trim(), subtitle: newSubtitle.value.trim() || null, defaultCategory: newCategory.value || "steamed-dumplings" },
  });
  showNewScreen.value = false;
  newSlug.value = ""; newTitle.value = ""; newSubtitle.value = ""; newCategory.value = "";
  await refreshScreens();
  const lastSlug = screens.value?.screens?.[screens.value.screens.length - 1]?.slug ?? "";
  await selectScreen(lastSlug);
}

const activeScreens = computed(() => (screens.value?.screens ?? []).filter((s) => !s.archived));
</script>

<template>
  <div class="vb-layout">
    <!-- Screen picker sidebar -->
    <aside class="vb-sidebar">
      <div class="vb-sidebar-header">
        <h2 class="vb-sidebar-title">Visual Builder</h2>
        <p class="vb-sidebar-sub">Design every screen your guests see</p>
      </div>

      <button class="vb-new-btn" @click="showNewScreen = !showNewScreen">
        {{ showNewScreen ? "Cancel" : "+ New Screen" }}
      </button>

      <div v-if="showNewScreen" class="vb-new-form">
        <input v-model="newSlug" placeholder="tv-specials" :class="{ invalid: newSlug.length > 0 && !slugValid }" />
        <input v-model="newTitle" placeholder="Title (e.g. Specials)" />
        <input v-model="newSubtitle" placeholder="Subtitle (optional)" />
        <select v-model="newCategory">
          <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
        </select>
        <button :disabled="!slugValid || !newTitle.trim()" @click="createScreen">Create</button>
      </div>

      <div class="vb-screen-list">
        <button
          v-for="s in activeScreens"
          :key="s.slug"
          class="vb-screen-item"
          :class="{ active: selectedScreen === s.slug }"
          @click="selectScreen(s.slug)"
        >
          <span class="vb-screen-dot" />
          <div>
            <div class="vb-screen-title">{{ s.title }}</div>
            <div class="vb-screen-slug">/{{ s.slug }}</div>
          </div>
        </button>
      </div>

      <!-- Template picker -->
      <div v-if="selectedScreen && doc" class="vb-templates">
        <div class="vb-templates-label">Start from template</div>
        <div class="vb-template-grid">
          <button
            v-for="t in TEMPLATES"
            :key="t.id"
            class="vb-template-btn"
            @click="applyTemplate(t.id)"
          >
            {{ t.label }}
          </button>
        </div>
      </div>
    </aside>

    <!-- Main editor area -->
    <main class="vb-main">
      <div v-if="!selectedScreen" class="vb-empty">
        <div class="vb-empty-icon">🎨</div>
        <h3>Visual Builder</h3>
        <p>Pick a screen from the left to start designing,<br>or create a new one.</p>
      </div>

      <div v-else-if="loading" class="vb-loading">
        <div class="vb-spinner" />
        <p>Loading canvas…</p>
      </div>

      <div v-else-if="doc" class="vb-editor-wrap">
        <!-- Editor toolbar -->
        <div class="vb-toolbar">
          <div class="vb-toolbar-left">
            <span class="vb-screen-name">{{ selectedScreen }}</span>
            <span
              class="vb-status-pill"
              :class="`status-${saveStatus}`"
            >
              {{ saveStatus === "idle" ? "Ready" : saveStatus === "saving" ? "Saving…" : saveStatus === "saved" ? "✓ Saved" : "✕ Error" }}
            </span>
          </div>
          <div class="vb-toolbar-right">
            <button class="vb-btn vb-btn-secondary" :disabled="saveStatus === 'saving'" @click="doc && saveCanvas(doc)">
              Save draft
            </button>
            <button class="vb-btn vb-btn-primary" :disabled="saveStatus === 'saving'" @click="doc && publishCanvas(doc)">
              Publish to TV
            </button>
            <a :href="`/${selectedScreen}`" target="_blank" class="vb-btn vb-btn-ghost">
              Preview ↗
            </a>
            <button class="vb-btn vb-btn-ghost" @click="selectedScreen && unpublish(selectedScreen)">
              Unpublish
            </button>
          </div>
        </div>

        <!-- Canvas editor -->
        <CanvasEditor
          v-model:doc="doc"
          :data="dataSource"
          :on-save="saveCanvas"
          :on-publish="publishCanvas"
          save-label="Draft saved"
        />
      </div>
    </main>
  </div>
</template>

<style scoped>
.vb-layout {
  display: flex;
  height: calc(100vh - 3.5rem);
  min-height: 0;
}

/* Sidebar */
.vb-sidebar {
  width: 260px;
  flex-shrink: 0;
  border-right: 1px solid #E8E8E4;
  background: #fff;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}
.vb-sidebar-header { padding: 1rem 1rem 0.5rem; }
.vb-sidebar-title { font-size: 1rem; font-weight: 700; color: #2C2C2C; margin: 0; }
.vb-sidebar-sub { font-size: 0.75rem; color: #6B6B6B; margin: 0.25rem 0 0; }

.vb-new-btn {
  margin: 0.75rem 1rem;
  padding: 0.5rem;
  border: 1px dashed #E8E8E4;
  border-radius: 8px;
  background: #FAFAF8;
  color: #525252;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.vb-new-btn:hover { border-color: var(--color-fulala-red); color: var(--color-fulala-red); }

.vb-new-form {
  margin: 0 1rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.vb-new-form input, .vb-new-form select {
  padding: 0.5rem;
  border: 1px solid #E8E8E4;
  border-radius: 6px;
  font-size: 0.8rem;
  background: #fff;
}
.vb-new-form input.invalid { border-color: #dc2626; }
.vb-new-form input:focus, .vb-new-form select:focus { outline: none; border-color: var(--color-fulala-red); }
.vb-new-form button {
  padding: 0.5rem;
  border: none;
  border-radius: 6px;
  background: var(--color-fulala-red);
  color: #fff;
  font-weight: 600;
  font-size: 0.8rem;
  cursor: pointer;
}
.vb-new-form button:disabled { opacity: 0.4; cursor: not-allowed; }

/* Screen list */
.vb-screen-list { padding: 0.5rem; display: flex; flex-direction: column; gap: 2px; }
.vb-screen-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.6rem 0.75rem;
  border: none;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
  text-align: left;
  width: 100%;
  transition: background 0.1s;
}
.vb-screen-item:hover { background: #FAFAF8; }
.vb-screen-item.active { background: color-mix(in srgb, var(--color-fulala-red) 8%, transparent); }
.vb-screen-dot {
  width: 8px; height: 8px;
  border-radius: 50%;
  background: #d4d4d4;
  flex-shrink: 0;
}
.vb-screen-item.active .vb-screen-dot { background: var(--color-fulala-red); }
.vb-screen-title { font-size: 0.85rem; font-weight: 600; color: #2C2C2C; }
.vb-screen-slug { font-size: 0.7rem; color: #9ca3af; }

/* Templates */
.vb-templates { border-top: 1px solid #E8E8E4; padding: 0.75rem 1rem; margin-top: auto; }
.vb-templates-label { font-size: 0.65rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #9ca3af; margin-bottom: 0.5rem; }
.vb-template-grid { display: flex; flex-direction: column; gap: 4px; }
.vb-template-btn {
  padding: 0.4rem 0.6rem;
  border: 1px solid #E8E8E4;
  border-radius: 6px;
  background: #FAFAF8;
  color: #525252;
  font-size: 0.75rem;
  cursor: pointer;
  text-align: left;
  transition: all 0.1s;
}
.vb-template-btn:hover { border-color: var(--color-fulala-red); color: var(--color-fulala-red); }

/* Main area */
.vb-main { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow: hidden; }

.vb-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  color: #6B6B6B;
  text-align: center;
}
.vb-empty-icon { font-size: 3rem; }
.vb-empty h3 { font-size: 1.25rem; color: #2C2C2C; margin: 0; }
.vb-empty p { font-size: 0.9rem; margin: 0; line-height: 1.5; }

.vb-loading {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  color: #6B6B6B;
}
.vb-spinner {
  width: 2rem; height: 2rem;
  border: 3px solid #E8E8E4;
  border-top-color: var(--color-fulala-red);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* Editor wrap */
.vb-editor-wrap { flex: 1; display: flex; flex-direction: column; min-height: 0; }

.vb-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.5rem 1rem;
  border-bottom: 1px solid #E8E8E4;
  background: #fff;
  flex-shrink: 0;
}
.vb-toolbar-left { display: flex; align-items: center; gap: 0.75rem; }
.vb-screen-name { font-weight: 700; font-size: 0.9rem; color: #2C2C2C; font-family: monospace; }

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

.vb-toolbar-right { display: flex; gap: 0.5rem; }

.vb-btn {
  padding: 0.4rem 0.8rem;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}
.vb-btn-primary { background: var(--color-fulala-red); color: #fff; border: none; }
.vb-btn-primary:hover { filter: brightness(1.1); }
.vb-btn-secondary { background: #fff; color: #2C2C2C; border: 1px solid #E8E8E4; }
.vb-btn-secondary:hover { background: #FAFAF8; }
.vb-btn-ghost { background: transparent; color: #525252; border: 1px solid #E8E8E4; }
.vb-btn-ghost:hover { border-color: var(--color-fulala-red); color: var(--color-fulala-red); }
.vb-btn:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
