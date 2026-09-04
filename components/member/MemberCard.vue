<script setup lang="ts">
/**
 * MemberCard — the visual NFC membership card.
 * Looks like a physical card you'd tap on a reader. Shows tier, points,
 * streak, and personalization. The "binary distilled" idea: the card UID
 * is all you need — tap it and the entire member profile resolves.
 *
 * Tiers: Dough → Dumpling → Noodle → Dragon
 * Points: earned per spend, streak bonuses, achievement unlocks
 */
import { computed } from 'vue'

const props = defineProps<{
  cardUid: string
  name: string
  tier: string
  points: number
  lifetimePoints: number
  visits: number
  streak: number
  avatarEmoji?: string
  memberSince?: number
}>()

const _tierConfig = computed(() => {
  const tiers: Record<string, { label: string; color: string; gradient: string; icon: string }> = {
    dough: {
      label: 'Dough',
      color: '#D4A574',
      gradient: 'linear-gradient(135deg, #F5E6D3 0%, #D4A574 100%)',
      icon: '🫓',
    },
    dumpling: {
      label: 'Dumpling',
      color: '#E83636',
      gradient: 'linear-gradient(135deg, #FCEBDC 0%, #E83636 100%)',
      icon: '🥟',
    },
    noodle: {
      label: 'Noodle',
      color: '#D97706',
      gradient: 'linear-gradient(135deg, #FEF3C7 0%, #D97706 100%)',
      icon: '🍜',
    },
    dragon: {
      label: 'Dragon',
      color: '#7C3AED',
      gradient: 'linear-gradient(135deg, #EDE9FE 0%, #7C3AED 100%)',
      icon: '🐉',
    },
  }
  return tiers[props.tier] ?? tiers.dough
})

const nextTier = computed(() => {
  const tiers = [
    { id: 'dough', min: 0 },
    { id: 'dumpling', min: 500 },
    { id: 'noodle', min: 1500 },
    { id: 'dragon', min: 5000 },
  ]
  const current = tiers.findIndex(t => t.id === props.tier)
  return tiers[current + 1] ?? null
})

const _progress = computed(() => {
  if (!nextTier.value) return 100
  const tiers = [
    { id: 'dough', min: 0 },
    { id: 'dumpling', min: 500 },
    { id: 'noodle', min: 1500 },
    { id: 'dragon', min: 5000 },
  ]
  const current = tiers.findIndex(t => t.id === props.tier)
  const range = nextTier.value.min - tiers[current].min
  const progress = props.lifetimePoints - tiers[current].min
  return Math.min(100, Math.round((progress / range) * 100))
})

const _displayUid = computed(() => {
  // Show last 4 chars of card UID — like a real card number
  return props.cardUid.slice(-4).toUpperCase()
})
</script>

