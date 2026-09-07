<script setup lang="ts">
// Paper-folded admin shell — the staff OS feels like opening an origami window.
// Every page is a square "paper panel" that unfolds into view.

import { useActor } from '~/composables/useActor.ts'
import { useAuth } from '~/composables/useAuth.ts'
import { useLocale } from '~/composables/useLocale.ts'
import { useNavCustomization } from '~/composables/useNavCustomization.ts'
import { useWhiteLabel } from '~/composables/useWhiteLabel.ts'

const auth = useAuth()
const locale = useLocale()
const nav = useNavCustomization()
const brand = useWhiteLabel()
const actor = useActor()
const router = useRouter()
const route = useRoute()
const authReady = ref(false)
const sidebarCollapsed = ref(false)

const localeLabels: Record<string, string> = { en: 'EN', cs: 'CS', zh: '中文' }

onMounted(async () => {
  await auth.fetchMe()
  if (!auth.isAuthenticated.value && route.path !== '/admin/login') {
    router.push('/admin/login')
    return
  }
  // Set actor from authenticated user
  if (auth.user.value) {
    actor.setActor(auth.user.value.role, auth.user.value.name, 'store-main')
  }
  // Verify actor can access current route
  const required = route.meta.capability as string | undefined
  if (required && !actor.can(required as any)) {
    router.push('/admin')
    return
  }
  authReady.value = true
  // Restore sidebar collapsed state
  const saved = localStorage.getItem('fulala:admin-sidebar-collapsed')
  if (saved === '1') sidebarCollapsed.value = true
  // Mobile always collapses — through the same class as the toggle (1 source of truth)
  applyMobileCollapse()
  window.addEventListener('resize', applyMobileCollapse)
})
onUnmounted(() => {
  window.removeEventListener('resize', applyMobileCollapse)
})

function toggleSidebar() {
  sidebarCollapsed.value = !sidebarCollapsed.value
  localStorage.setItem('fulala:admin-sidebar-collapsed', sidebarCollapsed.value ? '1' : '0')
}
function applyMobileCollapse() {
  // Mobile always uses the collapsed rail. Drive it through the same class as
  // the toggle so there's ONE definition of "collapsed" (no duplicate rules).
  // Only ever FORCE collapse on mobile — never force-expand, so the user's
  // toggle state + localStorage are respected on desktop across resizes.
  if (window.innerWidth <= 640) sidebarCollapsed.value = true
}

// Derive page title from visible nav items
const pageTitle = computed(() => {
  const match = nav.visibleItems.value.find(
    n => route.path === n.to || route.path.startsWith(`${n.to}/`),
  )
  return match ? match.customLabel || locale.t(match.labelKey) : brand.settings.value.logoAlt
})

async function handleLogout() {
  await auth.logout()
  router.push('/admin/login')
}
</script>

