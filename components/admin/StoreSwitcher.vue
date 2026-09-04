<script setup lang="ts">
/**
 * StoreSwitcher — multi-store selector. Appears in the admin sidebar.
 * Only visible to actors with store:read capability (manager+).
 * Switches the active store context for all management operations.
 */
import { useActor } from '~/composables/useActor.ts'
import type { Store } from '~/utils/actor.ts'

const actor = useActor()
const stores = ref<Store[]>([])
const isOpen = ref(false)

// Load stores on mount (only if actor can manage stores)
async function loadStores() {
  if (!actor.can('store:read')) return
  try {
    const res = await $fetch<{ stores: Store[] }>('/api/admin/stores')
    stores.value = res.stores
  } catch {
    // API not yet implemented — use default
    stores.value = [
      {
        id: 'store-main',
        name: 'FULALA — Staré Město',
        slug: 'main',
        timezone: 'Europe/Prague',
        currency: 'CZK',
        isActive: true,
        settings: {
          logoUrl: '/logo-round.jpg',
          primaryColor: '#E83636',
          accentColor: '#FCEBDC',
          features: {
            ordering: true,
            reservations: true,
            gameMechanics: true,
            kitchenDisplay: true,
            multiLanguage: true,
          },
        },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ]
  }
}

function _selectStore(store: Store) {
  actor.setStore(store)
  isOpen.value = false
}

onMounted(loadStores)
</script>

<template>
  <div v-if="actor.can('store:read') && stores.length > 1" class="store-switcher">
    <button class="store-switcher-trigger" @click="isOpen = !isOpen">
      <span class="store-switcher-icon">🏪</span>
      <span class="store-switcher-name">{{ actor.store.value?.name ?? 'Select store' }}</span>
      <span class="store-switcher-chevron" :class="{ rotated: isOpen }">▾</span>
    </button>
    <div v-if="isOpen" class="store-switcher-dropdown">
      <button
        v-for="s in stores"
        :key="s.id"
        class="store-switcher-option"
        :class="{ active: actor.store.value?.id === s.id }"
        @click="selectStore(s)"
      >
        <span class="store-option-name">{{ s.name }}</span>
        <span class="store-option-meta">{{ s.currency }} · {{ s.timezone }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.store-switcher {
  padding: 0.6rem 1rem;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
  position: relative;
}
.store-switcher-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.6rem;
  background: rgba(255, 255, 255, 0.6);
  border: 1px solid rgba(0, 0, 0, 0.06);
  border-radius: 0.5rem;
  cursor: pointer;
  text-align: left;
  transition: all 0.12s ease;
  min-height: var(--touch-min);
}
.store-switcher-trigger:hover {
  background: #fff;
  border-color: #d0d0cc;
}
.store-switcher-icon {
  font-size: 0.9rem;
  flex-shrink: 0;
}
.store-switcher-name {
  font-size: 0.72rem;
  font-weight: 600;
  color: #2C2C2C;
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.store-switcher-chevron {
  font-size: 0.7rem;
  color: #9ca3af;
  transition: transform 0.15s ease;
}
.store-switcher-chevron.rotated {
  transform: rotate(180deg);
}
.store-switcher-dropdown {
  position: absolute;
  top: 100%;
  left: 1rem;
  right: 1rem;
  margin-top: 0.25rem;
  background: #fff;
  border: 1px solid #E8E8E4;
  border-radius: 0.5rem;
  box-shadow: 0 4px 20px -4px rgba(0, 0, 0, 0.12);
  z-index: 60;
  overflow: hidden;
}
.store-switcher-option {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  padding: 0.55rem 0.75rem;
  background: none;
  border: none;
  cursor: pointer;
  text-align: left;
  transition: background 0.1s ease;
}
.store-switcher-option:hover {
  background: #FAFAF8;
}
.store-switcher-option.active {
  background: rgba(232, 54, 54, 0.04);
}
.store-option-name {
  font-size: 0.75rem;
  font-weight: 600;
  color: #2C2C2C;
}
.store-option-meta {
  font-size: 0.62rem;
  color: #9ca3af;
}
</style>
