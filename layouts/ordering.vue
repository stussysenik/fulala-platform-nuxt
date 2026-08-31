<script setup lang="ts">
// ============================================================================
// Ordering layout — bare shell for the revenue surfaces (menu.fulala.cz and
// its siblings). Faithful port of the reference web-menu +layout.svelte, which
// is a bare <slot/> inside providers: NO top nav, NO footer chrome. The
// marketing chrome (Navigation + footer) lives only in default.vue.
// Sets data-design="ordering" so the ordering token language resolves here.
// ============================================================================
</script>

<template>
  <div class="min-h-screen" data-design="ordering" style="background: var(--color-bg); color: var(--color-text);">
    <slot />
  </div>
</template>
