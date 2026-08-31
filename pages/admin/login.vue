<script setup lang="ts">
// Staff login — the "unfold into the OS" entry point.
import { ref } from "vue";
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";

definePageMeta({ layout: "minimal" });

const auth = useAuth();
const locale = useLocale();
const router = useRouter();

const email = ref("");
const password = ref("");
const error = ref("");
const submitting = ref(false);
const folded = ref(true);

onMounted(async () => {
  setTimeout(() => { folded.value = false; }, 100);
  // If already authenticated, skip login
  await auth.fetchMe();
  if (auth.isAuthenticated.value) router.push("/admin");
});

async function handleSubmit() {
  if (submitting.value) return;
  error.value = "";
  submitting.value = true;
  try {
    await auth.login(email.value, password.value);
    router.push("/admin");
  } catch {
    error.value = locale.t("admin.loginError");
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="login-unfold">
    <div class="login-paper" :class="{ 'login-paper-unfolded': !folded }">
      <!-- Corner fold -->
      <div class="login-corner-fold" />

      <div class="login-inner">
        <img src="/logo-round.jpg" alt="FULALA" class="login-logo" />
        <h1 class="login-title">Staff OS</h1>
        <p class="login-subtitle">FULALA command center</p>

        <form @submit.prevent="handleSubmit">
          <div v-if="error" class="login-error">{{ error }}</div>

          <div class="login-field">
            <label for="email">Email</label>
            <input id="email" v-model="email" type="email" required autocomplete="username" placeholder="you@fulala" />
          </div>

          <div class="login-field">
            <label for="password">Password</label>
            <input id="password" v-model="password" type="password" required autocomplete="current-password" placeholder="••••••••" />
          </div>

          <button type="submit" class="login-btn" :disabled="submitting">
            {{ submitting ? "…" : "Unfold →" }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-unfold {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: linear-gradient(135deg, #f8f6f0 0%, #f0ece4 50%, #ebe5db 100%);
}

.login-paper {
  width: 100%;
  max-width: 340px;
  aspect-ratio: 1 / 1;
  background: #fff;
  border-radius: 0.5rem;
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.04),
    0 8px 30px -8px rgba(0, 0, 0, 0.08),
    0 0 0 1px rgba(0, 0, 0, 0.03);
  position: relative;
  overflow: hidden;
  opacity: 0;
  transform: scale(0.85) rotateX(5deg);
  transform-origin: top center;
  transition: all 0.7s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.login-paper-unfolded {
  opacity: 1;
  transform: scale(1) rotateX(0deg);
}

.login-corner-fold {
  position: absolute;
  top: 0;
  right: 0;
  width: 3rem;
  height: 3rem;
  background: linear-gradient(135deg, transparent 50%, rgba(0, 0, 0, 0.03) 50%);
  clip-path: polygon(100% 0, 0 0, 100% 100%);
  transition: all 0.3s ease;
  z-index: 2;
}
.login-paper:hover .login-corner-fold {
  width: 3.5rem;
  height: 3.5rem;
}

.login-inner {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem;
}

.login-logo {
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 50%;
  object-fit: cover;
  margin-bottom: 0.75rem;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
  animation: logo-breathe 3s ease-in-out infinite;
}
@keyframes logo-breathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.04); }
}

.login-title {
  font-size: 1.25rem;
  font-weight: 700;
  color: #2C2C2C;
  margin: 0;
}
.login-subtitle {
  font-size: 0.8rem;
  color: #6B6B6B;
  margin: 0.2rem 0 1.5rem;
}

.login-error {
  padding: 0.6rem;
  background: #FEF2F2;
  color: #DC2626;
  border-radius: 0.4rem;
  font-size: 0.8rem;
  margin-bottom: 0.75rem;
  width: 100%;
  text-align: center;
  box-sizing: border-box;
}

.login-field {
  width: 100%;
  margin-bottom: 0.85rem;
}
.login-field label {
  display: block;
  font-size: 0.75rem;
  font-weight: 600;
  color: #525252;
  margin-bottom: 0.3rem;
}
.login-field input {
  width: 100%;
  padding: 0.6rem 0.75rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.5rem;
  font-size: 0.9rem;
  color: #2C2C2C;
  background: #FAFAF8;
  transition: all 0.15s ease;
  box-sizing: border-box;
}
.login-field input:focus {
  outline: none;
  border-color: #E83636;
  box-shadow: 0 0 0 3px rgba(232, 54, 54, 0.08);
  background: #fff;
}

.login-btn {
  width: 100%;
  padding: 0.7rem;
  background: #2C2C2C;
  color: #fff;
  border: none;
  border-radius: 0.5rem;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  margin-top: 0.25rem;
}
.login-btn:hover {
  background: #1a1a1a;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}
.login-btn:disabled { opacity: 0.5; cursor: not-allowed; }

@media (max-width: 400px) {
  .login-paper { aspect-ratio: auto; min-height: 420px; }
}
@media (prefers-reduced-motion: reduce) {
  .login-paper { transition: opacity 0.3s ease; transform: none; }
  .login-paper-unfolded { opacity: 1; }
  .login-logo { animation: none; }
}
</style>
