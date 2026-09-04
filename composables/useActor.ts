// ============================================================================
// useActor — the current human's identity, capabilities, and view of the system.
// Every component checks actor.can() before showing management features.
// ============================================================================

import type { Actor, ActorRole, Capability, ProductNode, Store } from '~/utils/actor.ts'
import { ROLE_CAPABILITIES } from '~/utils/actor.ts'

const currentActor = ref<Actor | null>(null)
const currentStore = ref<Store | null>(null)

export function useActor() {
  const capabilities = computed(() => currentActor.value?.capabilities ?? [])

  function can(cap: Capability): boolean {
    return capabilities.value.includes(cap)
  }

  function canAny(...caps: Capability[]): boolean {
    return caps.some(c => capabilities.value.includes(c))
  }

  function canAll(...caps: Capability[]): boolean {
    return caps.every(c => capabilities.value.includes(c))
  }

  function setActor(role: ActorRole, name: string, storeId: string) {
    currentActor.value = {
      id: `actor-${role}-${Date.now()}`,
      role,
      name,
      storeId,
      capabilities: ROLE_CAPABILITIES[role],
    }
  }

  function setStore(store: Store) {
    currentStore.value = store
  }

  // The actor's view of a product tree
  function productView(product: ProductNode): Partial<ProductNode> {
    if (!currentActor.value) return { id: product.id, name: product.name }
    switch (currentActor.value.role) {
      case 'guest':
        return {
          id: product.id,
          name: product.name,
          price: product.price,
          available: product.available,
          description: product.description,
          imageUrl: product.imageUrl,
        }
      case 'waiter':
        return {
          id: product.id,
          name: product.name,
          price: product.price,
          available: product.available,
          categoryName: product.categoryName,
        }
      case 'kitchen':
        return {
          id: product.id,
          name: product.name,
          categoryName: product.categoryName,
          prepTimeMs: product.prepTimeMs,
          station: product.station,
        }
      case 'manager':
      case 'owner':
        return product // Full view
      default:
        return { id: product.id, name: product.name }
    }
  }

  return {
    actor: computed(() => currentActor.value),
    store: computed(() => currentStore.value),
    capabilities,
    can,
    canAny,
    canAll,
    setActor,
    setStore,
    productView,
    isAuthenticated: computed(() => currentActor.value !== null),
    role: computed(() => currentActor.value?.role),
  }
}
