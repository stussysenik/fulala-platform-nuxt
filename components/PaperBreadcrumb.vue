// Breadcrumb bar — shows the current admin path with clickable parent segments
// and a back button. Sits at the top of the paper-content area.
<script setup lang="ts">
import { computed } from "vue";
import { useNavCustomization } from "~/composables/useNavCustomization.ts";
import { useLocale } from "~/composables/useLocale.ts";

const route = useRoute();
const nav = useNavCustomization();
const locale = useLocale();

interface Crumb {
  label: string;
  to: string;
  isCurrent: boolean;
}

const crumbs = computed<Crumb[]>(() => {
  const parts = route.path.split("/").filter(Boolean);
  const result: Crumb[] = [];
  let cumulative = "";

  for (let i = 0; i < parts.length; i++) {
    cumulative += "/" + parts[i];
    const isCurrent = i === parts.length - 1;

    // Try to resolve a label
    let label = "";

    // Check nav items for a match
    const navMatch = navDefaults.find((n) => n.to === cumulative);
    if (navMatch) {
      label = locale.t(navMatch.labelKey);
    } else if (i === 0 && parts[0] === "admin") {
      label = "Admin";
    } else if (parts[i].startsWith("tv-")) {
      label = parts[i]; // keep TV slugs as-is
    } else {
      // Dynamic segment or unknown — humanize
      label = parts[i]
        .replace(/-/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
    }

    result.push({ label, to: cumulative, isCurrent });
  }

  return result;
});

// Parent route for the back button
const parentRoute = computed(() => {
  if (crumbs.value.length <= 1) return null;
  return crumbs.value[crumbs.value.length - 2].to;
});

// Default nav for label resolution
const navDefaults = [
  { to: "/admin", labelKey: "admin.dashboard" },
  { to: "/admin/menu", labelKey: "admin.menuEditor" },
  { to: "/admin/board", labelKey: "admin.board" },
  { to: "/admin/walk-in", labelKey: "admin.walkIn" },
  { to: "/admin/displays", labelKey: "admin.displays" },
  { to: "/admin/visual-builder", labelKey: "admin.visualBuilder" },
  { to: "/admin/qr", labelKey: "admin.qrCodes" },
  { to: "/admin/seating", labelKey: "admin.seating" },
  { to: "/admin/reservations", labelKey: "admin.reservations" },
  { to: "/admin/analytics", labelKey: "admin.analytics" },
  { to: "/admin/history", labelKey: "admin.historyTitle" },
  { to: "/admin/settings", labelKey: "admin.settings" },
];
</script>

<template>
  <div v-if="crumbs.length > 1" class="paper-breadcrumb">
    <button
      v-if="parentRoute"
      class="paper-breadcrumb-back"
      @click="navigateTo(parentRoute)"
      title="Go back"
    >
      <PhIcon name="PhCaretLeft" :size="14" />
    </button>

    <nav class="paper-breadcrumb-trail">
      <template v-for="(crumb, i) in crumbs" :key="crumb.to">
        <NuxtLink
          v-if="!crumb.isCurrent"
          :to="crumb.to"
          class="paper-breadcrumb-link"
        >
          {{ crumb.label }}
        </NuxtLink>
        <span
          v-else
          class="paper-breadcrumb-current"
        >
          {{ crumb.label }}
        </span>
        <PhIcon
          v-if="i < crumbs.length - 1"
          name="PhCaretRight"
          :size="11"
          class="paper-breadcrumb-sep"
        />
      </template>
    </nav>
  </div>
</template>

<style scoped>
.paper-breadcrumb {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.6rem 1rem;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
  background: rgba(255, 255, 255, 0.5);
  flex-shrink: 0;
}

.paper-breadcrumb-back {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1.6rem;
  height: 1.6rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.35rem;
  background: #fff;
  color: #6B6B6B;
  cursor: pointer;
  transition: all 0.15s ease;
  flex-shrink: 0;
}
.paper-breadcrumb-back:hover {
  border-color: #E83636;
  color: #E83636;
  transform: translateX(-1px);
}

.paper-breadcrumb-trail {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.72rem;
  overflow: hidden;
}

.paper-breadcrumb-link {
  color: #999;
  text-decoration: none;
  white-space: nowrap;
  transition: color 0.12s ease;
  padding: 0.15rem 0.25rem;
  border-radius: 0.25rem;
}
.paper-breadcrumb-link:hover {
  color: #E83636;
  background: rgba(232, 54, 54, 0.04);
}

.paper-breadcrumb-current {
  color: #2C2C2C;
  font-weight: 600;
  white-space: nowrap;
}

.paper-breadcrumb-sep {
  color: #ccc;
  flex-shrink: 0;
}
</style>
