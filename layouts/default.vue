<script setup lang="ts">
// ============================================================================
// Default layout — public chrome: top bar (logo, nav, locale switch, game
// badge), page content, footer. Faithful port of the reference web-site shell.
// Used by every public page (home, menu, story, contact).
// ============================================================================
import { ref, onMounted } from 'vue'
import { useGame } from '~/composables/useGame.ts'
import { useLocale } from '~/composables/useLocale.ts'

const game = useGame()
const locale = useLocale()

// Load profile from server (auth) or local (guest)
onMounted(() => game.loadProfile())

const localeLabels: Record<string, string> = { en: 'EN', cs: 'CS', zh: '中文' }

// Mobile drawer — mirrors reference Navigation.svelte (slide + aria-expanded).
const mobileMenuOpen = ref(false)
function toggleMenu() {
  mobileMenuOpen.value = !mobileMenuOpen.value
}
function closeMenu() {
  mobileMenuOpen.value = false
}
const navLinks = [
  { to: '/', key: 'nav.home' },
  { to: '/menu', key: 'nav.menu' },
  { to: '/catering', key: 'nav.catering' },
  { to: '/reservations', key: 'nav.reservations' },
  { to: '/story', key: 'nav.story' },
  { to: '/contact', key: 'nav.contact' },
  { to: '/account', key: 'nav.account' },
  { to: '/admin/login', key: 'nav.staffLogin' },
]
</script>

<template>
  <div class="min-h-screen flex flex-col" style="background: var(--color-bg); color: var(--color-text);">
    <!-- Top bar -->
    <header class="sticky top-0 z-40 backdrop-blur-md border-b" style="border-color: var(--color-border); background: color-mix(in srgb, var(--color-bg) 80%, transparent);">
      <div class="max-w-6xl mx-auto px-4 h-20 flex items-center justify-between">
        <NuxtLink to="/" class="flex items-center gap-3 no-underline" style="color: var(--color-text);">
          <img src="/logo-round.jpg" alt="Fulala" class="h-16 w-16 rounded-full object-cover" />
          <span class="text-lg font-semibold tracking-tight" style="font-family: var(--font-headline); color: var(--color-fulala-red);">FULALA</span>
        </NuxtLink>
        <nav class="flex items-center gap-3">
          <!-- Desktop nav links (hidden on mobile) -->
          <NuxtLink to="/menu" class="hidden md:inline text-base px-4 py-2 rounded-full border" style="border-color: var(--color-border); color: var(--color-text-muted);">{{ locale.t("nav.menu") }}</NuxtLink>
          <NuxtLink to="/account" class="hidden md:inline text-base px-4 py-2 rounded-full border" style="border-color: var(--color-border); color: var(--color-text-muted);">{{ locale.t("nav.account") }}</NuxtLink>
          <NuxtLink to="/admin/login" class="hidden md:inline text-base px-4 py-2 rounded-full border font-semibold" style="border-color: var(--color-fulala-red); color: var(--color-fulala-red);">{{ locale.t("nav.staffLogin") }}</NuxtLink>
          <!-- Locale switch -->
          <div class="flex rounded-full overflow-hidden border" style="border-color: var(--color-border);">
            <button
              v-for="l in ['en', 'cs', 'zh'] as const"
              :key="l"
              class="px-2 py-1 text-xs border-none cursor-pointer"
              :style="{ background: locale.locale.value === l ? 'var(--color-accent)' : 'transparent', color: locale.locale.value === l ? '#fff' : 'var(--color-text-muted)' }"
              @click="locale.setLocale(l)"
            >
              {{ localeLabels[l] }}
            </button>
          </div>
          <!-- Game badge (customer loyalty — hidden on admin) -->
          <NuxtLink
            v-if="game.profile.value"
            to="/account"
            class="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono no-underline"
            style="background: var(--color-surface); color: var(--color-accent); border: 1px solid var(--color-border);"
          >
            <span>⚡</span>
            <span>Lv{{ game.profile.value.level }}</span>
          </NuxtLink>
          <!-- Mobile menu button -->
          <button
            class="md:hidden p-2 text-2xl leading-none border-none bg-transparent cursor-pointer"
            style="color: var(--color-ink-black);"
            :aria-expanded="mobileMenuOpen"
            aria-label="Toggle menu"
            @click="toggleMenu"
          >
            <span v-if="!mobileMenuOpen" class="block w-6">☰</span>
            <span v-else class="block w-6">✕</span>
          </button>
        </nav>
      </div>
    </header>

    <!-- Mobile drawer — mirrors reference Navigation.svelte slide menu -->
    <div v-if="mobileMenuOpen" class="md:hidden border-b-2" style="border-color: var(--color-fulala-red);">
      <div class="px-6 py-4 space-y-4" style="background: var(--color-dough-white);">
        <NuxtLink
          v-for="link in navLinks"
          :key="link.to"
          :to="link.to"
          class="block text-lg font-medium tracking-wide uppercase"
          style="color: var(--color-soy-brown);"
          @click="closeMenu"
        >
          {{ locale.t(link.key) }}
        </NuxtLink>
      </div>
    </div>

    <!-- Page content -->
    <main class="flex-1">
      <slot />
    </main>

    <!-- Footer — matches reference web-site footer -->
    <footer class="relative z-10 border-t-2 py-5 px-6" style="border-color: var(--color-fulala-red); background: color-mix(in srgb, var(--color-tiger-orange) 40%, transparent);">
      <nav aria-label="Footer navigation" class="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
        <NuxtLink to="/menu" class="nav-footer-link">{{ locale.t("nav.menu") }}</NuxtLink>
        <NuxtLink to="/catering" class="nav-footer-link">{{ locale.t("nav.catering") }}</NuxtLink>
        <NuxtLink to="/account" class="nav-footer-link">{{ locale.t("nav.account") }}</NuxtLink>
        <NuxtLink to="/reservations" class="nav-footer-link">{{ locale.t("nav.reservations") }}</NuxtLink>
        <NuxtLink to="/story" class="nav-footer-link">{{ locale.t("nav.story") }}</NuxtLink>
        <NuxtLink to="/contact" class="nav-footer-link">{{ locale.t("nav.contact") }}</NuxtLink>
      </nav>
      <p class="text-center text-xs opacity-50 mt-2" style="color: var(--color-text);">&copy; {{ new Date().getFullYear() }} {{ locale.t("footer.copyright") }}</p>
    </footer>
  </div>
</template>

<style scoped>
.nav-footer-link {
  color: var(--color-text);
  text-decoration: none;
  font-weight: 500;
  transition: color 0.15s ease;
}
.nav-footer-link:hover {
  color: var(--color-fulala-red);
}
</style>
