<script setup lang="ts">
// Guest order — professional visual ordering surface.
// Image-forward menu with smooth cart experience. Mobile-first.
definePageMeta({ layout: "ordering" });

import { ref, computed, onMounted, nextTick } from "vue";
import { useCart } from "~/composables/useCart.ts";
import { useGame } from "~/composables/useGame.ts";
import { useLocale } from "~/composables/useLocale.ts";
import type { MenuItem } from "~/utils/types.ts";
import { useDishes } from "~/composables/useDishes.ts";
import CartDrawer from "~/components/CartDrawer.vue";
import LanguageToggle from "~/components/LanguageToggle.vue";
import MenuCategory from "~/components/MenuCategory.vue";
import MenuSearch from "~/components/MenuSearch.vue";

const cart = useCart();
const game = useGame();
const locale = useLocale();
const dishes = useDishes();

// Game profile always available (guest mode for now)
onMounted(() => { if (!game.profile.value) game.initProfile(); });
await dishes.load();

function handleAdd(item: MenuItem) {
  cart.add({ id: item.id, name: item.name, price: item.price, signatureEmoji: item.signatureEmoji });
}

const cartOpen = ref(false);
const searchOpen = ref(false);

// Category navigation
const categoryRefs = ref<Record<string, HTMLElement>>({});
const activeCategory = ref<string | null>(null);
const showCategoryNav = ref(false);

const categories = computed(() => dishes.byCategory.value.map((g) => g.category));

onMounted(() => {
  // Sticky category nav appears on scroll
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          activeCategory.value = entry.target.getAttribute("data-category-id");
        }
      }
    },
    { rootMargin: "-100px 0px -60% 0px", threshold: 0 },
  );
  nextTick(() => {
    Object.values(categoryRefs.value).forEach((el) => {
      if (el) observer.observe(el);
    });
  });
});

function scrollToCategory(categoryId: string) {
  const el = categoryRefs.value[categoryId];
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}
</script>

<template>
  <main class="order-page">
    <!-- Sticky header -->
    <header class="order-header">
      <div class="order-header-inner">
        <div class="order-brand">
          <span class="order-brand-name">FULALA</span>
          <span class="order-brand-sub">Order</span>
        </div>
        <div class="order-header-actions">
          <button class="order-search-btn" @click="searchOpen = true" aria-label="Search menu">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          </button>
          <LanguageToggle />
        </div>
      </div>
    </header>

    <!-- Category navigation pills -->
    <nav v-if="categories.length > 1" class="category-nav">
      <div class="category-nav-inner">
        <button
          v-for="cat in categories"
          :key="cat.id"
          class="category-pill"
          :class="{ active: activeCategory === cat.id }"
          @click="scrollToCategory(cat.id)"
        >
          {{ locale.locale.value === 'cs' && cat.displayNameLocal ? cat.displayNameLocal : cat.displayName }}
        </button>
      </div>
    </nav>

    <!-- Empty state -->
    <div v-if="!dishes.loading.value && dishes.byCategory.value.length === 0" class="order-empty">
      <div class="order-empty-icon">🍜</div>
      <p>{{ locale.t("menu.empty") }}</p>
    </div>

    <!-- Menu sections -->
    <div v-else class="order-sections">
      <div
        v-for="group in dishes.byCategory.value"
        :key="group.category.id"
        :ref="(el) => { if (el) categoryRefs[group.category.id] = el as HTMLElement; }"
        :data-category-id="group.category.id"
      >
        <MenuCategory :category="group.category" :items="group.items" @add="handleAdd" />
      </div>
    </div>

    <!-- Spacer for FAB -->
    <div class="order-bottom-spacer" />

    <!-- Floating cart button -->
    <Transition name="fab">
      <button v-if="cart.count.value > 0" class="order-cart-fab" @click="cartOpen = true">
        <span class="order-cart-count">{{ cart.count.value }}</span>
        <span class="order-cart-label">{{ locale.money(cart.subtotal.value) }}</span>
        <span class="order-cart-arrow">→</span>
      </button>
    </Transition>

    <CartDrawer :open="cartOpen" @close="cartOpen = false" />
    <MenuSearch :open="searchOpen" @close="searchOpen = false" @add="handleAdd" />
  </main>
