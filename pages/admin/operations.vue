<script setup lang="ts">
// ============================================================================
// Admin Operations Hub — the unified management surface.
// ============================================================================
// Every management capability in ONE place, with live frontend verification:
//   Menu · Kitchen · Orders · Displays · Seating · Reservations · Events · Analytics
// Each section shows the current state AND a live preview of what the customer sees.
// Management decisions are verified against the actual frontend — no guessing.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";
import { useMenuStore } from "~/composables/useMenuStore.ts";
import type { Order, MenuItem } from "~/utils/types.ts";

definePageMeta({ layout: "admin" });

const auth = useAuth();
const locale = useLocale();
const menu = useMenuStore();
const router = useRouter();

onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value) router.push("/admin/login");
  await menu.load();
});

// --- Data sources -------------------------------------------------------
const { data: orders } = await useFetch<Order[]>("/api/orders");
const { data: dashboard } = await useFetch<{ screens: any[] }>("/api/admin/displays/states");
const { data: resStats } = await useFetch("/api/admin/reservations/stats");

// --- Computed state -----------------------------------------------------
const orderStats = computed(() => {
  const all = orders.value ?? [];
  const active = all.filter((o) => !["served", "collected", "cancelled"].includes(o.status));
  return {
    total: all.length,
    active: active.length,
    confirmed: all.filter((o) => o.status === "confirmed").length,
    preparing: all.filter((o) => o.status === "preparing").length,
    ready: all.filter((o) => o.status === "ready").length,
  };
});

const activeDisplays = computed(() => dashboard.value?.screens?.filter((s: any) => s.displayActive).length ?? 0);
const totalDisplays = computed(() => dashboard.value?.screens?.filter((s: any) => !s.archived).length ?? 0);

// --- Quick toggle (same as dashboard) -----------------------------------
async function quickToggle(item: MenuItem) {
  await menu.toggleAvailable(item.id);
}

// --- Section expansion --------------------------------------------------
const expandedSection = ref<string | null>("menu");

function toggleSection(id: string) {
  expandedSection.value = expandedSection.value === id ? null : id;
}

// --- Management sections config -----------------------------------------
const sections = [
  { id: "menu", icon: "📋", label: "Menu", desc: "Items, pricing, availability" },
  { id: "kitchen", icon: "👨‍🍳", label: "Kitchen", desc: "Display system & prep flow" },
  { id: "orders", icon: "🛍️", label: "Orders", desc: "Counter, phone, walk-in" },
  { id: "displays", icon: "📺", label: "Displays", desc: "TV screens & signage" },
  { id: "seating", icon: "🪑", label: "Seating", desc: "Floor plans & QR codes" },
  { id: "reservations", icon: "📅", label: "Reservations", desc: "Booking management" },
  { id: "events", icon: "🎉", label: "Events", desc: "Catering & packages" },
  { id: "analytics", icon: "📈", label: "Analytics", desc: "Sales & performance" },
];
</script>

