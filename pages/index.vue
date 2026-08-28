<script setup lang="ts">
// ============================================================================
// Guest menu — the revenue surface. Categories + items from server snapshot;
// every add-to-cart fires the game layer with animated feedback.
// ============================================================================
import { useCart } from "~/composables/useCart.ts";
import { useGame } from "~/composables/useGame.ts";
import { useLocale } from "~/composables/useLocale.ts";
import type { Category, MenuItem } from "~/utils/types.ts";

const cart = useCart();
const game = useGame();
const locale = useLocale();

const { data: menu } = await useFetch<{ category: Category; items: MenuItem[] }[]>("/api/menu");

const activeCat = ref<string | null>(null);

// Set initial active category
watchEffect(() => {
  if (menu.value && menu.value.length > 0 && !activeCat.value) {
    activeCat.value = menu.value[0].category.id;
  }
});

function handleAdd(item: MenuItem) {
  cart.add({ id: item.id, name: item.name, price: item.price, signatureEmoji: item.signatureEmoji });
}

const cartOpen = ref(false);
</script>

<template>
  <div class="max-w-6xl mx-auto px-4 py-6">
    <!-- Game HUD -->
    <GameHUD />

    <div class="flex items-end justify-between mt-6 mb-4">
      <div>
        <h1 class="font-serif text-4xl font-bold m-0" style="color: var(--color-text);">
          {{ locale.t("menu.title") }}
        </h1>
        <p class="text-sm mt-1" style="color: var(--color-text-muted);">
          {{ locale.t("menu.empty", "Order from the kitchen") }}
        </p>
      </div>
    </div>

    <!-- Category tabs -->
    <div class="flex gap-2 overflow-x-auto pb-3 mb-4 border-b" style="border-color: var(--color-border);">
      <button
        v-for="group in menu"
        :key="group.category.id"
        class="px-4 py-2 rounded-full text-sm whitespace-nowrap border-none cursor-pointer transition-all"
        :style="{ background: activeCat === group.category.id ? 'var(--color-accent)' : 'var(--color-surface)', color: activeCat === group.category.id ? '#000' : 'var(--color-text-muted)' }"
        @click="activeCat = group.category.id"
      >
        {{ group.category.displayName }}
      </button>
    </div>

    <!-- Menu grid -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <MenuItemCard
        v-for="item in menu?.find((g) => g.category.id === activeCat)?.items ?? []"
        :key="item.id"
        :item="item"
        @add="handleAdd(item)"
      />
    </div>

    <!-- Floating cart button -->
    <div v-if="cart.count.value > 0" class="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-pop">
      <button
        class="px-6 py-3 rounded-full border-none cursor-pointer font-semibold text-base flex items-center gap-3 shadow-lg"
        style="background: var(--color-accent); color: #000; box-shadow: var(--shadow-glow);"
        @click="cartOpen = true"
      >
        <span class="text-lg">🛒</span>
        <span>{{ cart.count.value }}</span>
        <span style="opacity: 0.7;">·</span>
        <span>{{ locale.money(cart.subtotal.value) }}</span>
      </button>
    </div>

    <CartDrawer :open="cartOpen" @close="cartOpen = false" />
  </div>
</template>
