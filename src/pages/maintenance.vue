<script setup lang="ts">
import { onMounted } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { fetchSiteSettings } from "@/services/siteSettings";
import BrandMark from "@/components/BrandMark.vue";

const router = useRouter();
const auth = useAuthStore();

async function checkAndRedirect() {
  try {
    const settings = await fetchSiteSettings();
    if (!settings.maintenance_mode) {
      localStorage.removeItem("maintenance_mode");
      await router.replace("/");
      return;
    }
    localStorage.setItem("maintenance_mode", "1");
  } catch {
    // Если настройки недоступны, оставляем на странице.
  }
}

onMounted(() => {
  // Админам здесь делать нечего — у них доступ к сайту.
  if (auth.isAdmin) {
    void router.replace("/");
    return;
  }
  void checkAndRedirect();
});
</script>

<template>
  <div class="maintenance-page">
    <div class="maintenance-card">
      <div class="maintenance-card__brand">
        <BrandMark :size="54" />
      </div>
      <div class="maintenance-card__icon">
        <q-icon name="construction" size="42px" color="primary" />
      </div>
      <h1 class="maintenance-card__title">Ведутся технические работы</h1>
      <p class="maintenance-card__text">
        Сайт временно недоступен. Мы уже работаем над обновлением и скоро
        вернёмся. Пожалуйста, загляните немного позже.
      </p>

      <div class="maintenance-card__actions">
        <q-btn
          flat
          no-caps
          color="primary"
          icon="refresh"
          label="Проверить снова"
          @click="checkAndRedirect"
        />
        <router-link
          v-if="!auth.isAuthenticated"
          to="/login"
          class="maintenance-card__login"
        >
          Вход для администраторов
        </router-link>
      </div>
    </div>
  </div>
</template>

<style scoped>
.maintenance-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
  background:
    radial-gradient(
      ellipse 55% 45% at 50% 0%,
      rgba(201, 169, 110, 0.12),
      transparent 70%
    ),
    var(--bg);
}

.maintenance-card {
  width: 100%;
  max-width: 520px;
  padding: 40px 36px 32px;
  border-radius: calc(var(--radius) + 6px);
  background: var(--surface);
  border: 1px solid var(--border);
  box-shadow: 0 24px 60px rgba(44, 36, 24, 0.08);
  text-align: center;
}

.maintenance-card__brand {
  display: flex;
  justify-content: center;
  margin-bottom: 20px;
}

.maintenance-card__icon {
  width: 72px;
  height: 72px;
  margin: 0 auto 20px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(201, 169, 110, 0.12);
}

.maintenance-card__title {
  margin: 0 0 12px;
  font-family: var(--font-serif);
  font-size: clamp(1.5rem, 3.2vw, 2rem);
  font-weight: 600;
  color: var(--text);
}

.maintenance-card__text {
  margin: 0 0 28px;
  font-size: 0.95rem;
  line-height: 1.7;
  color: var(--text-muted);
}

.maintenance-card__actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.maintenance-card__login {
  font-size: 0.85rem;
  color: var(--text-faint);
  text-decoration: none;
  transition: color 0.2s;
}

.maintenance-card__login:hover {
  color: var(--primary);
}
</style>
