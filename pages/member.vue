<script setup lang="ts">
/**
 * Member Profile — the gamified dashboard a member sees after tapping.
 * Shows their card, points, tier progress, transaction history, achievements.
 * This is the "membership card experience" — personal, rewarding, sticky.
 */

import { useGameBus } from '~/composables/useGameBus.ts'

definePageMeta({ layout: 'ordering' })

const route = useRoute()
const _game = useGameBus()

const member = ref<any>(null)
const transactions = ref<any[]>([])
const _activeTab = ref<'card' | 'history' | 'achievements'>('card')

onMounted(async () => {
  const memberId = route.query.member as string
  if (!memberId) return

  try {
    const res = await $fetch<{ member: any; transactions: any[] }>(`/api/members/${memberId}`)
    member.value = res.member
    transactions.value = res.transactions
  } catch {
    // Demo data
    member.value = {
      id: memberId,
      name: 'Tereza',
      cardUid: 'DEMO001',
      tier: 'dumpling',
      points: 340,
      lifetimePoints: 840,
      visits: 12,
      streak: 3,
      avatarEmoji: '🥟',
      createdAt: Date.now() - 90 * 86400000,
      storeId: 'store-main',
    }
    transactions.value = [
      {
        id: '1',
        type: 'order',
        pointsDelta: 45,
        description: 'Order #128',
        at: Date.now() - 86400000,
      },
      {
        id: '2',
        type: 'visit',
        pointsDelta: 5,
        description: 'Visit streak x3',
        at: Date.now() - 86400000,
      },
      {
        id: '3',
        type: 'order',
        pointsDelta: 32,
        description: 'Order #121',
        at: Date.now() - 3 * 86400000,
      },
      {
        id: '4',
        type: 'achievement',
        pointsDelta: 50,
        description: 'First Dumpling!',
        at: Date.now() - 7 * 86400000,
      },
    ]
  }
})

const _achievements = [
  {
    id: 'first_order',
    name: 'First Bite',
    icon: '🥟',
    desc: 'Place your first order',
    unlocked: true,
  },
  { id: 'streak_3', name: 'On Fire', icon: '🔥', desc: '3-visit streak', unlocked: true },
  { id: 'streak_7', name: 'Weekly Regular', icon: '📅', desc: '7-visit streak', unlocked: false },
  {
    id: 'spend_1000',
    name: 'Big Spender',
    icon: '💎',
    desc: 'Spend 1000 Kč total',
    unlocked: false,
  },
  { id: 'try_10', name: 'Explorer', icon: '🗺️', desc: 'Try 10 different dishes', unlocked: false },
  { id: 'night_owl', name: 'Night Owl', icon: '🦉', desc: 'Order after 21:00', unlocked: false },
]

function _formatTime(at: number): string {
  const diff = Date.now() - at
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
  return `${Math.floor(diff / 86400000)}d ago`
}
</script>

