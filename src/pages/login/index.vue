<script setup lang="ts">
import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useQuasar } from "quasar";
import { useAuthStore } from "@/stores/auth";
import BrandMark from "@/components/BrandMark.vue";

const router = useRouter();
const route = useRoute();
const $q = useQuasar();
const auth = useAuthStore();

const email = ref("");
const password = ref("");
const loading = ref(false);

// Флаг ставит layout/заглушка после загрузки настроек.
const maintenanceMode = ref(localStorage.getItem("maintenance_mode") === "1");

async function onSubmit() {
  loading.value = true;
  try {
    await auth.login(email.value, password.value);
    $q.notify({ type: "positive", message: "Добро пожаловать!" });
    // Возвращаем туда, откуда выкинул guard
    const redirect = route.query.redirect;
    await router.push(
      typeof redirect === "string" && redirect.startsWith("/") ? redirect : "/"
    );
  } catch (err: unknown) {
    const msg =
      (err as { response?: { data?: { detail?: string } } }).response?.data
        ?.detail || "Ошибка входа";
    $q.notify({ type: "negative", message: msg });
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <q-layout view="hHh lpR fFf">
    <q-page-container>
      <q-page class="auth-shell flex flex-center q-pa-md">
        <div class="auth-card">
          <BrandMark :size="52" vertical class="q-mb-lg" />

          <div class="text-center q-mb-lg">
            <h1 class="auth-title">С возвращением</h1>
            <p class="auth-subtitle">Войдите, чтобы продолжить</p>
          </div>

          <div v-if="maintenanceMode" class="auth-notice">
            <q-icon name="construction" size="18px" />
            <span>
              На сайте ведутся технические работы. Вход доступен только
              администраторам.
            </span>
          </div>

          <q-form class="q-gutter-md" @submit="onSubmit">
            <q-input
              v-model="email"
              label="Email"
              type="email"
              outlined
              :rules="[v => !!v || 'Укажите email']"
            />
            <q-input
              v-model="password"
              label="Пароль"
              type="password"
              outlined
              :rules="[v => !!v || 'Укажите пароль']"
            />

            <q-btn
              label="Войти"
              type="submit"
              color="primary"
              size="lg"
              no-caps
              class="full-width q-mt-sm"
              :loading="loading"
            />
          </q-form>

          <div class="auth-foot">
            Нет аккаунта?
            <router-link to="/register" class="auth-link">
              Зарегистрироваться
            </router-link>
          </div>

          <router-link to="/" class="auth-back">
            <q-icon name="arrow_forward" size="16px" class="auth-back__icon" />
            На главную
          </router-link>
        </div>
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<style scoped>
.auth-card {
  width: 420px;
  max-width: 100%;
  padding: 40px 36px 32px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-lg);
}

.auth-title {
  font-size: 1.6rem;
  margin: 0 0 4px;
}

.auth-subtitle {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-muted);
}

.auth-notice {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 20px;
  padding: 10px 12px;
  border-radius: var(--radius);
  background: rgba(201, 169, 110, 0.14);
  color: var(--text-muted);
  font-size: 0.8rem;
  line-height: 1.5;
}

.auth-foot {
  margin-top: 24px;
  text-align: center;
  font-size: 0.88rem;
  color: var(--text-muted);
}

.auth-link {
  font-weight: 500;
  margin-left: 4px;
}

.auth-back {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: 20px;
  font-size: 0.82rem;
  color: var(--text-faint);
}

.auth-back__icon {
  transform: rotate(180deg);
}

@media (max-width: 480px) {
  .auth-card {
    padding: 30px 22px 24px;
  }
}
</style>
