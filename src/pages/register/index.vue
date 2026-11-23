<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { useQuasar } from "quasar";
import { useAuthStore } from "@/stores/auth";
import BrandMark from "@/components/BrandMark.vue";

const router = useRouter();
const $q = useQuasar();
const auth = useAuthStore();

const form = ref({
  email: "",
  first_name: "",
  last_name: "",
  password: "",
  password_confirm: ""
});

const loading = ref(false);

async function onSubmit() {
  loading.value = true;
  try {
    await auth.register(form.value);
    $q.notify({
      type: "positive",
      message: "Регистрация успешна. Войдите в аккаунт."
    });
    await router.push("/login");
  } catch (err: unknown) {
    const data = (
      err as { response?: { data?: Record<string, string[]> } }
    ).response?.data;
    let msg = "Ошибка регистрации";
    if (data) {
      const first = Object.values(data)[0];
      if (Array.isArray(first) && first[0]) msg = first[0];
    }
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
            <h1 class="auth-title">Присоединиться к общине</h1>
            <p class="auth-subtitle">
              Регистрация открывает комментарии и раздел прихожан
            </p>
          </div>

          <q-form class="q-gutter-md" @submit="onSubmit">
            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-6">
                <q-input
                  v-model="form.first_name"
                  label="Имя"
                  outlined
                  :rules="[(v) => !!v || 'Укажите имя']"
                />
              </div>
              <div class="col-12 col-sm-6">
                <q-input v-model="form.last_name" label="Фамилия" outlined />
              </div>
            </div>

            <q-input
              v-model="form.email"
              label="Email"
              type="email"
              outlined
              :rules="[(v) => !!v || 'Укажите email']"
            />
            <q-input
              v-model="form.password"
              label="Пароль"
              type="password"
              outlined
              :rules="[(v) => (!!v && v.length >= 8) || 'Минимум 8 символов']"
            />
            <q-input
              v-model="form.password_confirm"
              label="Повторите пароль"
              type="password"
              outlined
              :rules="[(v) => v === form.password || 'Пароли не совпадают']"
            />

            <q-btn
              label="Создать аккаунт"
              type="submit"
              color="primary"
              size="lg"
              no-caps
              class="full-width q-mt-sm"
              :loading="loading"
            />
          </q-form>

          <div class="auth-foot">
            Уже есть аккаунт?
            <router-link to="/login" class="auth-link">Войти</router-link>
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
  width: 480px;
  max-width: 100%;
  padding: 40px 36px 32px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-lg);
}

.auth-title {
  font-size: 1.5rem;
  margin: 0 0 4px;
}

.auth-subtitle {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.5;
  color: var(--text-muted);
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
