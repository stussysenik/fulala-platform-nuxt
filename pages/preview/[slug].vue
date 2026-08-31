<script setup lang="ts">
// ============================================================================
// Preview — the public, shareable, mobile-friendly view of a locked menu page.
// Same locked deliverable as the TV, but upright (no 90° rotation) and inside
// PreviewStage so it scales to any screen and the true 100% pixels stay
// reachable. Also the customer's phone view of the menu. Faithful port of the
// reference preview/[slug]. The canvas/locked-menu backend is deferred, so this
// renders the published display sections for the slug against the live menu.
// ============================================================================
definePageMeta({ layout: "ordering" });

import { useRoute } from "vue-router";
import { useLocale } from "~/composables/useLocale.ts";
import PreviewStage from "~/components/PreviewStage.vue";
import type { MenuItem } from "~/utils/types.ts";

const route = useRoute();
const locale = useLocale();
const slug = route.params.slug as string;

interface Section { id: string; config: Record<string, unknown>; items: MenuItem[] }
const { data } = await useFetch<{ screen: { title: string; subtitle: string }; sections: Section[] }>(
  `/api/tv/${slug}`,
);

useHead({ title: `${data.value?.screen.title ?? slug} | FULALA` });

const sections = computed(() => data.value?.sections ?? []);
</script>

<template>
  <div class="preview-route">
    <PreviewStage :width="1080" :height="1920">
      <div class="tv-portrait-page">
        <header class="tv-header">
          <span class="tv-logo">FULALA</span>
          <span class="tv-greeting">{{ data?.screen.title }}</span>
        </header>
        <main class="tv-content">
          <template v-for="section in sections" :key="section.id">
            <div v-if="section.config.type === 'menu-category'" class="tv-section">
              <h2 class="tv-section-title">{{ section.config.title }}</h2>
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
        </main>
        <footer class="tv-footer">
          <span>fulala.cz</span>
          <span>{{ data?.screen.subtitle }}</span>
        </footer>
      </div>
    </PreviewStage>
  </div>
</template>

<style scoped>
.preview-route { position: fixed; inset: 0; }
.tv-portrait-page {
  width: 1080px; height: 1920px; display: flex; flex-direction: column;
  padding: 28px 40px; box-sizing: border-box; background: var(--color-bg, #fff);
  font-family: var(--font-body); color: var(--color-text);
}
.tv-header { display: flex; align-items: baseline; gap: 16px; padding-bottom: 16px; border-bottom: 2px solid var(--color-accent); }
.tv-logo { font-size: 48px; font-weight: 700; letter-spacing: 0.18em; color: var(--color-accent); }
.tv-greeting { font-size: 28px; color: var(--color-text-muted); }
.tv-content { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 36px; padding: 20px 0; overflow: hidden; }
.tv-section { display: flex; flex-direction: column; gap: 16px; }
.tv-section-title { font-size: 40px; font-weight: 700; margin: 0; color: var(--color-accent); }
.tv-items { display: flex; flex-direction: column; gap: 20px; }
.tv-item { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; padding-bottom: 14px; border-bottom: 1px solid var(--color-border); }
.tv-item-info { display: flex; flex-direction: column; gap: 4px; }
.tv-item-name { font-size: 32px; font-weight: 600; }
.tv-item-local { font-size: 22px; color: var(--color-text-muted); }
.tv-item-price { font-size: 32px; font-weight: 700; color: var(--color-accent); font-variant-numeric: tabular-nums; white-space: nowrap; }
.tv-footer { display: flex; justify-content: space-between; padding-top: 16px; border-top: 1px solid var(--color-border); font-size: 24px; color: var(--color-text-muted); }
</style>