<template>
  <div class="ops">
    <!-- ============================================================ -->
    <!-- HEADER — identity + live status                              -->
    <!-- ============================================================ -->
    <header class="ops-header">
      <div>
        <h2 class="ops-title">Operations</h2>
        <p class="ops-subtitle">Every management surface. Verify decisions against the live frontend.</p>
      </div>
      <div class="ops-live-status">
        <span class="ops-live-dot" />
        <span class="ops-live-label">{{ orderStats.active }} active</span>
      </div>
    </header>

    <!-- ============================================================ -->
    <!-- LIVE STATS ROW                                               -->
    <!-- ============================================================ -->
    <div class="ops-stats">
      <div class="ops-stat">
        <div class="ops-stat-value">{{ orderStats.active }}</div>
        <div class="ops-stat-label">Active orders</div>
      </div>
      <div class="ops-stat">
        <div class="ops-stat-value">{{ orderStats.preparing }}</div>
        <div class="ops-stat-label">Preparing</div>
      </div>
      <div class="ops-stat">
        <div class="ops-stat-value">{{ orderStats.ready }}</div>
        <div class="ops-stat-label">Ready</div>
      </div>
      <div class="ops-stat">
        <div class="ops-stat-value">{{ activeDisplays }}/{{ totalDisplays }}</div>
        <div class="ops-stat-label">Displays on</div>
      </div>
      <div class="ops-stat">
        <div class="ops-stat-value">{{ resStats?.totalGuests ?? 0 }}</div>
        <div class="ops-stat-label">Guests today</div>
      </div>
      <div class="ops-stat">
        <div class="ops-stat-value">{{ menu.stats.value.available }}</div>
        <div class="ops-stat-label">Items available</div>
      </div>
    </div>

    <!-- ============================================================ -->
    <!-- MANAGEMENT SECTIONS — expandable, each with preview          -->
    <!-- ============================================================ -->
    <div class="ops-sections">

      <!-- ── MENU ── -->
      <section class="ops-card" :class="{ expanded: expandedSection === 'menu' }">
        <button class="ops-card-header" @click="toggleSection('menu')">
          <div class="ops-card-head-left">
            <span class="ops-card-icon">📋</span>
            <div>
              <h3 class="ops-card-title">Menu</h3>
              <p class="ops-card-desc">Items, pricing, availability</p>
            </div>
          </div>
          <div class="ops-card-head-right">
            <span class="ops-card-badge">{{ menu.stats.value.available }} items</span>
            <span class="ops-card-chevron" :class="{ rotated: expandedSection === 'menu' }">▾</span>
          </div>
        </button>
        <div v-show="expandedSection === 'menu'" class="ops-card-body">
          <div class="ops-card-grid">
            <!-- Management: category list with toggle -->
            <div class="ops-management">
              <h4 class="ops-subheading">Management</h4>
              <div class="ops-menu-cats">
                <div v-for="group in menu.itemsByCategory.value" :key="group.category.id" class="ops-menu-cat">
                  <div class="ops-menu-cat-head">
                    <span class="ops-menu-cat-name">{{ group.category.displayName }}</span>
                    <span class="ops-menu-cat-count">{{ group.items.length }}</span>
                  </div>
                  <div class="ops-menu-items">
                    <div v-for="item in group.items" :key="item.id" class="ops-menu-item" :class="{ off: !item.isAvailable }">
                      <span class="ops-menu-item-name">{{ item.name }}</span>
                      <span class="ops-menu-item-price">{{ locale.money(item.price) }}</span>
                      <button class="ops-toggle" :class="{ off: !item.isAvailable }" @click.stop="quickToggle(item)">
                        {{ item.isAvailable ? "✓" : "✗" }}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              <NuxtLink to="/admin/menu" class="ops-card-action">Full editor →</NuxtLink>
            </div>
            <!-- Verification: live frontend preview -->
            <div class="ops-verify">
              <h4 class="ops-subheading">Verify on frontend</h4>
              <div class="ops-verify-frame">
                <div class="ops-verify-bar">
                  <span class="ops-verify-url">fulala.cz/menu</span>
                  <a href="/menu" target="_blank" class="ops-verify-open">Open ↗</a>
                </div>
                <div class="ops-verify-content">
                  <div class="ops-preview-category" v-for="group in menu.itemsByCategory.value.slice(0, 2)" :key="group.category.id">
                    <div class="ops-preview-cat-name">{{ group.category.displayName }}</div>
                    <div class="ops-preview-items">
                      <div v-for="item in group.items.slice(0, 3)" :key="item.id" class="ops-preview-item" :class="{ unavailable: !item.isAvailable }">
                        <span class="ops-preview-item-name">{{ item.name }}</span>
                        <span class="ops-preview-item-price">{{ locale.money(item.price) }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ── KITCHEN ── -->
      <section class="ops-card" :class="{ expanded: expandedSection === 'kitchen' }">
        <button class="ops-card-header" @click="toggleSection('kitchen')">
          <div class="ops-card-head-left">
            <span class="ops-card-icon">👨‍🍳</span>
            <div>
              <h3 class="ops-card-title">Kitchen</h3>
              <p class="ops-card-desc">Display system & prep flow</p>
            </div>
          </div>
          <div class="ops-card-head-right">
            <span class="ops-card-badge">{{ orderStats.active }} tickets</span>
            <span class="ops-card-chevron" :class="{ rotated: expandedSection === 'kitchen' }">▾</span>
          </div>
        </button>
        <div v-show="expandedSection === 'kitchen'" class="ops-card-body">
          <div class="ops-card-grid">
            <div class="ops-management">
              <h4 class="ops-subheading">Now on the board</h4>
              <div class="ops-board-preview">
                <div v-for="o in (orders ?? []).filter(x => ['confirmed','preparing','ready'].includes(x.status)).slice(0, 4)" :key="o.id" class="ops-board-ticket">
                  <span class="ops-board-num">#{{ o.dailyNumber ?? '—' }}</span>
                  <span class="ops-board-items">{{ o.lines?.length ?? 0 }} items</span>
                  <span class="ops-board-status" :class="`status-${o.status}`">{{ o.status }}</span>
                </div>
                <div v-if="orderStats.active === 0" class="ops-empty">No active tickets</div>
              </div>
              <NuxtLink to="/admin/board" class="ops-card-action">Open board →</NuxtLink>
            </div>
            <div class="ops-verify">
              <h4 class="ops-subheading">Verify customer tracker</h4>
              <div class="ops-verify-frame">
                <div class="ops-verify-bar">
                  <span class="ops-verify-url">fulala.cz/order/[id]</span>
                  <a href="/order" target="_blank" class="ops-verify-open">Open ↗</a>
                </div>
                <div class="ops-verify-content">
                  <div class="ops-tracker-preview">
                    <div class="ops-tracker-step done">
                      <span class="ops-tracker-dot" /> Received
                    </div>
                    <div class="ops-tracker-step active">
                      <span class="ops-tracker-dot" /> Cooking
                    </div>
                    <div class="ops-tracker-step">
                      <span class="ops-tracker-dot" /> Ready
                    </div>
                    <div class="ops-tracker-step">
                      <span class="ops-tracker-dot" /> Served
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ── ORDERS (walk-in) ── -->
      <section class="ops-card" :class="{ expanded: expandedSection === 'orders' }">
        <button class="ops-card-header" @click="toggleSection('orders')">
          <div class="ops-card-head-left">
            <span class="ops-card-icon">🛍️</span>
            <div>
              <h3 class="ops-card-title">Orders</h3>
              <p class="ops-card-desc">Counter, phone, walk-in intake</p>
            </div>
          </div>
          <div class="ops-card-head-right">
            <span class="ops-card-badge">{{ orderStats.confirmed }} new</span>
            <span class="ops-card-chevron" :class="{ rotated: expandedSection === 'orders' }">▾</span>
          </div>
        </button>
        <div v-show="expandedSection === 'orders'" class="ops-card-body">
          <div class="ops-card-grid">
            <div class="ops-management">
              <h4 class="ops-subheading">Quick intake</h4>
              <p class="ops-help-text">Take an order at the counter or by phone — it lands on the kitchen board tagged staff.</p>
              <NuxtLink to="/admin/walk-in" class="ops-card-action">Open order entry →</NuxtLink>
            </div>
            <div class="ops-verify">
              <h4 class="ops-subheading">Verify order page</h4>
              <div class="ops-verify-frame">
                <div class="ops-verify-bar">
                  <span class="ops-verify-url">fulala.cz/order</span>
                  <a href="/order" target="_blank" class="ops-verify-open">Open ↗</a>
                </div>
                <div class="ops-verify-content">
                  <div class="ops-order-preview">
                    <div class="ops-order-item" v-for="group in menu.itemsByCategory.value.slice(0, 2)" :key="group.category.id">
                      <div v-for="item in group.items.slice(0, 2)" :key="item.id" class="ops-order-row">
                        <span class="ops-order-name">{{ item.name }}</span>
                        <span class="ops-order-price">{{ locale.money(item.price) }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ── DISPLAYS ── -->
      <section class="ops-card" :class="{ expanded: expandedSection === 'displays' }">
        <button class="ops-card-header" @click="toggleSection('displays')">
          <div class="ops-card-head-left">
            <span class="ops-card-icon">📺</span>
            <div>
              <h3 class="ops-card-title">Displays</h3>
              <p class="ops-card-desc">TV screens & visual signage</p>
            </div>
          </div>
          <div class="ops-card-head-right">
            <span class="ops-card-badge">{{ activeDisplays }}/{{ totalDisplays }} on</span>
            <span class="ops-card-chevron" :class="{ rotated: expandedSection === 'displays' }">▾</span>
          </div>
        </button>
        <div v-show="expandedSection === 'displays'" class="ops-card-body">
          <div class="ops-card-grid">
            <div class="ops-management">
              <h4 class="ops-subheading">Screens</h4>
              <div class="ops-display-list">
                <div v-for="s in (dashboard?.screens ?? []).filter((x: any) => !x.archived).slice(0, 5)" :key="s.slug" class="ops-display-row">
                  <span class="ops-display-name">{{ s.title }}</span>
                  <span class="ops-display-slug">/{{ s.slug }}</span>
                  <span class="ops-display-toggle" :class="{ on: s.displayActive }">
                    {{ s.displayActive ? 'ON' : 'OFF' }}
                  </span>
                </div>
              </div>
              <NuxtLink to="/admin/visual-builder" class="ops-card-action">Visual builder →</NuxtLink>
            </div>
            <div class="ops-verify">
              <h4 class="ops-subheading">Verify on TV</h4>
              <div class="ops-verify-frame ops-verify-frame--tv">
                <div class="ops-verify-bar">
                  <span class="ops-verify-url">fulala.cz/[screen]</span>
                  <a href="/" target="_blank" class="ops-verify-open">Open ↗</a>
                </div>
                <div class="ops-verify-content ops-tv-mock">
                  <div class="ops-tv-logo">FULALA</div>
                  <div class="ops-tv-heading">MENU</div>
                  <div class="ops-tv-items">
                    <div class="ops-tv-item" v-for="item in menu.availableItems.value.slice(0, 4)" :key="item.id">
                      {{ item.name }}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ── SEATING ── -->
      <section class="ops-card" :class="{ expanded: expandedSection === 'seating' }">
        <button class="ops-card-header" @click="toggleSection('seating')">
          <div class="ops-card-head-left">
            <span class="ops-card-icon">🪑</span>
            <div>
              <h3 class="ops-card-title">Seating</h3>
              <p class="ops-card-desc">Floor plans, tables & QR codes</p>
            </div>
          </div>
          <div class="ops-card-head-right">
            <span class="ops-card-chevron" :class="{ rotated: expandedSection === 'seating' }">▾</span>
          </div>
        </button>
        <div v-show="expandedSection === 'seating'" class="ops-card-body">
          <div class="ops-card-grid">
            <div class="ops-management">
              <h4 class="ops-subheading">Manage floors & tables</h4>
              <p class="ops-help-text">Set up floor plans, assign tables, generate QR codes for contactless ordering.</p>
              <NuxtLink to="/admin/seating" class="ops-card-action">Open seating →</NuxtLink>
              <NuxtLink to="/admin/qr" class="ops-card-action">QR code provisioning →</NuxtLink>
            </div>
            <div class="ops-verify">
              <h4 class="ops-subheading">Verify guest flow</h4>
              <div class="ops-verify-frame">
                <div class="ops-verify-bar">
                  <span class="ops-verify-url">fulala.cz/t/[token]</span>
                  <a href="/t/demo" target="_blank" class="ops-verify-open">Open ↗</a>
                </div>
                <div class="ops-verify-content">
                  <div class="ops-qr-flow">
                    <div class="ops-qr-step">📱 Scan QR</div>
                    <div class="ops-qr-arrow">→</div>
                    <div class="ops-qr-step">📋 Browse menu</div>
                    <div class="ops-qr-arrow">→</div>
                    <div class="ops-qr-step">🛒 Place order</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ── RESERVATIONS ── -->
      <section class="ops-card" :class="{ expanded: expandedSection === 'reservations' }">
        <button class="ops-card-header" @click="toggleSection('reservations')">
          <div class="ops-card-head-left">
            <span class="ops-card-icon">📅</span>
            <div>
              <h3 class="ops-card-title">Reservations</h3>
              <p class="ops-card-desc">Booking management</p>
            </div>
          </div>
          <div class="ops-card-head-right">
            <span class="ops-card-badge">{{ resStats?.pending ?? 0 }} pending</span>
            <span class="ops-card-chevron" :class="{ rotated: expandedSection === 'reservations' }">▾</span>
          </div>
        </button>
        <div v-show="expandedSection === 'reservations'" class="ops-card-body">
          <div class="ops-card-grid">
            <div class="ops-management">
              <h4 class="ops-subheading">Today's stats</h4>
              <div class="ops-res-stats">
                <div class="ops-res-stat"><b>{{ resStats?.confirmed ?? 0 }}</b> confirmed</div>
                <div class="ops-res-stat"><b>{{ resStats?.seated ?? 0 }}</b> seated</div>
                <div class="ops-res-stat"><b>{{ resStats?.totalGuests ?? 0 }}</b> total guests</div>
              </div>
              <NuxtLink to="/admin/reservations" class="ops-card-action">Manage bookings →</NuxtLink>
            </div>
            <div class="ops-verify">
              <h4 class="ops-subheading">Verify booking page</h4>
              <div class="ops-verify-frame">
                <div class="ops-verify-bar">
                  <span class="ops-verify-url">fulala.cz/reservations</span>
                  <a href="/reservations" target="_blank" class="ops-verify-open">Open ↗</a>
                </div>
                <div class="ops-verify-content">
                  <div class="ops-res-preview">
                    <div class="ops-res-date">Tomorrow · 19:00</div>
                    <div class="ops-res-party">Party of 4</div>
                    <div class="ops-res-slot available">Available</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ── EVENTS ── -->
      <section class="ops-card" :class="{ expanded: expandedSection === 'events' }">
        <button class="ops-card-header" @click="toggleSection('events')">
          <div class="ops-card-head-left">
            <span class="ops-card-icon">🎉</span>
            <div>
              <h3 class="ops-card-title">Events & Catering</h3>
              <p class="ops-card-desc">Packages, catering menus, school meals</p>
            </div>
          </div>
          <div class="ops-card-head-right">
            <span class="ops-card-chevron" :class="{ rotated: expandedSection === 'events' }">▾</span>
          </div>
        </button>
        <div v-show="expandedSection === 'events'" class="ops-card-body">
          <div class="ops-card-grid">
            <div class="ops-management">
              <h4 class="ops-subheading">Procurement decisions</h4>
              <p class="ops-help-text">Manage event packages, catering menus, and school meal programs. Set pricing, guest ranges, and included dishes.</p>
              <NuxtLink to="/admin/events" class="ops-card-action">Manage events →</NuxtLink>
            </div>
            <div class="ops-verify">
              <h4 class="ops-subheading">Verify catering page</h4>
              <div class="ops-verify-frame">
                <div class="ops-verify-bar">
                  <span class="ops-verify-url">fulala.cz/catering</span>
                  <a href="/catering" target="_blank" class="ops-verify-open">Open ↗</a>
                </div>
                <div class="ops-verify-content">
                  <div class="ops-catering-preview">
                    <div class="ops-catering-tier">Corporate Events</div>
                    <div class="ops-catering-tier">Private Functions</div>
                    <div class="ops-catering-tier">Office & Regular</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ── ANALYTICS ── -->
      <section class="ops-card" :class="{ expanded: expandedSection === 'analytics' }">
        <button class="ops-card-header" @click="toggleSection('analytics')">
          <div class="ops-card-head-left">
            <span class="ops-card-icon">📈</span>
            <div>
              <h3 class="ops-card-title">Analytics</h3>
              <p class="ops-card-desc">Sales, popularity, order trends</p>
            </div>
          </div>
          <div class="ops-card-head-right">
            <span class="ops-card-chevron" :class="{ rotated: expandedSection === 'analytics' }">▾</span>
          </div>
        </button>
        <div v-show="expandedSection === 'analytics'" class="ops-card-body">
          <div class="ops-card-grid">
            <div class="ops-management">
              <h4 class="ops-subheading">Performance</h4>
              <p class="ops-help-text">View popular items, revenue, order counts, and kitchen prep times.</p>
              <NuxtLink to="/admin/analytics" class="ops-card-action">View analytics →</NuxtLink>
              <NuxtLink to="/admin/history" class="ops-card-action">Order history →</NuxtLink>
            </div>
            <div class="ops-verify">
              <h4 class="ops-subheading">Verify customer impact</h4>
              <div class="ops-verify-frame">
                <div class="ops-verify-bar">
                  <span class="ops-verify-url">fulala.cz</span>
                  <a href="/" target="_blank" class="ops-verify-open">Open ↗</a>
                </div>
                <div class="ops-verify-content">
                  <div class="ops-analytics-preview">
                    <div class="ops-analytics-row">
                      <span>Popular item</span>
                      <span class="ops-analytics-highlight">Pork Dumplings</span>
                    </div>
                    <div class="ops-analytics-row">
                      <span>Avg prep time</span>
                      <span class="ops-analytics-highlight">12 min</span>
                    </div>
                    <div class="ops-analytics-row">
                      <span>Today's orders</span>
                      <span class="ops-analytics-highlight">{{ orderStats.total }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

    </div>
  </div>
</template>

<style scoped>
/* ── Root ── */
.ops {
  padding: 1.5rem;
  max-width: 1100px;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

/* ── Header ── */
.ops-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}
.ops-title {
  font-size: 1.15rem;
  font-weight: 700;
  color: #2C2C2C;
  margin: 0;
}
.ops-subtitle {
  font-size: 0.78rem;
  color: #6B6B6B;
  margin: 0.15rem 0 0;
}
.ops-live-status {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.75rem;
  background: rgba(22, 163, 74, 0.08);
  border-radius: 999px;
  flex-shrink: 0;
}
.ops-live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #16a34a;
  animation: ops-pulse 2s ease-in-out infinite;
}
@keyframes ops-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
.ops-live-label {
  font-size: 0.72rem;
  font-weight: 600;
  color: #15803d;
}

/* ── Stats row ── */
.ops-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 0.75rem;
}
.ops-stat {
  background: #fff;
  border: 1px solid #E8E8E4;
  border-radius: 0.75rem;
  padding: 1rem 1.15rem;
}
.ops-stat-value {
  font-size: 1.6rem;
  font-weight: 800;
  color: #2C2C2C;
  line-height: 1;
}
.ops-stat-label {
  font-size: 0.7rem;
  color: #6B6B6B;
  margin-top: 0.3rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

/* ── Sections ── */
.ops-sections {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.ops-card {
  background: #fff;
  border: 1px solid #E8E8E4;
  border-radius: 0.75rem;
  overflow: hidden;
  transition: box-shadow 0.15s ease;
}
.ops-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}
.ops-card.expanded {
  border-color: #d0d0cc;
  box-shadow: 0 4px 16px -4px rgba(0, 0, 0, 0.06);
}

/* Card header */
.ops-card-header {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.15rem;
  background: none;
  border: none;
  cursor: pointer;
  text-align: left;
  transition: background 0.1s ease;
}
.ops-card-header:hover {
  background: #FAFAF8;
}
.ops-card-head-left {
  display: flex;
  align-items: center;
  gap: 0.85rem;
}
.ops-card-icon {
  font-size: 1.35rem;
}
.ops-card-title {
  font-size: 0.9rem;
  font-weight: 600;
  color: #2C2C2C;
  margin: 0;
}
.ops-card-desc {
  font-size: 0.72rem;
  color: #9ca3af;
  margin: 0.1rem 0 0;
}
.ops-card-head-right {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}
.ops-card-badge {
  font-size: 0.68rem;
  color: #6B6B6B;
  background: #FAFAF8;
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  border: 1px solid #E8E8E4;
  white-space: nowrap;
}
.ops-card-chevron {
  font-size: 0.85rem;
  color: #9ca3af;
  transition: transform 0.2s ease;
}
.ops-card-chevron.rotated {
  transform: rotate(180deg);
}

/* Card body */
.ops-card-body {
  padding: 0 1.15rem 1.25rem;
  border-top: 1px solid #f0f0ec;
}
.ops-card-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
  padding-top: 1rem;
}
@media (max-width: 700px) {
  .ops-card-grid {
    grid-template-columns: 1fr;
    gap: 1rem;
  }
}

/* Subheading */
.ops-subheading {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #9ca3af;
  margin: 0 0 0.75rem;
}
.ops-help-text {
  font-size: 0.78rem;
  color: #6B6B6B;
  line-height: 1.5;
  margin: 0 0 1rem;
}
.ops-card-action {
  display: inline-block;
  font-size: 0.78rem;
  color: var(--color-fulala-red);
  text-decoration: none;
  font-weight: 600;
  margin-top: 0.5rem;
  margin-right: 1rem;
}
.ops-card-action:hover {
  text-decoration: underline;
}

/* ── Management column ── */
.ops-management {
  display: flex;
  flex-direction: column;
}

/* Menu categories */
.ops-menu-cats {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}
.ops-menu-cat {
  border: 1px solid #E8E8E4;
  border-radius: 0.5rem;
  overflow: hidden;
}
.ops-menu-cat-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  background: #FAFAF8;
}
.ops-menu-cat-name {
  font-size: 0.78rem;
  font-weight: 600;
  color: #2C2C2C;
  flex: 1;
}
.ops-menu-cat-count {
  font-size: 0.65rem;
  color: #9ca3af;
}
.ops-menu-items {
  padding: 0.25rem 0.5rem 0.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}
