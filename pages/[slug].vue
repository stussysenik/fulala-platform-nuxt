<script setup lang="ts">
// ============================================================================
// TV display page — full-screen signage render. Faithful port of the reference
// (tv-portrait)/[slug] + layout. Renders composed sections against the live
// menu, OR — when a canvas design is published + toggled live — the full-bleed
// canvas render. Standby mode (display off) shows a calm branded standby.
// No chrome: this is the panel-facing surface.
// ============================================================================
definePageMeta({ layout: "ordering" });

import { ref, computed, onMounted, onUnmounted } from "vue";
import { useLocale } from "~/composables/useLocale.ts";
import CanvasRenderer from "~/components/canvas/CanvasRenderer.vue";
import { menuDataSourceFromCategories, type LiveMenuCategory } from "~/utils/canvas/data.ts";
import { demoData } from "~/utils/canvas/fixtures.ts";
import type { CanvasDoc } from "~/utils/canvas/document.ts";

const route = useRoute();
const locale = useLocale();
const slug = route.params.slug as string;

// Poll every 5s so visual-builder changes (publish, toggle, canvas edit)
// land on the TV in near-real-time — no refresh, no deployment.
const { data } = await useFetch<{
  screen: { title: string; subtitle: string };
  sections: { id: string; config: Record<string, unknown>; items: any[] }[];
  liveDoc: CanvasDoc | null;
  displayActive: boolean;
}>(`/api/tv/${slug}`, { pollingInterval: 5000 });

useHead({ title: `${data.value?.screen.title ?? slug} | FULALA` });

// Live menu → MenuDataSource bridge for the canvas render (falls back to fixture).
const { data: menu } = await useFetch<LiveMenuCategory[]>("/api/menu");
const dataSource = computed(() =>
  menu.value ? menuDataSourceFromCategories(menu.value, locale.money) : demoData,
);

// Holiday accent — the reference swaps --color-accent per enabled holiday. We
// model one setting (tv.holidayAccent) holding a hex accent; empty = default.
const { data: holidayAccent } = await useFetch<{ accent: string }>("/api/tv/accent");
const accent = computed(() => holidayAccent.value?.accent || undefined);

// Clock
const time = ref("");
let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  const tick = () => {
    time.value = new Date().toLocaleTimeString("cs-CZ", { hour: "numeric", minute: "2-digit", hour12: false });
  };
  tick(); timer = setInterval(tick, 1000);
});
onUnmounted(() => { if (timer) clearInterval(timer); });

const liveDoc = computed(() => data.value?.liveDoc ?? null);
const displayActive = computed(() => data.value?.displayActive ?? true);
</script>

<template>
  <div class="tv-rotation-wrapper" data-mode="tv" :style="accent ? { '--color-accent': accent } : undefined">
    <!-- Live canvas: a published canvas design is live on this screen → render it
         full-bleed in place of the section page. Standby (displayActive=false)
         still wins and shows the branded standby instead. -->
    <div v-if="displayActive && liveDoc" class="tv-canvas-fill">
      <CanvasRenderer :doc="liveDoc" :data="dataSource" :guides="false" />
    </div>

    <!-- Section-based TV page (the classic composed layout) -->
    <div v-else-if="displayActive" class="tv-portrait-page">
      <header class="tv-header">
        <div class="tv-header-left">
          <span class="tv-logo">FULALA</span>
          <span class="tv-greeting">{{ data?.screen.title }}</span>
        </div>
        <div class="tv-clock">{{ time }}</div>
      </header>

      <main class="tv-content">
        <template v-for="section in data?.sections ?? []" :key="section.id">
          <div v-if="section.config.type === 'menu-category' && section.items.length > 0" class="tv-section">
            <h2 class="tv-section-title">{{ section.config.title }}</h2>
            <p v-if="section.config.category" class="tv-section-subtitle">{{ data?.screen.subtitle }}</p>
            <div class="tv-items">
              <div v-for="item in section.items" :key="item.id" class="tv-item">
                <div class="tv-item-info">
                  <span class="tv-item-name">{{ item.name }}</span>
                  <span v-if="item.nameLocal" class="tv-item-local">{{ item.nameLocal }}</span>
                </div>
                <span class="tv-item-price">{{ locale.money(item.price) }}</span>
              </div>
            </div>
          </div>
        </template>
        <p v-if="(data?.sections ?? []).filter(s => s.config.type === 'menu-category' && s.items.length > 0).length === 0" class="tv-empty">No items to display</p>
      </main>

      <footer class="tv-footer">
        <span>fulala.cz</span>
        <span>{{ data?.screen.subtitle }}</span>
      </footer>
    </div>

    <!-- Standby: display toggled off → calm branded standby, TV stays on URL. -->
    <div v-else class="tv-portrait-page">
      <div class="tv-standby">
        <div class="tv-standby-logo">FULALA</div>
        <div class="tv-standby-name">FULALA.CZ</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Signage hardening: no pointer, no text selection, no rubber-band scroll or
   pinch-zoom from a Magic Remote / stray touch — the panel is display-only. */
