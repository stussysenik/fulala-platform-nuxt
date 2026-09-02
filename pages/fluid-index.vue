<script setup lang="ts">
// ============================================================================
// One-Page Fluid Experience
// ============================================================================
// Every section = one viewport. Scroll-snap ensures content is ALWAYS fully
// readable — never half-cut, never mid-animation, never blurry.
//
// Sections: Hero → Menu → Story → Order CTA → Contact
// Each section's internal content reveals with fluid spring physics when the
// section is substantially in view (IntersectionObserver threshold 0.3).
// ============================================================================
import { useLocale } from "~/composables/useLocale.ts";
import { useDishes } from "~/composables/useDishes.ts";
import { useGame } from "~/composables/useGame.ts";
import MenuItemCard from "~/components/MenuItemCard.vue";
import LanguageToggle from "~/components/LanguageToggle.vue";
import type { MenuItem } from "~/utils/types.ts";

definePageMeta({ layout: "fluid" });

const locale = useLocale();
const dishes = useDishes();
const game = useGame();

await dishes.load();
onMounted(() => { if (!game.profile.value) game.initProfile(); });

// Story sections pulled from existing story.vue
const storySections = [
  { emoji: "🥟", titleKey: "story.introTitle" as const, contentKey: "story.introContent" as const },
  { emoji: "🏠", titleKey: "story.originTitle" as const, contentKey: "story.originContent" as const },
  { emoji: "🐳", titleKey: "story.mascotTitle" as const, contentKey: "story.mascotContent" as const },
  { emoji: "❤️", titleKey: "story.valuesTitle" as const, contentKey: "story.valuesContent" as const },
];

// Proof points from home.vue
const features = [
  { icon: "🥟", titleKey: "home.featureHandmadeTitle" as const },
  { icon: "🔥", titleKey: "home.featureFreshTitle" as const },
  { icon: "❤️", titleKey: "home.featureLoveTitle" as const },
];

// Featured dishes for the menu section preview
const featuredItems = computed(() =>
  dishes.availableItems.value.filter((i) => i.isFeatured).slice(0, 4),
);

function handleAdd(item: MenuItem) {
  // Quick add — could wire to cart later
}
</script>