<template>
  <main class="member-page" v-if="member">
    <!-- Header -->
    <header class="member-header">
      <h1 class="member-title">Membership</h1>
      <NuxtLink to="/order" class="member-order-btn">Order now →</NuxtLink>
    </header>

    <!-- Tabs -->
    <nav class="member-tabs">
      <button
        v-for="t in (['card', 'history', 'achievements'] as const)"
        :key="t"
        class="member-tab"
        :class="{ active: activeTab === t }"
        @click="activeTab = t"
      >
        {{ t === 'card' ? 'Card' : t === 'history' ? 'History' : 'Achievements' }}
      </button>
    </nav>

    <!-- Card tab -->
    <div v-if="activeTab === 'card'" class="member-tab-content">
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
      <p class="member-hint">Tap this card at any FULALA table to order instantly.</p>
    </div>

    <!-- History tab -->
    <div v-else-if="activeTab === 'history'" class="member-tab-content">
      <div class="member-tx-list">
        <div v-for="tx in transactions" :key="tx.id" class="member-tx">
          <span class="member-tx-icon">
            {{ tx.type === 'order' ? '🛒' : tx.type === 'visit' ? '👋' : tx.type === 'achievement' ? '🏆' : '✨' }}
          </span>
          <div class="member-tx-info">
            <span class="member-tx-desc">{{ tx.description }}</span>
            <span class="member-tx-time">{{ formatTime(tx.at) }}</span>
          </div>
          <span class="member-tx-points" :class="{ negative: tx.pointsDelta < 0 }">
            {{ tx.pointsDelta > 0 ? '+' : '' }}{{ tx.pointsDelta }}
          </span>
        </div>
        <div v-if="transactions.length === 0" class="member-empty">No transactions yet</div>
      </div>
    </div>

    <!-- Achievements tab -->
    <div v-else class="member-tab-content">
      <div class="member-achievements">
        <div
          v-for="a in achievements"
          :key="a.id"
          class="member-achievement"
          :class="{ unlocked: a.unlocked }"
        >
          <span class="member-achievement-icon">{{ a.icon }}</span>
          <div class="member-achievement-info">
            <span class="member-achievement-name">{{ a.name }}</span>
            <span class="member-achievement-desc">{{ a.desc }}</span>
          </div>
          <span v-if="a.unlocked" class="member-achievement-check">✓</span>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.member-page {
  max-width: 420px;
  margin: 0 auto;
  padding: var(--grid-margin);
  padding-bottom: var(--space-8);
}

/* Header */
.member-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1.5rem;
}
.member-title {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-text);
  margin: 0;
}
.member-order-btn {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-fulala-red);
  text-decoration: none;
  padding: 0.4rem 0.8rem;
  border: 1px solid var(--color-fulala-red);
  border-radius: 999px;
  transition: all 0.12s ease;
}
.member-order-btn:hover {
  background: var(--color-fulala-red);
  color: #fff;
}

/* Tabs */
.member-tabs {
  display: flex;
  gap: 0.25rem;
  margin-bottom: 1.25rem;
  background: #f5f5f2;
  padding: 0.2rem;
  border-radius: 0.6rem;
}
.member-tab {
  flex: 1;
  padding: 0.5rem;
  border: none;
  background: none;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-text-muted);
  cursor: pointer;
  border-radius: 0.45rem;
  transition: all 0.12s ease;
  min-height: var(--touch-min);
}
.member-tab.active {
  background: #fff;
  color: var(--color-text);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}

/* Tab content */
.member-tab-content {
  animation: tab-enter 0.2s ease;
}
@keyframes tab-enter {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Card */
.member-hint {
  font-size: 0.72rem;
  color: var(--color-text-muted);
  text-align: center;
  margin-top: 1rem;
}

/* Transactions */
.member-tx-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.member-tx {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.65rem 0.75rem;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: 0.6rem;
}
.member-tx-icon {
  font-size: 1.1rem;
  flex-shrink: 0;
}
.member-tx-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}
.member-tx-desc {
  font-size: 0.78rem;
  font-weight: 500;
  color: var(--color-text);
}
.member-tx-time {
  font-size: 0.65rem;
  color: var(--color-text-muted);
}
.member-tx-points {
  font-size: 0.8rem;
  font-weight: 700;
  color: #16a34a;
  white-space: nowrap;
}
.member-tx-points.negative {
  color: #dc2626;
}
.member-empty {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  text-align: center;
  padding: 2rem 0;
}

/* Achievements */
.member-achievements {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.member-achievement {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.65rem 0.75rem;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: 0.6rem;
  opacity: 0.5;
  transition: opacity 0.15s ease;
}
.member-achievement.unlocked {
  opacity: 1;
}
.member-achievement-icon {
  font-size: 1.25rem;
  flex-shrink: 0;
}
.member-achievement-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}
.member-achievement-name {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--color-text);
}
.member-achievement-desc {
  font-size: 0.65rem;
  color: var(--color-text-muted);
}
.member-achievement-check {
  font-size: 0.85rem;
  color: #16a34a;
  font-weight: 700;
}
</style>
