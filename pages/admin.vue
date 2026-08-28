<script setup lang="ts">
// ============================================================================
// Command center (/admin) — staff surface. Dense, role-gated, live.
// Tabs: orders, analytics, customizer.
// ============================================================================
import { useLocale } from "~/composables/useLocale.ts";
import type { Order, Category, MenuItem } from "~/utils/types.ts";

const locale = useLocale();

type Tab = "orders" | "analytics" | "customizer";
const tab = ref<Tab>("orders");

const tabs: { id: Tab; label: string; icon: string }[] = [
  { id: "orders", label: locale.t("admin.orders"), icon: "📋" },
  { id: "analytics", label: locale.t("admin.analytics"), icon: "📊" },
  { id: "customizer", label: locale.t("admin.customizer"), icon: "🎨" },
];

const { data: orders } = await useFetch<Order[]>("/api/orders", { query: { status: "confirmed" } });
</script>

<template>
  <div class="max-w-6xl mx-auto px-4 py-6">
    <h1 class="font-serif text-3xl font-bold m-0 mb-1" style="color: var(--color-text);">
      {{ locale.t("admin.title") }}
    </h1>
    <p class="text-sm mb-6" style="color: var(--color-text-muted);">
      Fulala command center — local-first, self-hosted.
    </p>

    <!-- Tabs -->
    <div class="flex gap-2 mb-6 border-b pb-3" style="border-color: var(--color-border);">
      <button
        v-for="t in tabs"
        :key="t.id"
        class="px-4 py-2 rounded-lg border-none cursor-pointer text-sm flex items-center gap-2"
        :style="{ background: tab === t.id ? 'var(--color-accent)' : 'var(--color-surface)', color: tab === t.id ? '#000' : 'var(--color-text-muted)' }"
        @click="tab = t.id"
      >
        <span>{{ t.icon }}</span>
        <span>{{ t.label }}</span>
      </button>
    </div>

    <!-- Orders board -->
    <div v-if="tab === 'orders'" class="flex flex-col gap-3">
      <div v-if="!orders || orders.length === 0" class="text-center py-12 rounded-xl" style="background: var(--color-surface);">
        <div class="text-4xl mb-2">📋</div>
        <p class="text-sm" style="color: var(--color-text-muted);">No confirmed orders yet. Place one from the menu!</p>
        <NuxtLink to="/" class="inline-block mt-3 text-sm px-4 py-2 rounded-full no-underline" style="background: var(--color-accent); color: #000;">← Back to menu</NuxtLink>
      </div>
      <div
        v-for="o in orders"
        :key="o.id"
        class="rounded-xl p-4 flex items-center gap-4"
        style="background: var(--color-surface); border: 1px solid var(--color-border);"
      >
        <div class="font-mono text-xs px-2 py-1 rounded" style="background: color-mix(in srgb, var(--color-accent) 10%, transparent); color: var(--color-accent);">
          {{ o.orderType }}
        </div>
        <div class="flex-1 min-w-0">
          <div class="text-sm font-semibold" style="color: var(--color-text);">{{ o.customerName ?? "Guest" }}</div>
          <div class="text-xs" style="color: var(--color-text-muted);">{{ o.lines.length }} items · {{ o.status }}</div>
        </div>
        <div class="font-mono font-semibold" style="color: var(--color-accent);">{{ locale.money(o.total) }}</div>
      </div>
    </div>

    <!-- Analytics -->
    <div v-if="tab === 'analytics'" class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <AnalyticsPanel />
    </div>

    <!-- Customizer -->
    <div v-if="tab === 'customizer'">
      <MenuCustomizer />
    </div>
  </div>
</template>
