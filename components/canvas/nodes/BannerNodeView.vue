<script setup lang="ts">
/**
 * Banner node — bilingual announcement strip. Faithful port of the reference
 * BannerNodeView.svelte.
 */
import { computed } from 'vue'
import type { BannerNode } from '~/utils/canvas/document.ts'

const props = defineProps<{ node: BannerNode }>()
const _showLocal = computed(
  () => !!props.node.textLocal && props.node.textLocal !== props.node.text,
)
</script>

<template>
  <div class="banner" :class="{ accent: node.variant === 'accent' }">
    <p class="banner-text">
      {{ node.textLocal || node.text }}<span v-if="showLocal" class="banner-en">/ {{ node.text }}</span>
    </p>
  </div>
</template>

<style scoped>
.banner { height: 100%; display: flex; align-items: center; justify-content: center; padding: 20px 24px; border-radius: 12px; text-align: center; box-sizing: border-box; }
.accent { border: 2px solid color-mix(in srgb, var(--color-accent, #e83636) 40%, transparent); background: color-mix(in srgb, var(--color-accent, #e83636) 6%, transparent); }
.banner-text { font-family: var(--font-body, "Inter", sans-serif); font-size: 36px; font-weight: 600; color: var(--color-text, #2c2c2c); line-height: 1.3; margin: 0; }
.banner-en { font-weight: 400; color: var(--color-text-muted, #6b6b6b); }
</style>
