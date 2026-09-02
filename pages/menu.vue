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
    <!-- Wayfinding bar: minimal, always visible -->
    <nav class="menu-nav">
      <NuxtLink to="/" class="menu-nav-home">
        <img src="/logo-round.jpg" alt="FULALA" class="menu-nav-logo" />
      </NuxtLink>
      <div class="menu-nav-links">
        <NuxtLink to="/story" class="menu-nav-link">{{ locale.t("nav.story") }}</NuxtLink>
        <NuxtLink to="/reservations" class="menu-nav-link">{{ locale.t("nav.reservations") }}</NuxtLink>
        <NuxtLink to="/contact" class="menu-nav-link">{{ locale.t("nav.contact") }}</NuxtLink>
      </div>
      <div class="menu-nav-lang">
        <LanguageToggle />
      </div>
    </nav>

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
      </div>
      <p class="menu-subtitle">{{ locale.t("menu.subtitle") }}</p>
    </header>

    <!-- Sticky wayfinding bar (mobile) -->
    <div class="menu-sticky-nav">
      <NuxtLink to="/order" class="menu-sticky-cta">
        <span>🛒</span><span>{{ locale.t("menu.viewOrder") }}</span>
      </NuxtLink>
    </div>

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

/* ── Wayfinding nav bar ── */
.menu-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1rem;
  position: sticky;
  top: 0;
  z-index: 50;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--color-border);
}
.menu-nav-home {
  display: flex;
  align-items: center;
  text-decoration: none;
  flex-shrink: 0;
}
.menu-nav-logo {
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  object-fit: cover;
}
.menu-nav-links {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}
.menu-nav-link {
  font-size: 0.8rem;
  color: var(--color-text-muted);
  text-decoration: none;
  padding: 0.4rem 0.65rem;
  border-radius: 999px;
  transition: color 0.15s ease, background 0.15s ease;
  white-space: nowrap;
}
.menu-nav-link:hover {
  color: var(--color-text);
  background: rgba(0, 0, 0, 0.04);
}
.menu-nav-link.router-link-active {
  color: var(--color-accent);
  font-weight: 600;
}
.menu-nav-lang {
  flex-shrink: 0;
}

/* Sticky order CTA (mobile bottom bar) */
.menu-sticky-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 50;
  padding: 0.65rem 1rem;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(12px);
  border-top: 1px solid var(--color-border);
  display: flex;
  justify-content: center;
}
.menu-sticky-cta {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1.75rem;
  background: var(--color-fulala-red);
  color: #fff;
  border-radius: 999px;
  font-weight: 600;
  font-size: 0.9rem;
  text-decoration: none;
  box-shadow: 0 3px 12px rgba(232, 54, 54, 0.25);
  transition: transform 0.15s ease;
}
.menu-sticky-cta:active {
  transform: scale(0.97);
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

/* Responsive: nav links collapse to icons on small screens */
@media (max-width: 500px) {
  .menu-nav-links {
    gap: 0;
  }
  .menu-nav-link {
    font-size: 0.7rem;
    padding: 0.3rem 0.45rem;
  }
}

@media (min-width: 768px) {
  .menu-page { padding: 0 2rem 6rem; }
  .menu-hero { padding: 2.5rem 0 2rem; }
  .menu-nav { padding: 0.85rem 2rem; }
}
</style>
