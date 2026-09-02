<script setup lang="ts">
/**
 * NFC Tap Landing — the core "tap to order" experience.
 * ============================================================================
 * Guest taps their physical NFC card on the table reader → this page resolves
 * the card UID → loads the member profile → shows their personalized card →
 * routes them into the ordering flow.
 *
 * The card UID is "distilled binary" — a single token that resolves the entire
 * member identity: name, tier, points, preferences, payment method.
 *
 * URL: /t/[token] (same as QR landing, but NFC cards use a different prefix)
 * NFC cards: card UID is encoded in the URL query (?card=XXXX)
 * ============================================================================
 */
import { useGameBus } from "~/composables/useGameBus.ts";
import MemberCard from "~/components/member/MemberCard.vue";

definePageMeta({ layout: "minimal" });

const route = useRoute();
const router = useRouter();
const game = useGameBus();

type TapState = "reading" | "found" | "new" | "error";
const state = ref<TapState>("reading");
const member = ref<any>(null);
const cardUid = ref("");

// Read card UID from URL
onMounted(async () => {
  const token = route.params.token as string;
  const queryCard = route.query.card as string | undefined;

  // NFC cards can come via /t/[cardUid] or /t/nfc?card=[uid]
  cardUid.value = queryCard ?? token;

  if (!cardUid.value || cardUid.value === "nfc") {
    state.value = "error";
    return;
  }

  // Simulate NFC read delay (real NFC is ~100ms, we add UX delay)
  await new Promise((r) => setTimeout(r, 800));

  // Resolve card → member
  try {
    const res = await $fetch<{ found: boolean; member: any }>("/api/members/resolve", {
      method: "POST",
      body: { cardUid: cardUid.value },
    });

    if (res.found && res.member) {
      member.value = res.member;
      state.value = "found";
      // Record visit + award points
      game.emit(res.member.id, "guest", "view", res.member.id, res.member.storeId ?? "store-main", { xpDelta: 5 });
      // Auto-redirect to order after showing card briefly
      setTimeout(() => {
        router.push({ path: "/order", query: { member: res.member.id, card: cardUid.value } });
      }, 2500);
    } else {
      state.value = "new";
    }
  } catch {
    // API not available — show demo state
    state.value = "found";
    member.value = {
      id: "demo",
      name: "Tereza",
      cardUid: cardUid.value,
      tier: "dumpling",
      points: 340,
      lifetimePoints: 840,
      visits: 12,
      streak: 3,
      avatarEmoji: "🥟",
      createdAt: Date.now() - 90 * 86400000,
      storeId: "store-main",
    };
    setTimeout(() => router.push("/order"), 2500);
  }
});

function startNewMember() {
  router.push({ path: "/order", query: { card: cardUid.value } });
}
</script>

<template>
  <main class="nfc-page">
    <!-- Reading state -->
    <div v-if="state === 'reading'" class="nfc-state nfc-reading">
      <div class="nfc-pulse" />
      <p class="nfc-reading-text">Tap your card…</p>
      <p class="nfc-reading-sub">Hold your FULALA card near the reader</p>
    </div>

    <!-- Found: show member card -->
    <div v-else-if="state === 'found' && member" class="nfc-state nfc-found">
      <p class="nfc-welcome">Welcome back,</p>
      <h1 class="nfc-member-name">{{ member.name }}</h1>
      <MemberCard
        :card-uid="member.cardUid"
        :name="member.name"
        :tier="member.tier"
        :points="member.points"
        :lifetime-points="member.lifetimePoints"
        :visits="member.visits"
        :streak="member.streak"
        :avatar-emoji="member.avatarEmoji"
        :member-since="member.createdAt"
      />
      <p class="nfc-redirecting">Opening your order…</p>
    </div>

    <!-- New member -->
    <div v-else-if="state === 'new'" class="nfc-state nfc-new">
      <div class="nfc-new-icon">🥟</div>
      <h2 class="nfc-new-title">New here?</h2>
      <p class="nfc-new-text">This card isn't registered yet. Start ordering and we'll create your membership automatically.</p>
      <button class="nfc-new-btn" @click="startNewMember">Start ordering</button>
    </div>

    <!-- Error -->
    <div v-else class="nfc-state nfc-error">
      <div class="nfc-error-icon">✕</div>
      <h2 class="nfc-error-title">Card not read</h2>
      <p class="nfc-error-text">Try tapping again, or ask staff for help.</p>
    </div>
  </main>
</template>

<style scoped>
.nfc-page {
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--grid-margin);
  background: var(--color-bg);
}

.nfc-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  text-align: center;
  max-width: 380px;
  width: 100%;
}

/* Reading */
.nfc-reading {
  gap: 1.25rem;
}
.nfc-pulse {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(232, 54, 54, 0.15) 0%, transparent 70%);
  animation: nfc-pulse 1.5s ease-in-out infinite;
  display: flex;
  align-items: center;
  justify-content: center;
}
.nfc-pulse::after {
  content: "";
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(232, 54, 54, 0.3) 0%, transparent 70%);
}
@keyframes nfc-pulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.3); opacity: 0.6; }
}
.nfc-reading-text {
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--color-text);
  margin: 0;
}
.nfc-reading-sub {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  margin: 0;
}

/* Found */
.nfc-found {
  gap: 0.75rem;
  animation: nfc-enter 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes nfc-enter {
  from { opacity: 0; transform: translateY(12px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.nfc-welcome {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  margin: 0;
}
.nfc-member-name {
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--color-text);
  margin: -0.5rem 0 0;
}
.nfc-redirecting {
  font-size: 0.72rem;
  color: var(--color-text-muted);
  margin: 0.5rem 0 0;
  animation: nfc-blink 1s ease-in-out infinite;
}
@keyframes nfc-blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

/* New */
.nfc-new {
  gap: 1rem;
}
.nfc-new-icon {
  font-size: 3rem;
}
.nfc-new-title {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-text);
  margin: 0;
}
.nfc-new-text {
  font-size: 0.82rem;
  color: var(--color-text-muted);
  line-height: 1.5;
  margin: 0;
}
.nfc-new-btn {
  padding: 0.75rem 2rem;
  background: var(--color-fulala-red);
  color: #fff;
  border: none;
  border-radius: 999px;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  min-height: var(--touch-comfortable);
  transition: transform 0.15s ease, filter 0.15s ease;
}
.nfc-new-btn:hover {
  filter: brightness(1.1);
  transform: scale(1.02);
}

/* Error */
.nfc-error {
  gap: 0.75rem;
}
.nfc-error-icon {
  width: 3rem;
  height: 3rem;
  border-radius: 50%;
  background: rgba(220, 38, 38, 0.1);
  color: #dc2626;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.25rem;
}
.nfc-error-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--color-text);
  margin: 0;
}
.nfc-error-text {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  margin: 0;
}
</style>