<template>
  <!-- ================================================================ -->
  <!-- SECTION 1: HERO — full-viewport identity                         -->
  <!-- ================================================================ -->
  <section class="fluid-section fluid-section--hero" data-section-id="hero">
    <div class="fluid-section-inner">
      <!-- Top bar: logo + locale (minimal, always readable) -->
      <div class="fluid-hero-top">
        <NuxtLink to="/" class="fluid-hero-brand">
          <img src="/logo-round.jpg" alt="FULALA" class="fluid-hero-logo" />
        </NuxtLink>
        <LanguageToggle />
      </div>

      <!-- Hero composition -->
      <div class="fluid-hero-content fluid-reveal-group">
        <img
          src="/logo-horizontal.jpg"
          alt="FULALA"
          class="fluid-reveal fluid-hero-mark"
        />
        <h1 class="fluid-reveal fluid-hero-title">
          <span class="fluid-hero-line1">{{ locale.t("home.heroTagline1") }}</span>
          <span class="fluid-hero-line2">{{ locale.t("home.heroTagline2") }}</span>
        </h1>
        <p class="fluid-reveal fluid-hero-subtitle">
          {{ locale.t("home.heroDescription") }}
        </p>
        <div class="fluid-reveal fluid-hero-actions">
          <NuxtLink to="/menu" class="btn-primary fluid-btn">
            {{ locale.t("home.viewMenu") }}
          </NuxtLink>
          <NuxtLink to="/story" class="btn-secondary fluid-btn">
            {{ locale.t("home.ourStory") }}
          </NuxtLink>
        </div>

        <!-- Proof points: compact row -->
        <div class="fluid-reveal fluid-features">
          <div v-for="f in features" :key="f.titleKey" class="fluid-feature">
            <span class="fluid-feature-icon">{{ f.icon }}</span>
            <span class="fluid-feature-label">{{ locale.t(f.titleKey) }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Scroll hint -->
    <div class="fluid-scroll-hint">
      <span>Scroll</span>
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <path d="M10 4v12m0 0l-4-4m4 4l4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </div>
  </section>

  <!-- ================================================================ -->
  <!-- SECTION 2: MENU — featured dishes preview                        -->
  <!-- ================================================================ -->
  <section class="fluid-section fluid-section--menu" data-section-id="menu">
    <div class="fluid-section-inner">
      <div class="fluid-reveal-group">
        <h2 class="fluid-reveal fluid-section-title">{{ locale.t("menu.title") }}</h2>
        <p class="fluid-reveal fluid-section-lede">{{ locale.t("menu.subtitle") }}</p>

        <!-- Featured dishes grid -->
        <div v-if="featuredItems.length > 0" class="fluid-reveal fluid-menu-grid">
          <MenuItemCard
            v-for="item in featuredItems"
            :key="item.id"
            :item="item"
            :display="true"
          />
        </div>

        <!-- Empty state -->
        <div v-else-if="!dishes.loading.value && dishes.byCategory.value.length === 0" class="fluid-reveal fluid-menu-empty">
          <span class="fluid-menu-empty-icon">🍜</span>
          <p>{{ locale.t("menu.empty") }}</p>
        </div>

        <!-- All categories preview -->
        <div v-else class="fluid-reveal fluid-categories">
          <div v-for="group in dishes.byCategory.value.slice(0, 3)" :key="group.category.id" class="fluid-category-chunk">
            <h3 class="fluid-category-name">{{ group.category.displayName }}</h3>
            <div class="fluid-category-items">
              <div v-for="item in group.items.slice(0, 3)" :key="item.id" class="fluid-category-item">
                <span class="fluid-item-name">{{ item.name }}</span>
                <span class="fluid-item-price">{{ locale.money(item.price) }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- CTA -->
        <div class="fluid-reveal fluid-menu-cta">
          <NuxtLink to="/order" class="btn-primary fluid-btn">
            {{ locale.t("menu.viewOrder") }}
          </NuxtLink>
        </div>
      </div>
    </div>
  </section>

  <!-- ================================================================ -->
  <!-- SECTION 3: STORY — 2x2 card grid                                  -->
  <!-- ================================================================ -->
  <section class="fluid-section fluid-section--story" data-section-id="story">
    <div class="fluid-section-inner">
      <div class="fluid-reveal-group">
        <h2 class="fluid-reveal fluid-section-title">{{ locale.t("story.title") }}</h2>
        <p class="fluid-reveal fluid-section-lede">{{ locale.t("story.subtitle") }}</p>

        <div class="fluid-reveal fluid-story-grid">
          <div v-for="s in storySections" :key="s.titleKey" class="fluid-story-card">
            <div class="fluid-story-card-head">
              <span class="fluid-story-emoji">{{ s.emoji }}</span>
              <h3 class="fluid-story-card-title">{{ locale.t(s.titleKey) }}</h3>
            </div>
            <p class="fluid-story-card-body">{{ locale.t(s.contentKey) }}</p>
          </div>
        </div>

        <div class="fluid-reveal fluid-story-cta">
          <h3 class="fluid-story-cta-title">{{ locale.t("story.ctaTitle") }}</h3>
          <p class="fluid-story-cta-body">{{ locale.t("story.ctaContent") }}</p>
        </div>
      </div>
    </div>
  </section>

  <!-- ================================================================ -->
  <!-- SECTION 4: ORDER CTA — drive to action                            -->
  <!-- ================================================================ -->
  <section class="fluid-section fluid-section--order-cta" data-section-id="order">
    <div class="fluid-section-inner">
      <div class="fluid-reveal-group fluid-order-cta">
        <div class="fluid-reveal fluid-order-cta-visual">
          <span class="fluid-order-emoji">🥟</span>
        </div>
        <h2 class="fluid-reveal fluid-section-title">Hungry?</h2>
        <p class="fluid-reveal fluid-section-lede">
          Scan the QR code at your table, or order from the menu. Fresh handmade dumplings, noodle soups, and snacks — made with love in the heart of Prague.
        </p>
        <div class="fluid-reveal fluid-order-actions">
          <NuxtLink to="/order" class="btn-primary fluid-btn">
            {{ locale.t("menu.viewOrder") }}
          </NuxtLink>
          <NuxtLink to="/reservations" class="btn-secondary fluid-btn">
            {{ locale.t("reservations.reserveTable") }}
          </NuxtLink>
        </div>
      </div>
    </div>
  </section>

  <!-- ================================================================ -->
  <!-- SECTION 5: CONTACT — find us + links                             -->
  <!-- ================================================================ -->
  <section class="fluid-section fluid-section--contact" data-section-id="contact">
    <div class="fluid-section-inner">
      <div class="fluid-reveal-group">
        <h2 class="fluid-reveal fluid-section-title">{{ locale.t("contact.title") }}</h2>
        <p class="fluid-reveal fluid-section-lede">{{ locale.t("contact.subtitle") }}</p>

        <div class="fluid-reveal fluid-contact-grid">
          <div class="fluid-contact-block">
            <span class="fluid-contact-icon">📍</span>
            <div>
              <p class="fluid-contact-label">{{ locale.t("contact.address") }}</p>
              <p class="fluid-contact-value">{{ locale.t("contact.addressValue") }}</p>
            </div>
          </div>
          <div class="fluid-contact-block">
            <span class="fluid-contact-icon">⏰</span>
            <div>
              <p class="fluid-contact-label">{{ locale.t("contact.hours") }}</p>
              <p class="fluid-contact-value">{{ locale.t("contact.hoursValue") }}</p>
            </div>
          </div>
          <div class="fluid-contact-block">
            <span class="fluid-contact-icon">📧</span>
            <div>
              <p class="fluid-contact-label">{{ locale.t("contact.email") }}</p>
              <a href="mailto:ahoj@fulala.cz" class="fluid-contact-value fluid-contact-link">ahoj@fulala.cz</a>
            </div>
          </div>
        </div>

        <!-- Footer links -->
        <div class="fluid-reveal fluid-contact-footer">
          <NuxtLink to="/menu" class="fluid-footer-link">{{ locale.t("nav.menu") }}</NuxtLink>
          <NuxtLink to="/catering" class="fluid-footer-link">{{ locale.t("nav.catering") }}</NuxtLink>
          <NuxtLink to="/reservations" class="fluid-footer-link">{{ locale.t("nav.reservations") }}</NuxtLink>
          <NuxtLink to="/account" class="fluid-footer-link">{{ locale.t("nav.account") }}</NuxtLink>
          <span class="fluid-footer-copy">&copy; {{ new Date().getFullYear() }} FULALA</span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* ── Hero ── */
.fluid-hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 2rem;
}
.fluid-hero-brand {
  display: flex;
  align-items: center;
  text-decoration: none;
}
.fluid-hero-logo {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
}
.fluid-hero-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.fluid-hero-mark {
  width: 100%;
  max-width: 280px;
  margin-bottom: 1.5rem;
}
.fluid-hero-title {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.fluid-hero-line1 {
  color: var(--color-fulala-red);
}
.fluid-hero-line2 {
  color: var(--color-text);
}
.fluid-hero-actions {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  justify-content: center;
  margin-top: 1rem;
}
.fluid-features {
  display: flex;
  gap: 1rem;
  margin-top: 2.5rem;
  flex-wrap: wrap;
  justify-content: center;
}
.fluid-feature {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  padding: 0.85rem 1.2rem;
  border-radius: 1rem;
  background: color-mix(in srgb, var(--color-tiger-orange) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-tiger-orange) 25%, transparent);
}
.fluid-feature-icon {
  font-size: 1.5rem;
}
.fluid-feature-label {
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--color-text);
}