<template>
  <div class="paper-app">
    <!-- Auth gate overlay: non-destructive overlay so NuxtPage/slot is never unmounted -->
    <div v-if="!authReady" class="paper-auth-loading">
      <PhIcon name="PhSpinner" :size="28" class="paper-auth-spinner" />
    </div>
    <div class="paper-app-inner" :class="{ 'paper-app-inner--collapsed': sidebarCollapsed }">
      <!-- Fold stripes (origami creases) -->
      <div class="paper-creases">
        <div class="crease crease-1" />
        <div class="crease crease-2" />
        <div class="crease crease-3" />
        <div class="crease crease-4" />
      </div>

      <!-- Sidebar — the "folded edge" with grouped IA + white-label brand -->
      <aside class="paper-sidebar">
        <!-- Store switcher (multi-store) -->
        <AdminStoreSwitcher />

        <!-- Actor presence: who's operating right now -->
        <div v-if="actor.actor.value" class="paper-actor">
          <span class="paper-actor-dot" :class="`paper-actor-dot--${actor.role.value}`" />
          <div class="paper-actor-info">
            <span class="paper-actor-name">{{ actor.actor.value.name }}</span>
            <span class="paper-actor-role">{{ actor.role.value }}</span>
          </div>
        </div>

        <div class="paper-sidebar-brand">
          <img
            :src="brand.settings.value.logoUrl"
            :alt="brand.settings.value.logoAlt"
            class="paper-logo"
            :style="{ width: brand.settings.value.logoSize + 'px', height: brand.settings.value.logoSize + 'px' }"
          />
          <span class="paper-brand-name">{{ brand.settings.value.logoAlt }}</span>
        </div>
        <nav class="paper-nav">
          <template v-for="group in nav.groupedItems.value" :key="group.section.id">
            <div class="paper-nav-section">
              <span class="paper-nav-section-label">{{ group.section.label }}</span>
              <NuxtLink
                v-for="item in group.items"
                :key="item.id"
                :to="item.to"
                class="paper-nav-item"
                active-class="paper-nav-active"
              >
                <PhIcon :name="item.icon" :size="17" class="paper-nav-icon" />
                <span class="paper-nav-label">{{ item.customLabel || locale.t(item.labelKey) }}</span>
              </NuxtLink>
            </div>
          </template>
          <div class="paper-nav-section paper-nav-section-settings">
            <NuxtLink
              to="/admin/settings"
              class="paper-nav-item"
              active-class="paper-nav-active"
            >
              <PhIcon name="PhGear" :size="17" class="paper-nav-icon" />
              <span class="paper-nav-label">Settings</span>
            </NuxtLink>
          </div>
        </nav>
        <div class="paper-sidebar-footer">
          <!-- Locale switcher -->
          <div class="paper-locale-switch">
            <button
              v-for="l in ['en', 'cs', 'zh'] as const"
              :key="l"
              class="paper-locale-btn"
              :class="{ 'paper-locale-btn-active': locale.locale.value === l }"
              @click="locale.setLocale(l)"
            >
              {{ localeLabels[l] }}
            </button>
          </div>
          <NuxtLink to="/" class="paper-back-link">← Customer view</NuxtLink>
          <template v-if="auth.isAuthenticated.value">
            <button class="paper-logout" @click="handleLogout">
              <PhIcon name="PhSignOut" :size="14" /><span class="paper-logout-text"> Sign out</span>
            </button>
          </template>
          <template v-else>
            <NuxtLink to="/admin/login" class="paper-login">
              <PhIcon name="PhSignIn" :size="14" /><span class="paper-login-text"> Staff Login</span>
            </NuxtLink>
          </template>
        </div>
      </aside>

      <!-- Collapse toggle: sits on the sidebar's right edge, extends right into main.
           A sibling of <aside> (NOT a child) so sidebar's overflow:hidden can't clip it. -->
      <button
        class="paper-sidebar-toggle"
        :class="{ 'paper-sidebar-toggle--collapsed': sidebarCollapsed }"
        :title="sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'"
        :aria-label="sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'"
        :aria-expanded="!sidebarCollapsed"
        @click="toggleSidebar"
      >
        <PhIcon :name="sidebarCollapsed ? 'PhCaretDoubleRight' : 'PhCaretDoubleLeft'" :size="12" />
      </button>

      <!-- Main content — the "unfolded paper" -->
      <main class="paper-main">
        <div class="paper-page">
          <div class="paper-corner-fold" />
          <div class="paper-content">
            <PaperBreadcrumb />
            <div class="paper-content-scroll">
              <slot />
            </div>
          </div>
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
@property --sidebar-width {
  syntax: '<length>';
  inherits: true;
  initial-value: 14rem;
}