<template>
  <div class="member-card" :style="{ '--tier-color': tierConfig.color, '--tier-gradient': tierConfig.gradient }">
    <!-- Card surface -->
    <div class="member-card-surface">
      <!-- Tier banner -->
      <div class="member-card-tier">
        <span class="member-card-tier-icon">{{ tierConfig.icon }}</span>
        <span class="member-card-tier-label">{{ tierConfig.label }}</span>
      </div>

      <!-- Identity -->
      <div class="member-card-identity">
        <div class="member-card-avatar">{{ avatarEmoji || "🥟" }}</div>
        <div class="member-card-info">
          <span class="member-card-name">{{ name || "Guest" }}</span>
          <span class="member-card-since">Member since {{ memberSince ? new Date(memberSince).toLocaleDateString("en", { month: "short", year: "numeric" }) : "today" }}</span>
        </div>
      </div>

      <!-- Points -->
      <div class="member-card-points">
        <div class="member-card-points-row">
          <span class="member-card-points-value">{{ points }}</span>
          <span class="member-card-points-label">points</span>
        </div>
        <div class="member-card-lifetime">{{ lifetimePoints }} lifetime</div>
      </div>

      <!-- Progress to next tier -->
      <div v-if="nextTier" class="member-card-progress">
        <div class="member-card-progress-bar">
          <div class="member-card-progress-fill" :style="{ width: `${progress}%` }" />
        </div>
        <span class="member-card-progress-label">{{ progress }}% to {{ nextTier.id }}</span>
      </div>
      <div v-else class="member-card-max">MAX TIER 🐉</div>

      <!-- Stats row -->
      <div class="member-card-stats">
        <div class="member-card-stat">
          <span class="member-card-stat-value">{{ visits }}</span>
          <span class="member-card-stat-label">visits</span>
        </div>
        <div class="member-card-stat">
          <span class="member-card-stat-value">{{ streak }}🔥</span>
          <span class="member-card-stat-label">streak</span>
        </div>
        <div class="member-card-stat">
          <span class="member-card-stat-value">{{ displayUid }}</span>
          <span class="member-card-stat-label">card</span>
        </div>
      </div>

      <!-- NFC indicator -->
      <div class="member-card-nfc">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M6 8.5a6 6 0 0 1 12 0M8 11a3 3 0 0 1 6 0M10 13.5v2" stroke-linecap="round" />
        </svg>
        <span>Tap to order</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.member-card {
  --tier-color: #D4A574;
  --tier-gradient: linear-gradient(135deg, #F5E6D3 0%, #D4A574 100%);
  width: 100%;
  max-width: 340px;
}

.member-card-surface {
  background: var(--tier-gradient);
  border-radius: 1.25rem;
  padding: 1.25rem;
  position: relative;
  overflow: hidden;
  box-shadow:
    0 4px 20px -4px color-mix(in srgb, var(--tier-color) 40%, transparent),
    0 1px 3px rgba(0, 0, 0, 0.08);
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-height: 200px;
}
/* Subtle pattern overlay */
.member-card-surface::before {
  content: "";
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 80% 20%, rgba(255, 255, 255, 0.15) 0%, transparent 50%);
  pointer-events: none;
}

/* Tier */
.member-card-tier {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  position: relative;
  z-index: 1;
}
.member-card-tier-icon {
  font-size: 1.1rem;
}
.member-card-tier-label {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(0, 0, 0, 0.6);
}

/* Identity */
.member-card-identity {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  position: relative;
  z-index: 1;
}
.member-card-avatar {
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  border: 2px solid rgba(255, 255, 255, 0.4);
}
.member-card-info {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}
.member-card-name {
  font-size: 1rem;
  font-weight: 700;
  color: rgba(0, 0, 0, 0.85);
}
.member-card-since {
  font-size: 0.62rem;
  color: rgba(0, 0, 0, 0.45);
}

/* Points */
.member-card-points {
  position: relative;
  z-index: 1;
}
.member-card-points-row {
  display: flex;
  align-items: baseline;
  gap: 0.35rem;
}
.member-card-points-value {
  font-size: 1.75rem;
  font-weight: 800;
  color: rgba(0, 0, 0, 0.85);
  line-height: 1;
}
.member-card-points-label {
  font-size: 0.7rem;
  color: rgba(0, 0, 0, 0.45);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.member-card-lifetime {
  font-size: 0.62rem;
  color: rgba(0, 0, 0, 0.35);
  margin-top: 0.15rem;
}

/* Progress */
.member-card-progress {
  position: relative;
  z-index: 1;
}
.member-card-progress-bar {
  height: 4px;
  background: rgba(0, 0, 0, 0.1);
  border-radius: 999px;
  overflow: hidden;
}
.member-card-progress-fill {
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  border-radius: 999px;
  transition: width 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.member-card-progress-label {
  font-size: 0.6rem;
  color: rgba(0, 0, 0, 0.4);
  margin-top: 0.2rem;
  display: block;
}
.member-card-max {
  font-size: 0.75rem;
  font-weight: 700;
  color: rgba(0, 0, 0, 0.6);
  position: relative;
  z-index: 1;
}

/* Stats */
.member-card-stats {
  display: flex;
  gap: 1rem;
  position: relative;
  z-index: 1;
}
.member-card-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.1rem;
}
.member-card-stat-value {
  font-size: 0.85rem;
  font-weight: 700;
  color: rgba(0, 0, 0, 0.75);
}
.member-card-stat-label {
  font-size: 0.55rem;
  color: rgba(0, 0, 0, 0.4);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

/* NFC */
.member-card-nfc {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.62rem;
  color: rgba(0, 0, 0, 0.35);
  position: relative;
  z-index: 1;
  margin-top: auto;
}
</style>
