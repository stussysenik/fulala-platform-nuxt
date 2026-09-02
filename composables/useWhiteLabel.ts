// ============================================================================
// White-label brand settings — fetched from API, cached client-side.
// Supports per-tenant logo, colors, and brand name for the white-label product.
// ============================================================================

export interface WhiteLabelSettings {
  logoUrl: string;
  logoAlt: string;
  logoSize: number;
  faviconUrl: string;
  primaryColor: string;
}

const DEFAULTS: WhiteLabelSettings = {
  logoUrl: "/logo-round.jpg",
  logoAlt: "FULALA",
  logoSize: 56,
  faviconUrl: "/logo-round.jpg",
  primaryColor: "#E83636",
};

// Module-level cache — singleton across the app
const settings = ref<WhiteLabelSettings>({ ...DEFAULTS });
const loaded = ref(false);

export function useWhiteLabel() {
  async function fetchSettings() {
    if (loaded.value) return settings.value;
    try {
      const data = await $fetch<WhiteLabelSettings>("/api/admin/branding");
      settings.value = { ...DEFAULTS, ...data };
    } catch {
      // API unavailable — fall back to defaults
    }
    loaded.value = true;
    return settings.value;
  }

  async function updateSettings(patch: Partial<WhiteLabelSettings>) {
    const updated = await $fetch<WhiteLabelSettings>("/api/admin/branding", {
      method: "PUT",
      body: patch,
    });
    settings.value = updated;
    return updated;
  }

  // Initialize on first use (non-blocking)
  if (!loaded.value) {
    fetchSettings();
  }

  return {
    settings,
    fetchSettings,
    updateSettings,
    defaults: DEFAULTS,
  };
}