/* ── Origami app shell ── */
.paper-app {
  min-height: 100vh;
  position: relative;
}
.paper-app-inner {
  height: 100vh;
  display: flex;
  overflow: hidden;
  background: linear-gradient(135deg, #f8f6f0 0%, #f0ece4 50%, #ebe5db 100%);
  position: relative;
  /* Sidebar width token — toggled by the collapse button. Defaults to expanded. */
  --sidebar-width: 14rem;
}
.paper-app-inner--collapsed {
  --sidebar-width: 3.5rem;
}

/* ── Crease lines (paper fold marks) ── */
.paper-creases {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
}
.crease {
  position: absolute;
  background: linear-gradient(90deg, transparent 0%, rgba(0,0,0,0.03) 50%, transparent 100%);
}
.crease-1 { top: 0; bottom: 0; left: var(--sidebar-width); width: 1px; transition: left 0.25s ease; }
.crease-2 { top: 0; bottom: 0; left: 50%; width: 1px; opacity: 0.5; }
.crease-3 { left: 0; right: 0; top: 4rem; height: 1px; }
.crease-4 { left: 0; right: 0; bottom: 3rem; height: 1px; opacity: 0.5; }

/* ── Actor presence ── */
.paper-actor {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.85rem 1rem;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
  background: rgba(255, 255, 255, 0.5);
  flex-shrink: 0;
}
.paper-actor-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}
.paper-actor-dot--owner { background: var(--color-fulala-red); }
.paper-actor-dot--manager { background: #d97706; }
.paper-actor-dot--kitchen { background: #16a34a; }
.paper-actor-dot--waiter { background: #2563eb; }
.paper-actor-dot--guest { background: #7c3aed; }
.paper-actor-info {
  display: flex;
  flex-direction: column;
  gap: 0.05rem;
  min-width: 0;
}
.paper-actor-name {
  font-size: 0.78rem;
  font-weight: 600;
  color: #2C2C2C;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.paper-actor-role {
  font-size: 0.62rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #9ca3af;
}

/* ── Sidebar ── */
.paper-sidebar {
  width: var(--sidebar-width);
  height: 100vh;
  overflow: hidden;
  flex-shrink: 0;
  transition: width 0.25s ease;
  background: rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(8px);
  border-right: 1px solid rgba(0, 0, 0, 0.06);
  display: flex;
  flex-direction: column;
  position: sticky;
  top: 0;
  align-self: flex-start;
  z-index: 10;
  box-shadow: 2px 0 12px -4px rgba(0, 0, 0, 0.04);
  contain: layout style;
  container-type: inline-size;
  container-name: sidebar;
}
.paper-sidebar-brand {
  padding: 1.5rem 1rem 1.25rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
  flex-shrink: 0;
}
.paper-logo {
  border-radius: 50%;
  object-fit: cover;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  transition: transform 0.3s ease;
}
.paper-logo:hover {
  transform: scale(1.08) rotate(3deg);
}
.paper-brand-name {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #2C2C2C;
}

.paper-nav {
  flex: 1 1 0%;
  padding: 0.5rem 0.6rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  overflow-y: auto;
  overflow-x: hidden;
  /* Floor: a flex item with overflow:auto gets an automatic min-height of 0, so when
     the fixed chrome (actor + brand + footer ~315px) eats the viewport, the nav would
     collapse to a ~20px sliver holding 668px of invisible items. This floor guarantees
     a usable scroll container at ANY viewport height. */
  min-height: 150px;
  scrollbar-gutter: stable;
}

/* ── Nav sections (grouped IA) ── */
.paper-nav-section {
  display: flex;
  flex-direction: column;
  gap: 0.06rem;
  padding-top: 0.75rem;
}
.paper-nav-section:first-child {
  padding-top: 0.25rem;
}
.paper-nav-section-label {
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #777;
  padding: 0.4rem 0.85rem 0.25rem;
}
.paper-nav-section-settings {
  margin-top: auto;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
  padding-top: 0.5rem;
}
.paper-nav-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.6rem 0.85rem;
  border-radius: 0.5rem;
  text-decoration: none;
  color: #525252;
  font-size: 0.85rem;
  font-weight: 500;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
  border-left: 3px solid transparent;
}
.paper-nav-item:hover {
  background: rgba(232, 54, 54, 0.06);
  color: #2C2C2C;
}
.paper-nav-active {
  background: rgba(232, 54, 54, 0.08) !important;
  border-left-color: #E83636 !important;
  color: #E83636 !important;
  font-weight: 600;
}
.paper-nav-icon {
  width: 1.2rem;
  height: 1.2rem;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.paper-nav-label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.paper-sidebar-footer {
  padding: 0.75rem;
  border-top: 1px solid rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  flex-shrink: 0;
}

/* ── Locale switcher ── */
.paper-locale-switch {
  display: flex;
  border-radius: 0.4rem;
  overflow: hidden;
  border: 1px solid rgba(0, 0, 0, 0.06);
}
.paper-locale-btn {
  flex: 1;
  padding: 0.35rem 0;
  border: none;
  background: transparent;
  font-size: 0.68rem;
  font-weight: 600;
  color: #9ca3af;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}
.paper-locale-btn:hover {
  background: rgba(0, 0, 0, 0.04);
  color: #525252;
}
.paper-locale-btn-active {
  background: #E83636;
  color: #fff;
}
.paper-back-link {
  font-size: 0.72rem;
  color: #6B6B6B;
  text-decoration: none;
  padding: 0.4rem 0.6rem;
  border-radius: 0.4rem;
  transition: background 0.15s ease, color 0.15s ease;
}
.paper-back-link:hover {
  background: rgba(0, 0, 0, 0.04);
  color: #2C2C2C;
}
.paper-logout {
  background: none;
  border: 1px solid #E8E8E4;
  border-radius: 0.4rem;
  padding: 0.4rem 0.6rem;
  font-size: 0.72rem;
  color: #6B6B6B;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  justify-content: center;
}
.paper-logout:hover {
  border-color: #E83636;
  color: #E83636;
}

/* ── Staff login (shown in sidebar footer when not authenticated) ── */
.paper-login {
  background: none;
  border: 1px solid #E8E8E4;
  border-radius: 0.4rem;
  padding: 0.4rem 0.6rem;
  font-size: 0.72rem;
  color: #16a34a;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  justify-content: center;
  text-decoration: none;
  font-family: inherit;
}
.paper-login:hover {
  border-color: #16a34a;
  color: #15803d;
}

/* ── Sidebar collapse toggle (sibling of <aside>, not a child — avoids overflow clipping).
     position:fixed pins it to the viewport so it tracks the sidebar edge at every scroll offset. ── */
.paper-sidebar-toggle {
  position: fixed;
  left: calc(var(--sidebar-width) - 0.75rem);
  top: 50vh;
  transform: translateY(-50%);
  z-index: 20;
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(4px);
  border: 1px solid rgba(0, 0, 0, 0.08);
  box-shadow: 0 2px 8px -2px rgba(0, 0, 0, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #6B6B6B;
  cursor: pointer;
  transition: left 0.25s ease, color 0.15s ease, box-shadow 0.15s ease;
}
.paper-sidebar-toggle:hover {
  color: #E83636;
  box-shadow: 0 2px 12px -2px rgba(0, 0, 0, 0.18);
}
.paper-sidebar-toggle:active {
  transform: translateY(-50%) scale(0.92);
}

/* ── Collapsed sidebar: icon-only rail ── */
.paper-app-inner--collapsed .paper-actor { display: none; }
.paper-app-inner--collapsed .paper-sidebar-brand { padding: 0.75rem 0.5rem; }
.paper-app-inner--collapsed .paper-brand-name { display: none; }
.paper-app-inner--collapsed .paper-logo { width: 2.25rem !important; height: 2.25rem !important; }
.paper-app-inner--collapsed .paper-nav-section-label { display: none; }
.paper-app-inner--collapsed .paper-nav-label { display: none; }
.paper-app-inner--collapsed .paper-nav-item { justify-content: center; padding: 0.6rem 0.4rem; }
.paper-app-inner--collapsed .paper-nav { padding: 0.5rem 0.3rem; }
.paper-app-inner--collapsed .paper-sidebar-footer { padding: 0.5rem 0.3rem; }
.paper-app-inner--collapsed .paper-locale-switch { flex-direction: column; }
.paper-app-inner--collapsed .paper-locale-btn { font-size: 0.55rem; padding: 0.15rem 0; }
.paper-app-inner--collapsed .paper-back-link { font-size: 0; padding: 0.3rem; }
.paper-app-inner--collapsed .paper-back-link::before { content: '←'; font-size: 0.7rem; }
.paper-app-inner--collapsed .paper-logout { justify-content: center; padding: 0.4rem; font-size: 0; }
.paper-app-inner--collapsed .paper-logout .paper-logout-text { display: none; }

/* ── Main content area (the unfolded paper) ── */
.paper-main {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  position: relative;
  z-index: 5;
}

/* ── The paper panel — fluid, not a forced square.
     A square (aspect-ratio:1/1) cannot respond to width: on a wide screen it
     becomes a postage stamp (huge gutters), on a short screen it overflows.
     Instead the panel fills available width (capped at max-width) and the full
     viewport height; content scrolls internally. Responsive by default.
     Max-width is generous so a dashboard uses horizontal space for grids/cards;
     on narrow viewports width:100% lets it breathe edge-to-edge. */
.paper-page {
  width: 100%;
  max-width: 1400px;
  height: 100%;
  background: #fff;
  border-radius: 0.5rem;
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.04),
    0 8px 30px -8px rgba(0, 0, 0, 0.08),
    0 0 0 1px rgba(0, 0, 0, 0.03);
  position: relative;
  overflow: hidden;
  animation: paper-unfold 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}

/* Corner fold (origami touch) */
.paper-corner-fold {
  position: absolute;
  top: 0;
  right: 0;
  width: 2.5rem;
  height: 2.5rem;
  z-index: 2;
  background: linear-gradient(135deg, transparent 50%, rgba(0, 0, 0, 0.03) 50%);
  clip-path: polygon(100% 0, 0 0, 100% 100%);
  transition: all 0.3s ease;
}
.paper-page:hover .paper-corner-fold {
  width: 3rem;
  height: 3rem;
}

/* Inner content — flex column: breadcrumb + scrollable area */
.paper-content {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0;
}
.paper-content-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

/* ── Unfold animation ── */
@keyframes paper-unfold {
  from {
    opacity: 0;
    transform: scale(0.92) rotateX(2deg);
    transform-origin: top center;
  }
  to {
    opacity: 1;
    transform: scale(1) rotateX(0deg);
    transform-origin: top center;
  }
}

/* ── Responsive ──
     The paper panel is fluid (width:100%/height:100%/max-width:1400px) so it
     already adapts to any viewport. The only tweak tablet needs is tighter
     gutters + top alignment. Mobile collapse is NOT re-implemented here —
     collapse is a single concept owned by .paper-app-inner--collapsed; mobile
     forces that class via JS (see resize handler) so there's one source of
     truth and the --sidebar-width token keeps everything in sync. */
@media (max-width: 900px) {
  .paper-page {
    max-width: 100%;
  }
  .paper-main {
    padding: 1rem;
    align-items: flex-start;
  }
}
@media (max-width: 640px) {
  /* Mobile uses a narrower nav-section spacing than the desktop collapse;
     the rest (labels hidden, icons centered, logo shrunk, footer restyled)
     comes from .paper-app-inner--collapsed, applied by the resize handler. */
  .paper-nav-section { padding-top: 0.25rem; }
  .paper-nav-section-settings { padding-top: 0.25rem; }
  /* Sidebar is always collapsed on mobile — hide the toggle */
  .paper-sidebar-toggle { display: none; }
}

/* Auth loading gate */
.paper-auth-loading {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #f8f6f0 0%, #f0ece4 50%, #ebe5db 100%);
  z-index: 100;
}
.paper-auth-spinner {
  color: #E83636;
  animation: paper-spin 0.8s linear infinite;
}
@keyframes paper-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
  .paper-page { animation: none; }
  .paper-auth-spinner { animation: none; }
}
</style>
