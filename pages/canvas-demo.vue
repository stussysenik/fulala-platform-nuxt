<script setup lang="ts">
// Canvas demo — hosts the live CanvasEditor authoring surface against the real
// menu, with save/publish wired to the canvas API endpoints. Faithful port of
// the reference canvas-demo route (dev verification surface).
definePageMeta({ layout: 'ordering' })

import { computed, onMounted, ref } from 'vue'
import { type LiveMenuCategory, menuDataSourceFromCategories } from '~/utils/canvas/data.ts'
import type { CanvasDoc } from '~/utils/canvas/document.ts'

const slug = 'tv-noodles'
const loading = ref(true)
const error = ref<string | null>(null)
const doc = ref<CanvasDoc | null>(null)

const _data = computed(() => menuDataSourceFromCategories(menuRows.value, n => `${n} Kč`))
const menuRows = ref<LiveMenuCategory[]>([])

onMounted(async () => {
  try {
    const [menuRes, canvasRes] = await Promise.all([
      fetch('/api/menu'),
      fetch(`/api/canvas/${slug}`),
    ])
    menuRows.value = await menuRes.json()
    const canvas = await canvasRes.json()
    doc.value = canvas.doc ?? {
      version: 1,
      slug,
      name: slug,
      formatId: 'portrait-9x16',
      mode: 'canvas',
      nodes: [],
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
})

async function save(d: CanvasDoc) {
  await fetch(`/api/canvas/${slug}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ doc: d }),
  })
}
async function _publish(d: CanvasDoc) {
  await save(d)
  await fetch(`/api/canvas/${slug}/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ publish: true }),
  })
}
</script>

<template>
  <div class="host">
    <p v-if="error" class="error">Error: {{ error }}</p>
    <p v-else-if="loading">Loading…</p>
    <CanvasEditor v-else-if="doc" v-model:doc="doc" :data="data" :on-save="save" :on-publish="publish" />
    <p v-else class="error">Failed to load canvas doc.</p>
  </div>
</template>

<style scoped>
.host { min-height: 100vh; }
.error { padding: 2rem; color: #dc2626; }
</style>
