<script setup lang="ts">
// Guest display menu — VIEW ONLY. Visual-first: large photos, grid layout.
definePageMeta({ layout: "ordering" });

import { useLocale } from "~/composables/useLocale.ts";
import { useDishes } from "~/composables/useDishes.ts";
import LanguageToggle from "~/components/LanguageToggle.vue";
import MenuCategory from "~/components/MenuCategory.vue";

const locale = useLocale();
const dishes = useDishes();
await dishes.load();

// Game profile always available (guest mode)
const game = useGame();
onMounted(() => { if (!game.profile.value) game.initProfile(); });
</script>

<template>
  <main class="menu-page">
    <!-- Hero header -->
    <header class="menu-hero">
      <div class="menu-hero-inner">
        <div class="menu-brand">
          <img src="/logo-round.jpg" alt="FULALA" class="menu-logo" />
          <div>
            <h1 class="menu-title">FULALA</h1>
            <p class="menu-tagline">Old School New Soul</p>
          </div>
        </div>
        <div class="menu-lang">
          <LanguageToggle />
        </div>
      </div>
      <p class="menu-subtitle">{{ locale.t("menu.subtitle") }}</p>
    </header>

    <!-- Empty state -->
    <div v-if="!dishes.loading.value && dishes.byCategory.value.length === 0" class="menu-empty">
      <div class="menu-empty-icon">🍜</div>
      <p>{{ locale.t("menu.empty") }}</p>
    </div>

    <!-- Categories -->
    <div v-else class="menu-sections">
      <div v-for="group in dishes.byCategory.value" :key="group.category.id">
        <MenuCategory :category="group.category" :items="group.items" :display="true" />
      </div>
    </div>

    <!-- Order CTA -->
    <div class="menu-cta-bar">
      <NuxtLink to="/order" class="menu-cta-btn">
        <span class="menu-cta-icon">🛒</span>
        <span>{{ locale.t("menu.viewOrder") }}</span>
      </NuxtLink>
    </div>
  </main>
</template>

<style scoped>
.menu-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 1rem 6rem;
}

/* Hero */
.menu-hero {
  padding: 2rem 0 1.5rem;
  border-bottom: 1px solid var(--color-border);
  margin-bottom: 2rem;
}
.menu-hero-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
}
.menu-brand {
  display: flex;
  align-items: center;
  gap: 0.85rem;
}
.menu-logo {
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 50%;
  object-fit: cover;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
.menu-title {
  font-size: 1.75rem;
  font-weight: 700;
  color: var(--color-fulala-red);
  margin: 0;
  line-height: 1;
  letter-spacing: -0.02em;
}
.menu-tagline {
  font-size: 0.8rem;
  color: var(--color-text-muted);
  margin: 0.15rem 0 0;
  font-style: italic;
}
.menu-subtitle {
  font-size: 0.9rem;
  color: var(--color-text-muted);
  margin: 0.75rem 0 0;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

/* Empty */
.menu-empty {
  text-align: center;
  padding: 4rem 1rem;
  color: var(--color-text-muted);
}
.menu-empty-icon { font-size: 3rem; margin-bottom: 0.5rem; }

/* Sections */
.menu-sections {
  display: flex;
  flex-direction: column;
  gap: 2.5rem;
}

/* CTA bar */
.menu-cta-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 0.75rem 1rem;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(12px);
  border-top: 1px solid var(--color-border);
  display: flex;
  justify-content: center;
  z-index: 50;
}
.menu-cta-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.85rem 2rem;
  background: var(--color-fulala-red);
  color: #fff;
  border-radius: 999px;
  font-weight: 600;
  font-size: 1rem;
  text-decoration: none;
  box-shadow: 0 4px 15px rgba(232, 54, 54, 0.3);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.menu-cta-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(232, 54, 54, 0.4);
}
.menu-cta-icon { font-size: 1.1rem; }

@media (min-width: 768px) {
  .menu-page { padding: 0 2rem 6rem; }
  .menu-hero { padding: 2.5rem 0 2rem; }
}
</style>
