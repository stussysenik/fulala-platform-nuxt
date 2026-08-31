// Admin TV preview — embeds the public TV display in a framed preview with
// controls to toggle display on/off, jump to composer, and open in new tab.
<script setup lang="ts">
import { computed, watch } from "vue";
import { useAuth } from "~/composables/useAuth.ts";

definePageMeta({ layout: "admin" });
const auth = useAuth();
const router = useRouter();
const route = useRoute();
const slug = route.params.slug as string;

onMounted(async () => { await auth.fetchMe(); if (!auth.isAuthenticated.value) router.push("/admin/login"); });

const { data: screen } = await useFetch<{ title: string; subtitle: string | null }>(`/api/tv/${slug}`);

// Display active toggle
const { data: displayData, refresh: refreshDisplay } = await useFetch<{ displayActive: boolean }>(
  `/api/tv/${slug}`,
  { transform: (r) => ({ displayActive: r.displayActive }) },
);
const displayActive = computed(() => displayData.value?.displayActive ?? true);

async function toggleDisplay() {
  await $fetch(`/api/admin/displays/${slug}/toggle-active`, { method: "POST" });
  await refreshDisplay();
}

// iframe key to force reload after toggle
const iframeKey = ref(0);
watch(displayActive, () => { iframeKey.value++ });
</script>

<template>
  <div class="tv-preview">
    <!-- Controls bar -->
    <div class="tv-preview-controls">
      <div class="tv-preview-info">
        <h2 class="tv-preview-title">{{ screen?.title ?? slug }}</h2>
        <p class="tv-preview-sub">/{{ slug }} · TV signage preview</p>
      </div>
      <div class="tv-preview-actions">
        <button
          class="tv-preview-btn"
          :class="displayActive ? 'is-active' : 'is-inactive'"
          @click="toggleDisplay"
        >
          <PhIcon :name="displayActive ? 'PhEye' : 'PhEyeSlash'" :size="14" />
          {{ displayActive ? 'Display On' : 'Standby' }}
        </button>
        <NuxtLink :to="`/admin/displays/compose/${slug}`" class="tv-preview-btn is-primary">
          <PhIcon name="PhPencilSimple" :size="14" />
          Compose
        </NuxtLink>
        <a :href="`/${slug}`" target="_blank" class="tv-preview-btn">
          <PhIcon name="PhArrowSquareOut" :size="14" />
          Open ↗
        </a>
      </div>
    </div>

    <!-- TV frame -->
    <div class="tv-preview-frame-wrap">
      <div class="tv-preview-frame" :class="{ 'is-standby': !displayActive }">
        <iframe
          :key="iframeKey"
          :src="`/${slug}`"
          class="tv-preview-iframe"
          sandbox="allow-same-origin allow-scripts"
          loading="lazy"
        />
        <div v-if="!displayActive" class="tv-preview-standby-overlay">
          <div class="tv-standby-logo">FULALA</div>
          <div class="tv-standby-hint">Display is in standby</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tv-preview {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 1.25rem;
  gap: 1rem;
}

/* Controls */
.tv-preview-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-shrink: 0;
}
.tv-preview-title {
  font-size: 1rem;
  font-weight: 600;
  color: #2C2C2C;
  margin: 0;
}
.tv-preview-sub {
  font-size: 0.72rem;
  color: #999;
  margin: 0.15rem 0 0;
}
.tv-preview-actions {
  display: flex;
  gap: 0.4rem;
}
.tv-preview-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.75rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.4rem;
  background: #fff;
  font-size: 0.72rem;
  font-weight: 500;
  color: #525252;
  cursor: pointer;
  text-decoration: none;
  transition: all 0.15s ease;
}
.tv-preview-btn:hover {
  border-color: #d0d0cc;
  background: #fafaf8;
}
.tv-preview-btn.is-active {
  background: rgba(22, 163, 74, 0.08);
  border-color: rgba(22, 163, 74, 0.3);
  color: #16a34a;
}
.tv-preview-btn.is-inactive {
  background: rgba(220, 38, 38, 0.06);
  border-color: rgba(220, 38, 38, 0.2);
  color: #dc2626;
}
.tv-preview-btn.is-primary {
  background: #2C2C2C;
  border-color: #2C2C2C;
  color: #fff;
}
.tv-preview-btn.is-primary:hover {
  background: #1a1a1a;
}

/* TV frame */
.tv-preview-frame-wrap {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1a1a1a;
  border-radius: 0.6rem;
  padding: 1.5rem;
  overflow: hidden;
}
.tv-preview-frame {
  position: relative;
  width: 100%;
  max-width: 480px;
  aspect-ratio: 9 / 16;
  background: #fff;
  border-radius: 0.4rem;
  overflow: hidden;
  box-shadow: 0 8px 40px rgba(0, 0, 0, 0.3);
}
.tv-preview-iframe {
  width: 100%;
  height: 100%;
  border: none;
  display: block;
}

/* Standby overlay */
.tv-preview-frame.is-standby {
  background: #0f0f0f;
}
.tv-preview-standby-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  background: #0f0f0f;
}
.tv-standby-logo {
  font-size: 2rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: var(--color-accent, #E83636);
  opacity: 0.8;
}
.tv-standby-hint {
  font-size: 0.65rem;
  color: #555;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}
</style>
