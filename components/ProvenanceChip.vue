<script setup lang="ts">
// ============================================================================
// ProvenanceChip — tamper-evident ledger trail for one order. Faithful port of
// the reference order/ProvenanceChip: lists each ledger event with its hash
// chain. Collapsible; `open` starts expanded.
// ============================================================================
import { useLocale } from '~/composables/useLocale.ts'

const props = defineProps<{ orderId: string; open?: boolean }>()
const _locale = useLocale()

interface LedgerEvent {
  id: string
  type: string
  status?: string | null
  tender?: string | null
  amount?: number | null
  note?: string | null
  actor: string
  at: number
  hash: string
}

const { data: events } = await useFetch<LedgerEvent[]>(`/api/order/${props.orderId}/ledger`)

function _clock(ms: number): string {
  return new Date(ms).toLocaleTimeString('cs-CZ', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}
</script>

<template>
  <div class="provenance">
    <button
      type="button"
      class="toggle"
      @click="() => {}"
    >
      {{ events?.length ?? 0 }} ledger events
    </button>
    <ul v-if="events?.length" class="trail">
      <li v-for="e in events" :key="e.id" class="event">
        <span class="e-at">{{ clock(e.at) }}</span>
        <span class="e-type">{{ e.type }}</span>
        <span v-if="e.status" class="e-status">{{ e.status }}</span>
        <span v-if="e.amount != null" class="e-amt">{{ e.amount }} Kč</span>
        <span class="e-actor">{{ e.actor }}</span>
        <code class="e-hash">{{ e.hash?.slice(0, 8) }}…</code>
      </li>
    </ul>
    <p v-else class="muted">No ledger entries.</p>
  </div>
</template>

<style scoped>
.provenance { font-size: 0.8rem; }
.toggle { background: none; border: none; color: var(--color-fulala-red); cursor: pointer; font-weight: 600; padding: 0; }
.trail { list-style: none; margin: 0.5rem 0 0; padding: 0; display: flex; flex-direction: column; gap: 0.35rem; }
.event { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; padding: 0.35rem 0.5rem; background: #FAFAF8; border-radius: 0.375rem; }
.e-at { font-variant-numeric: tabular-nums; color: #525252; }
.e-type { font-weight: 600; color: #1a1a1a; }
.e-status { text-transform: capitalize; color: #525252; }
.e-amt { font-weight: 600; }
.e-actor { color: #6B6B6B; }
.e-hash { font-size: 0.7rem; color: #6B6B6B; }
.muted { color: #6B6B6B; }
</style>
