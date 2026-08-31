<script setup lang="ts">
/**
 * Section node — backward-compat bridge. The reference renders a migrated legacy
 * section through SECTION_REGISTRY (those components self-fetch via Convex, so
 * they only run inside the live app). The section registry is not part of this
 * port, so an unknown sectionType renders the reference's fallback note — kept
 * structurally identical so a registry can be slotted in later without touching
 * the renderer.
 *
 * Faithful port of the reference SectionNodeView.svelte.
 */
import type { SectionNode } from "~/utils/canvas/document.ts";

defineProps<{ node: SectionNode }>();
</script>

<template>
  <div class="unknown-section">Unknown section “{{ node.sectionType }}”.</div>
</template>

<style scoped>
.unknown-section {
  padding: 16px;
  border: 1px dashed #e7b4ab;
  border-radius: 12px;
  color: #9a2b1a;
  font: 500 14px 'DM Mono', monospace;
}
</style>
