<script setup lang="ts">
// ============================================================================
// Contact (fulala.cz/contact) — info + form + FAQ, dense single-viewport layout.
// Faithful port of apps/web-site/src/routes/contact/+page.svelte.
// ============================================================================
import { ref } from "vue";
import { useLocale } from "~/composables/useLocale.ts";

const locale = useLocale();

type FormState = "idle" | "sending" | "success" | "error";
const formState = ref<FormState>("idle");

const form = ref({ name: "", email: "", subject: "", message: "" });

const emails = [
  { addr: "ahoj@fulala.cz", flag: "🇨🇿" },
  { addr: "hello@fulala.cz", flag: "🇬🇧" },
  { addr: "nihao@fulala.cz", flag: "🇨🇳" },
  { addr: "bonjour@fulala.cz", flag: "🇫🇷" },
  { addr: "ciao@fulala.cz", flag: "🇮🇹" },
  { addr: "nazdar@fulala.cz", flag: "🇨🇿" },
];

const faqs = [
  { qKey: "contact.faq1q" as const, aKey: "contact.faq1a" as const },
  { qKey: "contact.faq2q" as const, aKey: "contact.faq2a" as const },
  { qKey: "contact.faq3q" as const, aKey: "contact.faq3a" as const },
  { qKey: "contact.faq4q" as const, aKey: "contact.faq4a" as const },
];

async function handleSubmit() {
  formState.value = "sending";
  await new Promise((r) => setTimeout(r, 1500));
  formState.value = "success";
}

function resetForm() {
  form.value = { name: "", email: "", subject: "", message: "" };
  formState.value = "idle";
}
</script>