</template>

<style scoped>
.order-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 0 6rem;
}

/* Header */
.order-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--color-border);
  padding: 0.75rem 1rem;
}
.order-header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  max-width: 1200px;
  margin: 0 auto;
}
.order-header-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.order-search-btn {
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 50%;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
}
.order-search-btn:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}
.order-brand {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
}
.order-brand-name {
  font-weight: 900;
  letter-spacing: 3px;
  font-size: 1.1rem;
  color: var(--color-text);
}
.order-brand-sub {
  font-size: 0.8rem;
  color: var(--color-text-muted);
  font-weight: 400;
}

/* Category navigation */
.category-nav {
  position: sticky;
  top: 53px;
  z-index: 99;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--color-border);
  padding: 0.5rem 0;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}
.category-nav::-webkit-scrollbar { display: none; }
.category-nav-inner {
  display: flex;
  gap: 0.5rem;
  padding: 0 1rem;
  max-width: 1200px;
  margin: 0 auto;
}
.category-pill {
  flex-shrink: 0;
  padding: 0.45rem 1rem;
  border-radius: 999px;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}
.category-pill:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}
.category-pill.active {
  background: var(--color-accent);
  border-color: var(--color-accent);
  color: #fff;
}

/* Empty state */
.order-empty {
  text-align: center;
  padding: 4rem 1rem;
  color: var(--color-text-muted);
}
.order-empty-icon { font-size: 3rem; margin-bottom: 0.5rem; }

/* Sections */
.order-sections {
  display: flex;
  flex-direction: column;
  padding: 0 1rem;
}

.order-bottom-spacer {
  height: 5rem;
}

/* Floating cart FAB */
.order-cart-fab {
  position: fixed;
  bottom: 1.5rem;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.85rem 1.5rem;
  background: var(--color-accent);
  color: #fff;
  border: none;
  border-radius: 999px;
  font-weight: 700;
  font-size: 0.9rem;
  cursor: pointer;
  box-shadow: 0 8px 30px rgba(37, 99, 235, 0.35), 0 2px 8px rgba(0, 0, 0, 0.1);
  z-index: 50;
  transition: transform 0.2s var(--anim-ease-enter), box-shadow 0.2s ease;
  min-width: 180px;
  justify-content: center;
}
.order-cart-fab:hover {
  transform: translateX(-50%) scale(1.03);
  box-shadow: 0 12px 40px rgba(37, 99, 235, 0.45), 0 4px 12px rgba(0, 0, 0, 0.15);
}
.order-cart-fab:active {
  transform: translateX(-50%) scale(0.97);
}
.order-cart-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.6rem;
  height: 1.6rem;
  background: #fff;
  color: var(--color-accent);
  border-radius: 50%;
  font-weight: 800;
  font-size: 0.8rem;
}
.order-cart-label {
  flex: 1;
  text-align: center;
}
.order-cart-arrow {
  font-size: 1.1rem;
  opacity: 0.8;
}

/* FAB animation */
.fab-enter-active {
  transition: all 0.3s var(--anim-ease-enter);
}
.fab-leave-active {
  transition: all 0.2s ease;
}
.fab-enter-from {
  opacity: 0;
  transform: translateX(-50%) translateY(20px) scale(0.9);
}
.fab-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(10px) scale(0.95);
}

@media (min-width: 768px) {
  .order-header {
    padding: 1rem 2rem;
  }
  .category-nav-inner {
    padding: 0 2rem;
  }
  .order-sections {
    padding: 0 2rem;
  }
  .order-cart-fab {
    left: auto;
    right: 2rem;
    transform: none;
  }
  .order-cart-fab:hover {
    transform: scale(1.03);
  }
  .order-cart-fab:active {
    transform: scale(0.97);
  }
  .fab-enter-from {
    opacity: 0;
    transform: translateY(20px) scale(0.9);
  }
  .fab-leave-to {
    opacity: 0;
    transform: translateY(10px) scale(0.95);
  }
}
</style>
