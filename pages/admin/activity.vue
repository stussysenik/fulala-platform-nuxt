<script setup lang="ts">
// ============================================================================
// Live activity feed — the restaurant's pulse. Streams ledger events in real
// time: orders placed, status advances, payments, cancellations. Auto-scrolls
// to newest, shows a live indicator. Databricks/Datadog feel.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";

definePageMeta({ layout: "admin" });

const auth = useAuth();
const router = useRouter();

onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value) router.push("/admin/login");
});

interface ActivityEvent {
  id: string; orderId: string; type: string; status: string | null;
  tender: string | null; amount: number | null; note: string | null;
  actor: string; at: number; hash: string;
  orderNumber: string | null; dayKey: string | null;
  tableLabel: string | null; customerName: string | null;
  description: string; icon: string;
}

const events = ref<ActivityEvent[]>([]);
const latestAt = ref(0);
const loading = ref(true);
const live = ref(false);
const feedRef = ref<HTMLElement | null>(null);
const newEventIds = ref<Set<string>>(new Set());

let pollTimer: ReturnType<typeof setInterval> | undefined;
let highlightTimer: ReturnType<typeof setTimeout> | undefined;

async function load() {
  try {
    const url = latestAt.value
      ? `/api/events?since=${latestAt.value}`
      : "/api/events";
    const res = await $fetch<{ events: ActivityEvent[]; latestAt: number }>(url);

    if (res.events.length) {
      // Track new events for highlight animation
      const fresh = new Set(res.events.map((e) => e.id));
      newEventIds.value = fresh;

      events.value = [...res.events, ...events.value].slice(0, 100);
      latestAt.value = res.latestAt;

      // Auto-scroll to top (newest first)
      if (feedRef.value) {
        feedRef.value.scrollTop = 0;
      }

      // Clear highlight after 3s
      if (highlightTimer) clearTimeout(highlightTimer);
      highlightTimer = setTimeout(() => { newEventIds.value = new Set(); }, 3000);
    }

    live.value = true;
  } catch {
    live.value = false;
  } finally {
    loading.value = false;
  }
}

// Visibility-aware: poll every 5s, but immediately refresh when tab reactivates.
onMounted(() => {
  load();
  pollTimer = setInterval(load, 5000);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) load();
  });
});

onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer);
  if (highlightTimer) clearTimeout(highlightTimer);
});

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60000) return `${Math.floor(diff / 1000)}s ago`;
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  return `${Math.floor(diff / 3600000)}h ago`;
}

function actorLabel(actor: string): string {
  return actor.replace("guest_", "Guest ").replace("staff_", "Staff ");
}
</script>

<template>
  <div class="activity-layout">
    <!-- Header -->
    <header class="activity-header">
      <div class="header-left">
        <h1 class="title">Activity</h1>
        <span class="live-badge" :class="{ active: live }">
          <span class="dot" />{{ live ? "LIVE" : "connecting…" }}
        </span>
      </div>
      <div class="header-right">
        <span class="count">{{ events.length }} events</span>
      </div>
    </header>

    <!-- Loading -->
    <div v-if="loading" class="loading">
      <div class="spinner" />
      <p>Connecting to event stream…</p>
    </div>

    <!-- Empty -->
    <div v-else-if="!events.length" class="empty">
      <p class="muted">No events yet. Place an order to see the pulse.</p>
    </div>

    <!-- Event feed -->
    <div v-else ref="feedRef" class="feed">
      <div
        v-for="event in events"
        :key="event.id"
        class="event-row"
        :class="{ fresh: newEventIds.has(event.id) }"
      >
        <div class="event-icon">{{ event.icon }}</div>
        <div class="event-body">
          <div class="event-top">
            <span class="event-desc">{{ event.description }}</span>
            <span class="event-time">{{ timeAgo(event.at) }}</span>
          </div>
          <div class="event-meta">
            <span v-if="event.orderNumber" class="tag order-num">{{ event.orderNumber }}</span>
            <span v-if="event.tableLabel" class="tag table">Table {{ event.tableLabel }}</span>
            <span v-if="event.customerName" class="tag customer">{{ event.customerName }}</span>
            <span class="tag actor">{{ actorLabel(event.actor) }}</span>
            <span v-if="event.note" class="note">"{{ event.note }}"</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.activity-layout {
  display: flex;
  flex-direction: column;
  height: calc(100dvh - 56px);
  background: #FAFAF8;
}

.activity-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #E5E5E5;
  background: #fff;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.title {
  font-size: 1.125rem;
  font-weight: 700;
  margin: 0;
  color: #1a1a1a;
}

.live-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  padding: 0.2rem 0.5rem;
  border-radius: 999px;
  background: #F3F4F6;
  color: #9CA3AF;
  transition: all 0.3s ease;
}

.live-badge.active {
  background: #ECFDF5;
  color: #059669;
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.live-badge.active .dot {
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.5; transform: scale(1.3); }
}

.count {
  font-size: 0.8rem;
  color: #6B6B6B;
  font-variant-numeric: tabular-nums;
}

.loading, .empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  color: #6B6B6B;
}

.spinner {
  width: 1.5rem;
  height: 1.5rem;
  border: 2px solid #E5E5E5;
  border-top-color: #1a1a1a;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin { to { transform: rotate(360deg); } }

.feed {
  flex: 1;
  overflow-y: auto;
  padding: 0.5rem 0;
}

.event-row {
  display: flex;
  gap: 0.75rem;
  padding: 0.6rem 1.5rem;
  border-bottom: 1px solid #F3F4F6;
  transition: background-color 0.3s ease;
}

.event-row:hover {
  background: #F9FAFB;
}

.event-row.fresh {
  animation: flash 3s ease-out;
}

@keyframes flash {
  0% { background: #FEF3C7; }
  100% { background: transparent; }
}

.event-icon {
  font-size: 1rem;
  flex-shrink: 0;
  width: 1.5rem;
  text-align: center;
  padding-top: 0.1rem;
}

.event-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.event-top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.5rem;
}

.event-desc {
  font-weight: 600;
  font-size: 0.875rem;
  color: #1a1a1a;
}

.event-time {
  font-size: 0.75rem;
  color: #9CA3AF;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.event-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  align-items: center;
}

.tag {
  font-size: 0.7rem;
  padding: 0.1rem 0.4rem;
  border-radius: 4px;
  font-weight: 600;
  background: #F3F4F6;
  color: #525252;
}

.tag.order-num {
  background: #1a1a1a;
  color: #fff;
}

.tag.table {
  background: #DBEAFE;
  color: #1D4ED8;
}

.tag.customer {
  background: #F3E8FF;
  color: #7C3AED;
}

.tag.actor {
  background: #ECFDF5;
  color: #059669;
}

.note {
  font-size: 0.75rem;
  color: #6B6B6B;
  font-style: italic;
}

.muted {
  color: #6B6B6B;
}
</style>
