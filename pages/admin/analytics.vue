<script setup lang="ts">
// ============================================================================
// Admin analytics — popular items + order stats. Faithful port of the reference
// /admin/analytics. Wires to /api/analytics.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";

definePageMeta({ layout: "admin" });

const auth = useAuth();
const locale = useLocale();
const router = useRouter();

onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value) router.push("/admin/login");
});

interface PopularItem { menuItemId: string; name: string; unitsSold: number; revenue: number }
interface AnalyticsData { popular: PopularItem[]; stats: { totalOrders: number; totalEvents: number; avgChainLength: number } }

const { data } = await useFetch<AnalyticsData>("/api/analytics");

function formatRevenue(czk: number): string {
  return `${czk} Kč`;
}
</script>

<template>
  <div class="p-6">
    <!-- Stats strip -->
    <div class="grid grid-cols-3 gap-4 mb-6">
      <div class="rounded-xl p-4" style="background: #fff; border: 1px solid #E8E8E4;">
        <div class="text-xs uppercase tracking-wide" style="color: #6B6B6B;">Total orders</div>
        <div class="text-2xl font-bold" style="color: #2C2C2C;">{{ data?.stats.totalOrders ?? 0 }}</div>
      </div>
      <div class="rounded-xl p-4" style="background: #fff; border: 1px solid #E8E8E4;">
        <div class="text-xs uppercase tracking-wide" style="color: #6B6B6B;">Ledger events</div>
        <div class="text-2xl font-bold" style="color: #2C2C2C;">{{ data?.stats.totalEvents ?? 0 }}</div>
      </div>
      <div class="rounded-xl p-4" style="background: #fff; border: 1px solid #E8E8E4;">
        <div class="text-xs uppercase tracking-wide" style="color: #6B6B6B;">Avg chain length</div>
        <div class="text-2xl font-bold" style="color: #2C2C2C;">{{ (data?.stats.avgChainLength ?? 0).toFixed(1) }}</div>
      </div>
    </div>

    <!-- Popular items -->
    <h2 class="text-lg font-semibold mb-3" style="color: #2C2C2C;">Popular items</h2>
    <div class="rounded-xl overflow-hidden" style="background: #fff; border: 1px solid #E8E8E4;">
      <table class="w-full text-sm">
        <thead>
          <tr style="background: #FAFAF8;">
            <th class="text-left px-4 py-2 font-medium" style="color: #525252;">Item</th>
            <th class="text-right px-4 py-2 font-medium" style="color: #525252;">Units sold</th>
            <th class="text-right px-4 py-2 font-medium" style="color: #525252;">Revenue</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, i) in (data?.popular ?? [])" :key="item.menuItemId" :class="i % 2 === 0 ? 'row-even' : 'row-odd'">
            <td class="px-4 py-2" style="color: #2C2C2C;">{{ item.name }}</td>
            <td class="px-4 py-2 text-right" style="color: #525252;">{{ item.unitsSold }}</td>
            <td class="px-4 py-2 text-right font-medium" style="color: var(--color-fulala-red);">{{ formatRevenue(item.revenue) }}</td>
          </tr>
        </tbody>
      </table>
      <div v-if="!data?.popular || data.popular.length === 0" class="px-4 py-6 text-center text-sm" style="color: #6B6B6B;">No orders yet</div>
    </div>
  </div>
</template>
