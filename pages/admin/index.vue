<script setup lang="ts">
// ============================================================================
// Admin dashboard — the command center. Staff OS home: live board + stats +
// quick actions. No customer-facing concepts here.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";
import type { Order } from "~/utils/types.ts";

definePageMeta({ layout: "admin" });

const auth = useAuth();
const locale = useLocale();
const router = useRouter();

onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value) router.push("/admin/login");
});

const { data: orders } = await useFetch<Order[]>("/api/orders");

const stats = computed(() => {
  const all = orders.value ?? [];
  const active = all.filter((o) => !["served", "collected", "cancelled"].includes(o.status));
  return {
    total: all.length,
    active: active.length,
    preparing: all.filter((o) => o.status === "preparing").length,
    ready: all.filter((o) => o.status === "ready").length,
  };
});

const quickActions = [
  { to: "/admin/board", icon: "👨‍🍳", labelKey: "admin.board", desc: "Kitchen display system" },
  { to: "/admin/walk-in", icon: "🛍️", labelKey: "admin.walkIn", desc: "Counter & phone orders" },
  { to: "/admin/menu", icon: "📋", labelKey: "admin.menuEditor", desc: "Edit dishes, prices, availability" },
  { to: "/admin/visual-builder", icon: "🎨", labelKey: "admin.visualBuilder", desc: "Design storefront screens" },
  { to: "/admin/qr", icon: "📱", labelKey: "admin.qrCodes", desc: "Provision table QR codes" },
  { to: "/admin/seating", icon: "🪑", labelKey: "admin.seating", desc: "Floor plans & table map" },
  { to: "/admin/reservations", icon: "📅", labelKey: "admin.reservations", desc: "Booking management" },
  { to: "/admin/analytics", icon: "📈", labelKey: "admin.analytics", desc: "Sales & performance" },
  { to: "/admin/history", icon: "🕘", labelKey: "admin.historyTitle", desc: "Order ledger & trends" },
];
</script>

<template>
  <div class="dash">
    <!-- Stats row -->
    <div class="dash-stats">
      <div class="dash-stat">
        <div class="dash-stat-value">{{ stats.active }}</div>
        <div class="dash-stat-label">Active orders</div>
        <div class="dash-stat-dot dot-blue" />
      </div>
      <div class="dash-stat">
        <div class="dash-stat-value">{{ stats.preparing }}</div>
        <div class="dash-stat-label">Preparing</div>
        <div class="dash-stat-dot dot-amber" />
      </div>
      <div class="dash-stat">
        <div class="dash-stat-value">{{ stats.ready }}</div>
        <div class="dash-stat-label">Ready to serve</div>
        <div class="dash-stat-dot dot-green" />
      </div>
      <div class="dash-stat">
        <div class="dash-stat-value">{{ stats.total }}</div>
        <div class="dash-stat-label">Total today</div>
        <div class="dash-stat-dot dot-gray" />
      </div>
    </div>

    <!-- Quick actions grid -->
    <h2 class="dash-section-title">Operations</h2>
    <div class="dash-grid">
      <NuxtLink v-for="a in quickActions" :key="a.to" :to="a.to" class="dash-action">
        <span class="dash-action-icon">{{ a.icon }}</span>
        <div class="dash-action-text">
          <div class="dash-action-label">{{ locale.t(a.labelKey) }}</div>
          <div class="dash-action-desc">{{ a.desc }}</div>
        </div>
        <span class="dash-action-arrow">→</span>
      </NuxtLink>
    </div>

    <!-- Preview links -->
    <h2 class="dash-section-title">Preview customer view</h2>
    <div class="dash-preview-row">
      <a href="/menu" target="_blank" class="dash-preview-link">
        <span>👁️</span> Display menu <span class="dash-preview-ext">↗</span>
      </a>
      <a href="/order" target="_blank" class="dash-preview-link">
        <span>🛒</span> Order page <span class="dash-preview-ext">↗</span>
      </a>
    </div>
  </div>
</template>

<style scoped>
.dash {
  padding: 1.5rem;
  max-width: 1100px;
}

/* Stats */
.dash-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
}
.dash-stat {
  background: #fff;
  border: 1px solid #E8E8E4;
  border-radius: 0.75rem;
  padding: 1.25rem;
  position: relative;
  overflow: hidden;
}
.dash-stat-value {
  font-size: 2rem;
  font-weight: 800;
  color: #2C2C2C;
  line-height: 1;
}
.dash-stat-label {
  font-size: 0.75rem;
  color: #6B6B6B;
  margin-top: 0.35rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.dash-stat-dot {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.dot-blue { background: #2563eb; }
.dot-amber { background: #d97706; }
.dot-green { background: #16a34a; }
.dot-gray { background: #9ca3af; }

/* Section */
.dash-section-title {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #9ca3af;
  margin: 0 0 0.75rem;
}

/* Action grid */
.dash-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 0.75rem;
  margin-bottom: 2rem;
}
.dash-action {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 1rem 1.15rem;
  background: #fff;
  border: 1px solid #E8E8E4;
  border-radius: 0.75rem;
  text-decoration: none;
  transition: all 0.15s ease;
}
.dash-action:hover {
  border-color: var(--color-fulala-red);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
  transform: translateY(-1px);
}
.dash-action-icon {
  font-size: 1.5rem;
  flex-shrink: 0;
}
.dash-action-text {
  flex: 1;
  min-width: 0;
}
.dash-action-label {
  font-size: 0.9rem;
  font-weight: 600;
  color: #2C2C2C;
}
.dash-action-desc {
  font-size: 0.72rem;
  color: #6B6B6B;
  margin-top: 0.1rem;
}
.dash-action-arrow {
  color: #ccc;
  font-size: 1.1rem;
  transition: color 0.15s ease;
}
.dash-action:hover .dash-action-arrow {
  color: var(--color-fulala-red);
}

/* Preview links */
.dash-preview-row {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
}
.dash-preview-link {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.6rem 1rem;
  background: #FAFAF8;
  border: 1px solid #E8E8E4;
  border-radius: 0.5rem;
  font-size: 0.85rem;
  font-weight: 500;
  color: #525252;
  text-decoration: none;
  transition: all 0.15s ease;
}
.dash-preview-link:hover {
  border-color: #2563eb;
  color: #2563eb;
}
.dash-preview-ext {
  opacity: 0.5;
  font-size: 0.9rem;
}
</style>