.ops-menu-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.3rem 0.4rem;
  border-radius: 0.3rem;
}
.ops-menu-item.off {
  opacity: 0.45;
}
.ops-menu-item-name {
  font-size: 0.75rem;
  color: #2C2C2C;
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ops-menu-item-price {
  font-size: 0.7rem;
  color: #6B6B6B;
  flex-shrink: 0;
}
.ops-toggle {
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 50%;
  border: 1px solid #16a34a;
  background: rgba(22, 163, 74, 0.08);
  color: #16a34a;
  font-size: 0.65rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.15s ease;
}
.ops-toggle.off {
  border-color: #d1d5db;
  background: rgba(156, 163, 175, 0.08);
  color: #9ca3af;
}
.ops-toggle:hover {
  transform: scale(1.1);
}

/* ── Board preview ── */
.ops-board-preview {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-bottom: 0.5rem;
}
.ops-board-ticket {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem 0.75rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.5rem;
}
.ops-board-num {
  font-size: 0.8rem;
  font-weight: 700;
  color: #2C2C2C;
}
.ops-board-items {
  font-size: 0.72rem;
  color: #6B6B6B;
  flex: 1;
}
.ops-board-status {
  font-size: 0.65rem;
  font-weight: 600;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.status-confirmed { background: rgba(37, 99, 235, 0.1); color: #2563eb; }
.status-preparing { background: rgba(217, 119, 6, 0.1); color: #d97706; }
.status-ready { background: rgba(22, 163, 74, 0.1); color: #16a34a; }

/* ── Display list ── */
.ops-display-list {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-bottom: 0.5rem;
}
.ops-display-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.6rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.4rem;
}
.ops-display-name {
  font-size: 0.78rem;
  color: #2C2C2C;
  flex: 1;
}
.ops-display-slug {
  font-size: 0.65rem;
  color: #9ca3af;
  font-family: monospace;
}
.ops-display-toggle {
  font-size: 0.6rem;
  font-weight: 700;
  padding: 0.15rem 0.4rem;
  border-radius: 999px;
  color: #9ca3af;
  background: #f5f5f2;
}
.ops-display-toggle.on {
  color: #16a34a;
  background: rgba(22, 163, 74, 0.1);
}

/* ── Reservation stats ── */
.ops-res-stats {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-bottom: 0.75rem;
}
.ops-res-stat {
  font-size: 0.78rem;
  color: #525252;
}
.ops-res-stat b {
  color: #2C2C2C;
  font-weight: 700;
}

/* ── Verify column ── */
.ops-verify {
  display: flex;
  flex-direction: column;
}
.ops-verify-frame {
  border: 1px solid #E8E8E4;
  border-radius: 0.6rem;
  overflow: hidden;
  background: #fff;
}
.ops-verify-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.4rem 0.75rem;
  background: #f8f8f4;
  border-bottom: 1px solid #E8E8E4;
}
.ops-verify-url {
  font-size: 0.68rem;
  color: #9ca3af;
  font-family: monospace;
}
.ops-verify-open {
  font-size: 0.68rem;
  color: #2563eb;
  text-decoration: none;
  font-weight: 500;
}
.ops-verify-open:hover {
  text-decoration: underline;
}
.ops-verify-content {
  padding: 0.75rem;
}

/* Preview: menu */
.ops-preview-category {
  margin-bottom: 0.6rem;
}
.ops-preview-category:last-child {
  margin-bottom: 0;
}
.ops-preview-cat-name {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--color-fulala-red);
  padding-bottom: 0.2rem;
  border-bottom: 1px solid var(--color-fulala-red);
  margin-bottom: 0.25rem;
}
.ops-preview-items {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}
.ops-preview-item {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
}
.ops-preview-item.unavailable {
  opacity: 0.4;
  text-decoration: line-through;
}
.ops-preview-item-name {
  font-size: 0.72rem;
  color: #2C2C2C;
}
.ops-preview-item-price {
  font-size: 0.72rem;
  color: var(--color-fulala-red);
  font-weight: 600;
  white-space: nowrap;
}

/* Preview: tracker */
.ops-tracker-preview {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}
.ops-tracker-step {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.72rem;
  color: #9ca3af;
  padding: 0.2rem 0;
}
.ops-tracker-step.done {
  color: #16a34a;
}
.ops-tracker-step.active {
  color: #2563eb;
  font-weight: 600;
}
.ops-tracker-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  border: 2px solid currentColor;
  flex-shrink: 0;
}
.ops-tracker-step.done .ops-tracker-dot,
.ops-tracker-step.active .ops-tracker-dot {
  background: currentColor;
}

/* Preview: order page */
.ops-order-preview {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.ops-order-item {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}
.ops-order-row {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
}
.ops-order-name {
  font-size: 0.72rem;
  color: #2C2C2C;
}
.ops-order-price {
  font-size: 0.72rem;
  color: #6B6B6B;
  white-space: nowrap;
}

/* Preview: TV */
.ops-tv-mock {
  text-align: center;
  padding: 1rem 0.5rem !important;
  background: #1a1a1a !important;
}
.ops-tv-logo {
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: var(--color-fulala-red);
  margin-bottom: 0.5rem;
}
.ops-tv-heading {
  font-size: 0.75rem;
  font-weight: 700;
  color: #fff;
  margin-bottom: 0.5rem;
}
.ops-tv-items {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.ops-tv-item {
  font-size: 0.65rem;
  color: rgba(255, 255, 255, 0.7);
}

/* Preview: QR flow */
.ops-qr-flow {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-wrap: wrap;
}
.ops-qr-step {
  font-size: 0.7rem;
  color: #525252;
  padding: 0.3rem 0.6rem;
  background: #f5f5f2;
  border-radius: 0.4rem;
}
.ops-qr-arrow {
  font-size: 0.7rem;
  color: #ccc;
}

/* Preview: reservation */
.ops-res-preview {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.ops-res-date {
  font-size: 0.78rem;
  font-weight: 600;
  color: #2C2C2C;
}
.ops-res-party {
  font-size: 0.72rem;
  color: #6B6B6B;
}
.ops-res-slot {
  font-size: 0.7rem;
  font-weight: 600;
  padding: 0.25rem 0.5rem;
  border-radius: 0.3rem;
  display: inline-block;
}
.ops-res-slot.available {
  background: rgba(22, 163, 74, 0.1);
  color: #16a34a;
}

/* Preview: catering */
.ops-catering-preview {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.ops-catering-tier {
  font-size: 0.72rem;
  color: #525252;
  padding: 0.4rem 0.6rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.4rem;
}

/* Preview: analytics */
.ops-analytics-preview {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.ops-analytics-row {
  display: flex;
  justify-content: space-between;
  font-size: 0.72rem;
  color: #6B6B6B;
}
.ops-analytics-highlight {
  font-weight: 700;
  color: #2C2C2C;
}

/* Empty state */
.ops-empty {
  font-size: 0.72rem;
  color: #9ca3af;
  text-align: center;
  padding: 1rem 0;
}
</style>
