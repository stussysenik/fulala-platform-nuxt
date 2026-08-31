<script setup lang="ts">
// ============================================================================
// PrintableMenu — print-ready rendering of the full menu, grouped by category.
// Faithful port of the reference print layout. Renders category headers with
// accent underline, item rows (name dots price), subtitle, and allergen
// markers. Designed for A4 @media print; hidden on screen until printed.
// ============================================================================
import type { Category, MenuItem } from "~/utils/types.ts";

defineProps<{ groups: { category: Category; items: MenuItem[] }[] }>();

function price(kr: number): string { return `${kr.toLocaleString("cs-CZ")} Kč`; }
</script>

<template>
  <div class="print-menu">
    <header class="pm-head">
      <h1>FULALA</h1>
      <p class="pm-sub">Fresh Noodles &amp; Dumplings</p>
    </header>

    <section v-for="g in groups" :key="g.category.id" class="pm-cat">
      <h2 class="pm-cat-name">{{ g.category.displayName }}</h2>
      <p v-if="g.category.subtitle" class="pm-cat-sub">{{ g.category.subtitle }}</p>

      <div v-for="it in g.items" :key="it.id" class="pm-item">
        <div class="pm-item-top">
          <span class="pm-item-name">
            {{ it.name }}
            <span v-if="it.signatureEmoji" class="pm-emoji">{{ it.signatureEmoji }}</span>
          </span>
          <span class="pm-dots"></span>
          <span class="pm-item-price">{{ price(it.price) }}</span>
        </div>
        <p v-if="it.description" class="pm-item-desc">{{ it.description }}</p>
        <p v-if="it.allergens?.length" class="pm-item-allerg">Alergeny: {{ it.allergens.join(", ") }}</p>
      </div>
    </section>

    <footer class="pm-foot">
      <p>FULALA · Kostečná 121/3, Staré Město, Prague</p>
    </footer>
  </div>
</template>

<style scoped>
.print-menu { max-width: 720px; margin: 0 auto; color: #1a1a1a; font-size: 14px; line-height: 1.45; }
.pm-head { text-align: center; margin-bottom: 1.5rem; }
.pm-head h1 { margin: 0; font-size: 2rem; letter-spacing: 0.15em; color: var(--color-fulala-red); }
.pm-sub { margin: 0.2rem 0 0; color: #6B6B6B; font-style: italic; }
.pm-cat { margin-bottom: 1.4rem; break-inside: avoid; }
.pm-cat-name { font-size: 1.15rem; text-transform: uppercase; letter-spacing: 0.08em; border-bottom: 2px solid var(--color-fulala-red); padding-bottom: 0.2rem; margin: 0 0 0.1rem; }
.pm-cat-sub { margin: 0 0 0.5rem; color: #6B6B6B; font-size: 0.85rem; font-style: italic; }
.pm-item { margin-bottom: 0.55rem; }
.pm-item-top { display: flex; align-items: baseline; gap: 0.4rem; }
.pm-item-name { font-weight: 700; white-space: nowrap; }
.pm-emoji { margin-left: 0.25rem; }
.pm-dots { flex: 1; border-bottom: 1.5px dotted #c4c4c4; min-width: 24px; }
.pm-item-price { font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.pm-item-desc { margin: 0.1rem 0 0; color: #525252; font-size: 0.85rem; }
.pm-item-allerg { margin: 0.05rem 0 0; color: #6B6B6B; font-size: 0.75rem; }
.pm-foot { margin-top: 2rem; text-align: center; color: #6B6B6B; font-size: 0.8rem; border-top: 1px solid #E8E8E4; padding-top: 0.8rem; }

/* Print: strip chrome, full-bleed black on white */
@media print {
  .print-menu { max-width: none; font-size: 12px; }
  .pm-head h1 { color: #000; }
  .pm-cat-name { border-bottom-color: #000; }
}
</style>
