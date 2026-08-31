<script setup lang="ts">
// Paper-folded admin shell — the staff OS feels like opening an origami window.
// Every page is a square "paper panel" that unfolds into view.
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";
import { useNavCustomization } from "~/composables/useNavCustomization.ts";
import PaperBreadcrumb from "~/components/PaperBreadcrumb.vue";
import { PhSignOut, PhSpinner } from "@phosphor-icons/vue";

const auth = useAuth();
const locale = useLocale();
const nav = useNavCustomization();
const router = useRouter();
const route = useRoute();
const authReady = ref(false);
onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value && route.path !== "/admin/login") {
    router.push("/admin/login");
    return;
  }
  authReady.value = true;
});

// Derive page title from visible nav items
const pageTitle = computed(() => {
  const match = nav.visibleItems.value.find(
    (n) => route.path === n.to || route.path.startsWith(n.to + "/"),
  );
  return match ? locale.t(match.labelKey) : "FULALA";
});

async function handleLogout() {
  await auth.logout();
  router.push("/admin/login");
}
</script>

<template>
  <div class="paper-app">
    <!-- Auth gate: wait for session check before rendering -->
    <div v-if="!authReady" class="paper-auth-loading">
      <PhIcon name="PhSpinner" :size="28" class="paper-auth-spinner" />
    </div>
    <div v-else class="paper-app-inner">
      <!-- Fold stripes (origami creases) -->
    <div class="paper-creases">
      <div class="crease crease-1" />
      <div class="crease crease-2" />
      <div class="crease crease-3" />
      <div class="crease crease-4" />
    </div>

    <!-- Sidebar — the "folded edge" -->
    <aside class="paper-sidebar">
      <div class="paper-sidebar-brand">
        <img src="/logo-round.jpg" alt="FULALA" class="paper-logo" />
      </div>
      <nav class="paper-nav">
        <NuxtLink
          v-for="item in nav.visibleItems.value"
          :key="item.id"
          :to="item.to"
          class="paper-nav-item"
          active-class="paper-nav-active"
        >
          <PhIcon :name="item.icon" :size="17" class="paper-nav-icon" />
          <span class="paper-nav-label">{{ locale.t(item.labelKey) }}</span>
        </NuxtLink>
        <NuxtLink
          to="/admin/settings"
          class="paper-nav-item paper-nav-settings"
          active-class="paper-nav-active"
        >
          <PhIcon name="PhGear" :size="17" class="paper-nav-icon" />
          <span class="paper-nav-label">Settings</span>
        </NuxtLink>
      </nav>
      <div class="paper-sidebar-footer">
        <NuxtLink to="/" class="paper-back-link">← Customer view</NuxtLink>
        <button class="paper-logout" @click="handleLogout">
          <PhIcon name="PhSignOut" :size="14" /> Sign out
        </button>
      </div>
    </aside>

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
/* ── Origami app shell ── */
.paper-app {
  min-height: 100vh;
  position: relative;
}
.paper-app-inner {
  min-height: 100vh;
  display: flex;
  background: linear-gradient(135deg, #f8f6f0 0%, #f0ece4 50%, #ebe5db 100%);
  position: relative;
  overflow: hidden;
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
.crease-1 { top: 0; bottom: 0; left: 12rem; width: 1px; }
.crease-2 { top: 0; bottom: 0; left: 50%; width: 1px; opacity: 0.5; }
.crease-3 { left: 0; right: 0; top: 4rem; height: 1px; }
.crease-4 { left: 0; right: 0; bottom: 3rem; height: 1px; opacity: 0.5; }

/* ── Sidebar ── */
.paper-sidebar {
  width: 13rem;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(8px);
  border-right: 1px solid rgba(0, 0, 0, 0.06);
  display: flex;
  flex-direction: column;
  position: relative;
  z-index: 10;
  box-shadow: 2px 0 12px -4px rgba(0, 0, 0, 0.04);
}
.paper-sidebar-brand {
  padding: 1.25rem 1rem;
  display: flex;
  justify-content: center;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
}
.paper-logo {
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 50%;
  object-fit: cover;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  transition: transform 0.3s ease;
}
.paper-logo:hover {
  transform: scale(1.08) rotate(3deg);
}

.paper-nav {
  flex: 1;
  padding: 0.75rem 0.6rem;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  overflow-y: auto;
}
.paper-nav-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.55rem 0.75rem;
  border-radius: 0.5rem;
  text-decoration: none;
  color: #525252;
  font-size: 0.82rem;
  font-weight: 500;
  transition: all 0.2s ease;
  position: relative;
}
.paper-nav-item:hover {
  background: rgba(232, 54, 54, 0.06);
  color: #2C2C2C;
  transform: translateX(2px);
}
.paper-nav-active {
  background: rgba(232, 54, 54, 0.1) !important;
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
}
.paper-back-link {
  font-size: 0.72rem;
  color: #6B6B6B;
  text-decoration: none;
  padding: 0.4rem 0.6rem;
  border-radius: 0.4rem;
  transition: all 0.15s ease;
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
  transition: all 0.15s ease;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  justify-content: center;
}
.paper-logout:hover {
  border-color: #E83636;
  color: #E83636;
}
.paper-nav-settings {
  margin-top: 0.5rem;
  border-top: 1px solid rgba(0, 0, 0, 0.05);
  padding-top: 0.65rem;
}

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

/* ── The square paper panel ── */
.paper-page {
  width: 100%;
  max-width: 800px;
  aspect-ratio: 1 / 1;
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

/* ── Responsive: square becomes full-width on smaller screens ── */
@media (max-width: 900px) {
  .paper-page {
    aspect-ratio: auto;
    min-height: calc(100vh - 4rem);
    max-width: 100%;
  }
  .paper-main {
    padding: 1rem;
    align-items: flex-start;
  }
}
@media (max-width: 640px) {
  .paper-sidebar {
    width: 3.5rem;
  }
  .paper-nav-label { display: none; }
  .paper-nav-item { justify-content: center; padding: 0.6rem; }
  .paper-sidebar-brand { padding: 0.75rem 0.5rem; }
  .paper-logo { width: 2rem; height: 2rem; }
  .paper-back-link, .paper-logout { font-size: 0.65rem; padding: 0.3rem 0.4rem; }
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