/* ── Buttons ── */
.fluid-btn {
  min-height: 48px;
  padding: 0.85rem 2rem;
  font-size: 1rem;
}

/* ── Menu section ── */
.fluid-menu-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 1.25rem;
  margin-bottom: 2rem;
}
.fluid-menu-empty {
  text-align: center;
  padding: 3rem 1rem;
  color: var(--color-text-muted);
}
.fluid-menu-empty-icon {
  font-size: 2.5rem;
  display: block;
  margin-bottom: 0.5rem;
}
.fluid-categories {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  margin-bottom: 2rem;
}
.fluid-category-chunk {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.fluid-category-name {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--color-accent);
  margin: 0;
  padding-bottom: 0.35rem;
  border-bottom: 2px solid var(--color-accent);
}
.fluid-category-items {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.fluid-category-item {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 1rem;
  padding: 0.3rem 0;
  border-bottom: 1px solid var(--color-border);
}
.fluid-item-name {
  font-size: 0.9rem;
  color: var(--color-text);
}
.fluid-item-price {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--color-accent);
  white-space: nowrap;
}
.fluid-menu-cta {
  text-align: center;
}

/* ── Story section ── */
.fluid-story-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
  margin-bottom: 2rem;
}
.fluid-story-card {
  padding: 1.25rem;
  border-radius: 1rem;
  background: color-mix(in srgb, var(--color-tiger-orange) 8%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-tiger-orange) 18%, transparent);
}
.fluid-story-card-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}
.fluid-story-emoji {
  font-size: 1.25rem;
}
.fluid-story-card-title {
  font-size: 1rem;
  font-weight: 700;
  margin: 0;
  color: var(--color-text);
}
.fluid-story-card-body {
  font-size: 0.8rem;
  line-height: 1.5;
  color: var(--color-text-muted);
  margin: 0;
}
.fluid-story-cta {
  text-align: center;
  padding: 1.5rem;
  border-radius: 1rem;
  background: color-mix(in srgb, var(--color-tiger-orange) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-tiger-orange) 20%, transparent);
}
.fluid-story-cta-title {
  font-size: 1.25rem;
  font-weight: 700;
  margin: 0 0 0.35rem;
  color: var(--color-text);
}
.fluid-story-cta-body {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  margin: 0;
}

