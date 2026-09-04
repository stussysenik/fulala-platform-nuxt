<script setup lang="ts">
// ============================================================================
// Admin dashboard — the command center. Staff OS home: live board + stats +
// quick actions + live menu items from the database.
// ============================================================================
import { useAuth } from '~/composables/useAuth.ts'
import { useLocale } from '~/composables/useLocale.ts'
import { useMenuStore } from '~/composables/useMenuStore.ts'
import type { MenuItem, Order } from '~/utils/types.ts'

definePageMeta({ layout: 'admin' })

const auth = useAuth()
const _locale = useLocale()
const router = useRouter()
const menu = useMenuStore()

onMounted(async () => {
  await auth.fetchMe()
  if (!auth.isAuthenticated.value) router.push('/admin/login')
  await menu.load()
})

const { data: orders } = await useFetch<Order[]>('/api/orders')

const _orderStats = computed(() => {
  const all = orders.value ?? []
  const active = all.filter(o => !['served', 'collected', 'cancelled'].includes(o.status))
  return {
    total: all.length,
    active: active.length,
    preparing: all.filter(o => o.status === 'preparing').length,
    ready: all.filter(o => o.status === 'ready').length,
  }
})

const _quickActions = [
  { to: '/admin/board', icon: '👨‍🍳', labelKey: 'admin.board', desc: 'Kitchen display system' },
  { to: '/admin/walk-in', icon: '🛍️', labelKey: 'admin.walkIn', desc: 'Counter & phone orders' },
  {
    to: '/admin/menu',
    icon: '📋',
    labelKey: 'admin.menuEditor',
    desc: 'Edit dishes, prices, availability',
  },
  {
    to: '/admin/visual-builder',
    icon: '🎨',
    labelKey: 'admin.visualBuilder',
    desc: 'Design storefront screens',
  },
  { to: '/admin/qr', icon: '📱', labelKey: 'admin.qrCodes', desc: 'Provision table QR codes' },
  { to: '/admin/seating', icon: '🪑', labelKey: 'admin.seating', desc: 'Floor plans & table map' },
  {
    to: '/admin/reservations',
    icon: '📅',
    labelKey: 'admin.reservations',
    desc: 'Booking management',
  },
  { to: '/admin/analytics', icon: '📈', labelKey: 'admin.analytics', desc: 'Sales & performance' },
  {
    to: '/admin/history',
    icon: '🕘',
    labelKey: 'admin.historyTitle',
    desc: 'Order ledger & trends',
  },
]

const expandedCategory = ref<string | null>(null)

function _toggleCategory(catId: string) {
  expandedCategory.value = expandedCategory.value === catId ? null : catId
}

async function _quickToggle(item: MenuItem) {
  await menu.toggleAvailable(item.id)
}
</script>

<template>
  <div class="dash">
    <!-- Stats row -->
    <div class="dash-stats">
      <div class="dash-stat">
        <div class="dash-stat-value">{{ orderStats.active }}</div>
        <div class="dash-stat-label">Active orders</div>
        <div class="dash-stat-dot dot-blue" />
      </div>
      <div class="dash-stat">
        <div class="dash-stat-value">{{ orderStats.preparing }}</div>
        <div class="dash-stat-label">Preparing</div>
        <div class="dash-stat-dot dot-amber" />
      </div>
      <div class="dash-stat">
        <div class="dash-stat-value">{{ orderStats.ready }}</div>
        <div class="dash-stat-label">Ready to serve</div>
        <div class="dash-stat-dot dot-green" />
      </div>
      <div class="dash-stat">
        <div class="dash-stat-value">{{ orderStats.total }}</div>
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

    <!-- Live menu items — matches database + menu.fulala.cz state -->
    <h2 class="dash-section-title">Menu items</h2>
    <div class="dash-menu-stats">
      <span class="dash-menu-stat">{{ menu.stats.value.available }} available</span>
      <span class="dash-menu-stat">{{ menu.stats.value.unavailable }} unavailable</span>
      <span class="dash-menu-stat">{{ menu.stats.value.categories }} categories</span>
      <NuxtLink to="/admin/menu" class="dash-menu-manage">Manage →</NuxtLink>
    </div>
    <div class="dash-menu-cats">
      <div
        v-for="group in menu.itemsByCategory.value"
        :key="group.category.id"
        class="dash-menu-cat"
        :class="{ expanded: expandedCategory === group.category.id }"
      >
        <button class="dash-menu-cat-header" @click="toggleCategory(group.category.id)">
          <span class="dash-menu-cat-name">{{ group.category.displayName }}</span>
          <span class="dash-menu-cat-count">{{ group.items.length }}</span>
          <span class="dash-menu-cat-chevron">▾</span>
        </button>
        <div v-show="expandedCategory === group.category.id" class="dash-menu-items">
          <div
            v-for="item in group.items"
            :key="item.id"
            class="dash-menu-item"
            :class="{ unavailable: !item.isAvailable }"
          >
            <div class="dash-menu-item-img">
              <img
                v-if="item.imageUrl"
                :src="item.imageUrl"
                :alt="item.name"
              />
              <span v-else class="dash-menu-item-emoji">{{ item.signatureEmoji || "🍜" }}</span>
            </div>
            <span class="dash-menu-item-name">{{ item.name }}</span>
            <span class="dash-menu-item-price">{{ locale.money(item.price) }}</span>
            <button
              class="dash-menu-item-toggle"
              :class="{ off: !item.isAvailable }"
              @click.stop="quickToggle(item)"
            >
              {{ item.isAvailable ? "✓" : "✗" }}
            </button>
          </div>
        </div>
      </div>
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

