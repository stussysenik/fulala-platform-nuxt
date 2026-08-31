<script setup lang="ts">
// Guest order — tap-to-add ordering surface. Visual-first with image cards.
definePageMeta({ layout: "ordering" });

import { ref } from "vue";
import { useCart } from "~/composables/useCart.ts";
import { useGame } from "~/composables/useGame.ts";
import { useLocale } from "~/composables/useLocale.ts";
import type { MenuItem } from "~/utils/types.ts";
import { useDishes } from "~/composables/useDishes.ts";
import GameHUD from "~/components/GameHUD.vue";
import CartDrawer from "~/components/CartDrawer.vue";
import LanguageToggle from "~/components/LanguageToggle.vue";
import MenuCategory from "~/components/MenuCategory.vue";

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
</script>

<template>
  <main class="order-page">
    <!-- Header -->
    <header class="order-header">
      <div class="order-header-inner">
        <h1 class="order-title">Order</h1>
        <LanguageToggle />
      </div>
      <p class="order-subtitle">{{ locale.t("orderSubtitle") || "Tap a dish to add it to your order" }}</p>
    </header>

    <!-- Game HUD -->
    <div class="order-hud">
      <GameHUD />
    </div>

    <!-- Empty state -->
    <div v-if="!dishes.loading.value && dishes.byCategory.value.length === 0" class="order-empty">
      <div class="order-empty-icon">🍜</div>
      <p>{{ locale.t("menu.empty") }}</p>
    </div>

    <!-- Categories -->
    <div v-else class="order-sections">
      <div v-for="group in dishes.byCategory.value" :key="group.category.id">
        <MenuCategory :category="group.category" :items="group.items" @add="handleAdd" />
      </div>
    </div>

    <!-- Floating cart button -->
    <div v-if="cart.count.value > 0" class="order-cart-fab" @click="cartOpen = true">
      <span class="order-cart-count">{{ cart.count.value }}</span>
      <span class="order-cart-label">{{ locale.money(cart.subtotal.value) }}</span>
    </div>

    <CartDrawer :open="cartOpen" @close="cartOpen = false" />
  </main>
</template>

<style scoped>
.order-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 1rem 5rem;
}

.order-header {
  padding: 1.5rem 0 1rem;
  border-bottom: 1px solid var(--color-border);
  margin-bottom: 1rem;
}
.order-header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.order-title {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--color-text);
  margin: 0;
}
.order-subtitle {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  margin: 0.35rem 0 0;
}

.order-hud {
  margin-bottom: 1.5rem;
}

.order-empty {
  text-align: center;
  padding: 4rem 1rem;
  color: var(--color-text-muted);
}
.order-empty-icon { font-size: 3rem; margin-bottom: 0.5rem; }

.order-sections {
  display: flex;
  flex-direction: column;
  gap: 2.5rem;
}

/* Floating cart FAB */
.order-cart-fab {
  position: fixed;
  bottom: 1.5rem;
  right: 1.5rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1.25rem;
  background: var(--color-fulala-red);
  color: #fff;
  border-radius: 999px;
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
  box-shadow: 0 4px 15px rgba(232, 54, 54, 0.35);
  z-index: 50;
  transition: transform 0.2s var(--anim-ease-enter), box-shadow 0.2s ease;
}
.order-cart-fab:hover {
  transform: scale(1.05);
  box-shadow: 0 6px 20px rgba(232, 54, 54, 0.45);
}
.order-cart-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.5rem;
  height: 1.5rem;
  background: #fff;
  color: var(--color-fulala-red);
  border-radius: 50%;
  font-weight: 700;
  font-size: 0.8rem;
}

@media (min-width: 768px) {
  .order-page { padding: 0 2rem 5rem; }
}
</style>