<template>
  <div class="max-w-5xl mx-auto px-6 py-8 md:py-12">
    <!-- Header -->
    <header class="text-center mb-8">
      <h1 class="text-4xl md:text-5xl text-fulala-red text-shadow mb-2">
        {{ locale.t("contact.title") }}
      </h1>
      <p class="text-sm text-soy-brown/70">
        {{ locale.t("contact.subtitle") }}
      </p>
    </header>

    <!-- Two columns: info + form -->
    <div class="grid md:grid-cols-2 gap-6 mb-8">
      <!-- Contact info -->
      <div class="flex flex-col gap-5">
        <h2 class="text-2xl text-ink-black">{{ locale.t("contact.info") }}</h2>

        <div class="flex items-start gap-3">
          <span class="text-2xl">📍</span>
          <div>
            <p class="text-xs uppercase tracking-wide text-soy-brown/50">{{ locale.t("contact.address") }}</p>
            <a href="https://maps.app.goo.gl/mE8kQm8nSKFb5P2H7" class="text-base text-ink-black hover:text-fulala-red transition-colors">
              {{ locale.t("contact.addressValue") }}
            </a>
            <p class="text-xs text-soy-brown/50">{{ locale.t("contact.addressSubtext") }}</p>
          </div>
        </div>

        <div class="flex items-start gap-3">
          <span class="text-2xl">⏰</span>
          <div>
            <p class="text-xs uppercase tracking-wide text-soy-brown/50">{{ locale.t("contact.hours") }}</p>
            <p class="text-base text-ink-black">{{ locale.t("contact.hoursValue") }}</p>
            <p class="text-xs text-soy-brown/50">{{ locale.t("contact.hoursClosed") }}</p>
          </div>
        </div>

        <div class="flex items-start gap-3">
          <span class="text-2xl">📧</span>
          <div>
            <p class="text-xs uppercase tracking-wide text-soy-brown/50">{{ locale.t("contact.email") }}</p>
            <div class="space-y-0.5 mt-1">
              <a
                v-for="item in emails"
                :key="item.addr"
                :href="`mailto:${item.addr}`"
                class="block text-sm text-ink-black hover:text-fulala-red transition-colors"
              >
                <span class="mr-1">{{ item.flag }}</span>{{ item.addr }}
              </a>
            </div>
          </div>
        </div>

        <!-- Map embed -->
        <div class="rounded-xl overflow-hidden border border-border">
          <iframe
            title="FULALA location"
            src="https://www.google.com/maps?q=50.0892311,14.4202074&z=17&output=embed"
            width="100%"
            height="200"
            style="border: 0;"
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>

      <!-- Contact form -->
      <div>
        <h2 class="text-2xl mb-4 text-ink-black">{{ locale.t("contact.sendMessage") }}</h2>

        <div v-if="formState === 'success'" class="p-6 rounded-xl text-center bg-tiger-orange/30">
          <div class="text-4xl mb-3">🎉</div>
          <h3 class="text-xl mb-1 text-ink-black">{{ locale.t("contact.messageSent") }}</h3>
          <p class="text-sm mb-4 text-soy-brown/70">{{ locale.t("contact.messageSentDesc") }}</p>
          <button class="btn-secondary px-5 py-2" @click="resetForm">{{ locale.t("contact.sendAnother") }}</button>
        </div>

        <form v-else class="flex flex-col gap-4" @submit.prevent="handleSubmit">
          <div>
            <label for="contact-name" class="block text-sm mb-1 text-soy-brown/70">{{ locale.t("contact.yourName") }}</label>
            <input id="contact-name" v-model="form.name" type="text" required :disabled="formState === 'sending'"
              class="w-full px-4 py-2.5 bg-white border-2 border-tiger-orange rounded-lg focus:outline-none focus:border-fulala-red transition-colors disabled:opacity-50"
              :placeholder="locale.t('contact.namePlaceholder')" />
          </div>
          <div>
            <label for="contact-email" class="block text-sm mb-1 text-soy-brown/70">{{ locale.t("contact.emailLabel") }}</label>
            <input id="contact-email" v-model="form.email" type="email" required :disabled="formState === 'sending'"
              class="w-full px-4 py-2.5 bg-white border-2 border-tiger-orange rounded-lg focus:outline-none focus:border-fulala-red transition-colors disabled:opacity-50"
              :placeholder="locale.t('contact.emailPlaceholder')" />
          </div>
          <div>
            <label for="contact-subject" class="block text-sm mb-1 text-soy-brown/70">{{ locale.t("contact.subject") }}</label>
            <select id="contact-subject" v-model="form.subject" required :disabled="formState === 'sending'"
              class="w-full px-4 py-2.5 bg-white border-2 border-tiger-orange rounded-lg focus:outline-none focus:border-fulala-red transition-colors disabled:opacity-50">
              <option value="">{{ locale.t("contact.selectTopic") }}</option>
              <option value="general">{{ locale.t("contact.optGeneral") }}</option>
              <option value="reservation">{{ locale.t("contact.optReservation") }}</option>
              <option value="catering">{{ locale.t("contact.optCatering") }}</option>
              <option value="feedback">{{ locale.t("contact.optFeedback") }}</option>
              <option value="other">{{ locale.t("contact.optOther") }}</option>
            </select>
          </div>
          <div>
            <label for="contact-message" class="block text-sm mb-1 text-soy-brown/70">{{ locale.t("contact.message") }}</label>
            <textarea id="contact-message" v-model="form.message" rows="4" required :disabled="formState === 'sending'"
              class="w-full px-4 py-2.5 bg-white border-2 border-tiger-orange rounded-lg focus:outline-none focus:border-fulala-red transition-colors resize-none disabled:opacity-50"
              :placeholder="locale.t('contact.messagePlaceholder')" />
          </div>
          <button type="submit" :disabled="formState === 'sending'" class="btn-primary w-full py-2.5 disabled:opacity-50">
            <span v-if="formState === 'sending'" class="inline-flex items-center gap-2">
              <span class="animate-spin">🥟</span>{{ locale.t("contact.sending") }}
            </span>
            <span v-else>{{ locale.t("contact.sendBtn") }}</span>
          </button>
        </form>
      </div>
    </div>

    <!-- FAQ -->
    <div>
      <h2 class="text-2xl text-center mb-4 text-ink-black">{{ locale.t("contact.commonQuestions") }}</h2>
      <div class="grid md:grid-cols-2 gap-3">
        <div
          v-for="faq in faqs"
          :key="faq.qKey"
          class="p-4 rounded-xl bg-tiger-orange/15 border border-tiger-orange/20"
        >
          <h3 class="text-sm font-medium mb-1 text-ink-black">{{ locale.t(faq.qKey) }}</h3>
          <p class="text-xs text-soy-brown/70">{{ locale.t(faq.aKey) }}</p>
        </div>
      </div>
    </div>
  </div>
</template>
