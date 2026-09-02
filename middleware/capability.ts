// ============================================================================
// Actor-verified route guard.
// ============================================================================
// Each admin route declares the capability it requires. This middleware checks
// the current actor's capabilities and redirects if they lack permission.
//
// Usage in pages:
//   definePageMeta({ layout: 'admin', capability: 'menu:write' })
//
// The capability is checked against the actor's role-derived capabilities.
// ============================================================================

import type { Capability } from "~/utils/actor.ts";

export default defineNuxtRouteMiddleware((to) => {
  const required = to.meta.capability as Capability | undefined;
  if (!required) return; // No capability requirement — allow

  // Import actor lazily (it's a singleton)
  const { can } = useActor();

  if (!can(required)) {
    // Actor lacks the required capability — send to dashboard
    return navigateTo("/admin");
  }
});