/* ── Live menu items on dashboard ── */
.dash-menu-stats {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1rem;
  flex-wrap: wrap;
}
.dash-menu-stat {
  font-size: 0.75rem;
  color: #6B6B6B;
  background: #FAFAF8;
  padding: 0.25rem 0.65rem;
  border-radius: 999px;
  border: 1px solid #E8E8E4;
}
.dash-menu-manage {
  font-size: 0.75rem;
  color: var(--color-fulala-red);
  text-decoration: none;
  font-weight: 600;
  margin-left: auto;
}
.dash-menu-manage:hover {
  text-decoration: underline;
}

.dash-menu-cats {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 2rem;
}
.dash-menu-cat {
  background: #fff;
  border: 1px solid #E8E8E4;
  border-radius: 0.75rem;
  overflow: hidden;
}
.dash-menu-cat-header {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  background: none;
  border: none;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s ease;
}
.dash-menu-cat-header:hover {
  background: #FAFAF8;
}
.dash-menu-cat-name {
  font-size: 0.85rem;
  font-weight: 600;
  color: #2C2C2C;
  flex: 1;
}
.dash-menu-cat-count {
  font-size: 0.7rem;
  color: #9ca3af;
  background: #FAFAF8;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
}
.dash-menu-cat-chevron {
  font-size: 0.8rem;
  color: #9ca3af;
  transition: transform 0.2s ease;
}
.dash-menu-cat.expanded .dash-menu-cat-chevron {
  transform: rotate(180deg);
}

.dash-menu-items {
  padding: 0.25rem 0.75rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.dash-menu-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem 0.6rem;
  border-radius: 0.4rem;
  transition: background 0.1s ease;
}
.dash-menu-item:hover {
  background: #FAFAF8;
}
.dash-menu-item.unavailable {
  opacity: 0.45;
}
.dash-menu-item-img {
  width: 1.8rem;
  height: 1.8rem;
  border-radius: 0.3rem;
  overflow: hidden;
  flex-shrink: 0;
  border: 1px solid #E8E8E4;
  background: #FAFAF8;
}
.dash-menu-item-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.dash-menu-item-emoji {
  font-size: 1rem;
  width: 1.8rem;
  height: 1.8rem;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: linear-gradient(135deg, #faf8f0 0%, #f0ece4 100%);
  border-radius: 0.3rem;
  border: 1px solid #E8E8E4;
}
.dash-menu-item-name {
  font-size: 0.8rem;
  color: #2C2C2C;
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dash-menu-item-price {
  font-size: 0.75rem;
  color: #6B6B6B;
  font-weight: 500;
  flex-shrink: 0;
}
.dash-menu-item-toggle {
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 50%;
  border: 1px solid #16a34a;
  background: rgba(22, 163, 74, 0.08);
  color: #16a34a;
  font-size: 0.75rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.15s ease;
}
.dash-menu-item-toggle.off {
  border-color: #d1d5db;
  background: rgba(156, 163, 175, 0.08);
  color: #9ca3af;
}
.dash-menu-item-toggle:hover {
  transform: scale(1.1);
}
</style>