:global(html), :global(body) {
  overflow: hidden !important; margin: 0; padding: 0;
  cursor: none; user-select: none; -webkit-user-select: none;
  overscroll-behavior: none; touch-action: none; -webkit-tap-highlight-color: transparent;
}
.tv-rotation-wrapper, .tv-rotation-wrapper :global(*) { cursor: none; }

.tv-rotation-wrapper {
  position: fixed;
  width: 100vh; height: 100vw;
  top: 50%; left: 50%;
  transform: translate(-50%, -50%) rotate(90deg);
  overflow: hidden;
  background: var(--color-bg, #fff);
}

/* Full-bleed canvas surface: fills the 1080×1920 rotation wrapper exactly, so
   CanvasRenderer's fixed design-px frame lands 1:1 on the real TV (no page
   padding — the design owns the whole page). */
.tv-canvas-fill { width: 100%; height: 100%; overflow: hidden; }

.tv-portrait-page {
  width: 100%; height: 100%; overflow: hidden; display: flex; flex-direction: column;
  padding: 28px 40px; box-sizing: border-box;
  font-family: var(--font-body, 'Inter', sans-serif);
  background: var(--color-bg, #FFFFFF); color: var(--color-text);
}
.tv-header {
  display: flex; justify-content: space-between; align-items: center;
  padding-bottom: 16px; border-bottom: 2px solid var(--color-accent);
}
.tv-header-left { display: flex; align-items: baseline; gap: 16px; }
.tv-logo { font-size: 32px; font-weight: 700; letter-spacing: 0.18em; color: var(--color-accent); }
.tv-greeting { font-size: 20px; color: var(--color-text-muted); }
.tv-clock { font-size: 28px; font-weight: 600; font-variant-numeric: tabular-nums; }
.tv-content { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 24px; padding: 20px 0; overflow: hidden; }
.tv-section { display: flex; flex-direction: column; gap: 12px; }
.tv-section-title { font-size: 26px; font-weight: 700; margin: 0; color: var(--color-accent); }
.tv-section-subtitle { font-size: 16px; color: var(--color-text-muted); margin: 0; }
.tv-items { display: flex; flex-direction: column; gap: 14px; }
.tv-item { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; padding-bottom: 10px; border-bottom: 1px solid var(--color-border); }
.tv-item-info { display: flex; flex-direction: column; gap: 2px; }
.tv-item-name { font-size: 20px; font-weight: 600; }
.tv-item-local { font-size: 14px; color: var(--color-text-muted); }
.tv-item-price { font-size: 20px; font-weight: 700; color: var(--color-accent); font-variant-numeric: tabular-nums; white-space: nowrap; }
.tv-empty { color: var(--color-text-muted); font-size: 16px; }
.tv-footer { display: flex; justify-content: space-between; padding-top: 16px; border-top: 1px solid var(--color-border); font-size: 16px; color: var(--color-text-muted); }

.tv-standby { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 32px; }
.tv-standby-logo { font-size: 96px; font-weight: 700; letter-spacing: 0.18em; color: var(--color-accent); opacity: 0.9; }
.tv-standby-name { font-family: var(--font-headline, 'Cormorant Garamond', serif); font-size: 56px; font-weight: 700; color: var(--color-text-muted, #6B6B6B); letter-spacing: 0.06em; }
</style>
