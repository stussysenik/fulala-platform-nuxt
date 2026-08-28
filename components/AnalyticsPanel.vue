<script setup lang="ts">
// Analytics panel — popular items + ledger integrity stats.
import { useLocale } from "~/composables/useLocale.ts";

const locale = useLocale();

const { data } = await useFetch("/api/analytics");
</script>

<template>
  <div class="rounded-xl p-4" style="background: var(--color-surface); border: 1px solid var(--color-border);">
    <h3 class="text-sm font-semibold mb-3" style="color: var(--color-text);">Popular items</h3>
    <div v-for="item in data?.popular ?? []" :key="item.menuItemId" class="flex items-center justify-between py-1.5 text-sm" style="color: var(--color-text-muted);">
      <span>{{ item.name }}</span>
      <span class="font-mono" style="color: var(--color-accent);">{{ item.unitsSold }}×</span>
    </div>
    <p v-if="!data?.popular?.length" class="text-xs" style="color: var(--color-text-muted);">No sales data yet.</p>
  </div>

  <div class="rounded-xl p-4" style="background: var(--color-surface); border: 1px solid var(--color-border);">
    <h3 class="text-sm font-semibold mb-3" style="color: var(--color-text);">Ledger integrity</h3>
    <div class="flex flex-col gap-2 text-sm" style="color: var(--color-text-muted);">
      <div class="flex justify-between"><span>Orders</span><span class="font-mono" style="color: var(--color-text);">{{ data?.stats?.totalOrders ?? 0 }}</span></div>
      <div class="flex justify-between"><span>Ledger events</span><span class="font-mono" style="color: var(--color-text);">{{ data?.stats?.totalEvents ?? 0 }}</span></div>
      <div class="flex justify-between"><span>Avg chain length</span><span class="font-mono" style="color: var(--color-text);">{{ (data?.stats?.avgChainLength ?? 0).toFixed(1) }}</span></div>
    </div>
  </div>
</template>