/* ── Order CTA ── */
.fluid-order-cta {
  text-align: center;
  align-items: center;
  display: flex;
  flex-direction: column;
}
.fluid-order-cta-visual {
  margin-bottom: 1rem;
}
.fluid-order-emoji {
  font-size: 4rem;
  display: block;
}
.fluid-order-actions {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  justify-content: center;
}

/* ── Contact ── */
.fluid-contact-grid {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-bottom: 2rem;
}
.fluid-contact-block {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
}
.fluid-contact-icon {
  font-size: 1.5rem;
  flex-shrink: 0;
}
.fluid-contact-label {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: rgba(255, 255, 255, 0.5);
  margin: 0 0 0.2rem;
}
.fluid-contact-value {
  font-size: 0.95rem;
  color: #f5f5f5;
  margin: 0;
}
.fluid-contact-link {
  text-decoration: none;
  border-bottom: 1px solid rgba(255, 255, 255, 0.3);
  transition: border-color 0.15s ease;
}
.fluid-contact-link:hover {
  border-color: #fff;
}
.fluid-contact-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: center;
  justify-content: center;
  padding-top: 1.5rem;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}
.fluid-footer-link {
  color: rgba(255, 255, 255, 0.6);
  text-decoration: none;
  font-size: 0.8rem;
  transition: color 0.15s ease;
}
.fluid-footer-link:hover {
  color: #fff;
}
.fluid-footer-copy {
  font-size: 0.7rem;
  color: rgba(255, 255, 255, 0.3);
  margin-left: auto;
}

/* ── Responsive ── */
@media (max-width: 700px) {
  .fluid-story-grid {
    grid-template-columns: 1fr;
  }
  .fluid-features {
    gap: 0.5rem;
  }
  .fluid-feature {
    padding: 0.6rem 0.85rem;
  }
}
</style>
