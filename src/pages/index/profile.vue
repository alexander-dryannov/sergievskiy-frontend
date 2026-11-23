<route lang="yaml">
meta:
  requiresAuth: true
</route>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useQuasar } from "quasar";
import { useAuthStore, type UserInfo } from "@/stores/auth";

const $q = useQuasar();
const auth = useAuthStore();

const profile = ref<UserInfo | null>(null);
const loading = ref(true);

const initials = computed(() => {
  const first = profile.value?.first_name?.[0] ?? "";
  const last = profile.value?.last_name?.[0] ?? "";
  return (first + last).toUpperCase() || "?";
});

const roleLabel = computed(() => {
  switch (profile.value?.role) {
    case "superadmin":
      return "Суперадмин";
    case "admin":
      return "Администратор";
    default:
      return "Прихожанин";
  }
});

const roleTone = computed(() => {
  switch (profile.value?.role) {
    case "superadmin":
      return "role--super";
    case "admin":
      return "role--admin";
    default:
      return "role--user";
  }
});

onMounted(async () => {
  try {
    profile.value = await auth.fetchProfile();
  } catch {
    $q.notify({ type: "negative", message: "Не удалось загрузить профиль" });
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <q-page class="page">
    <div class="page__inner">
      <div class="q-mb-lg">
        <div class="eyebrow q-mb-xs">Личный кабинет</div>
        <h1 class="page-title">Профиль</h1>
      </div>

      <div v-if="loading" class="flex flex-center q-pa-xl">
        <q-spinner color="primary" size="2.6em" />
      </div>

      <template v-else-if="profile">
        <div class="profile-hero">
          <q-avatar size="72px" class="profile-avatar">
            {{ initials }}
          </q-avatar>

          <div class="profile-hero__info">
            <div class="profile-hero__name">
              {{ profile.first_name }}
              <span v-if="profile.last_name">{{ profile.last_name }}</span>
            </div>
            <div class="profile-hero__email">{{ profile.email }}</div>
            <span class="role-badge" :class="roleTone">{{ roleLabel }}</span>
          </div>
        </div>

        <div class="row q-col-gutter-md q-mt-md">
          <div class="col-12 col-md-7">
            <div class="soft-card q-pa-lg">
              <div class="card-heading q-mb-md">Персональные данные</div>

              <div class="data-row">
                <span class="data-row__label">Имя</span>
                <span class="data-row__value">{{ profile.first_name }}</span>
              </div>
              <div class="data-row">
                <span class="data-row__label">Фамилия</span>
                <span class="data-row__value">
                  {{ profile.last_name || "—" }}
                </span>
              </div>
              <div class="data-row">
                <span class="data-row__label">Email</span>
                <span class="data-row__value">{{ profile.email }}</span>
              </div>
              <div class="data-row">
                <span class="data-row__label">Дата регистрации</span>
                <span class="data-row__value">
                  {{ new Date(profile.created_at).toLocaleDateString("ru-RU") }}
                </span>
              </div>
            </div>
          </div>

          <div class="col-12 col-md-5">
            <div class="soft-card q-pa-lg">
              <div class="card-heading q-mb-md">Возможности</div>

              <div class="perk">
                <q-icon name="newspaper" size="18px" />
                <span>Комментарии к новостям</span>
              </div>
              <div class="perk">
                <q-icon name="groups" size="18px" />
                <span>Публикация работ и объявлений</span>
              </div>
              <div class="perk">
                <q-icon name="volunteer_activism" size="18px" />
                <span>Участие в жизни прихода</span>
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>
  </q-page>
</template>

<style scoped>
.page {
  padding: 28px 20px 48px;
}

.page__inner {
  max-width: 900px;
  margin: 0 auto;
}

.page-title {
  font-size: clamp(1.7rem, 3vw, 2.2rem);
  margin: 0;
}

/* --- Шапка профиля --- */

.profile-hero {
  display: flex;
  align-items: center;
  gap: 22px;
  padding: 28px;
  border-radius: var(--radius-xl);
  border: 1px solid var(--border);
  background:
    radial-gradient(
      120% 140% at 100% 0%,
      rgba(194, 168, 120, 0.18) 0%,
      rgba(194, 168, 120, 0) 55%
    ),
    linear-gradient(135deg, var(--surface) 0%, var(--surface-soft) 100%);
  box-shadow: var(--shadow-sm);
}

.profile-avatar {
  flex: none;
  background: linear-gradient(145deg, var(--brand-soft), var(--sage-soft));
  color: var(--brand-dark);
  font-size: 1.5rem;
  font-weight: 600;
  border: 1px solid var(--border);
}

.profile-hero__name {
  font-family: var(--font-serif);
  font-size: 1.5rem;
  color: var(--text);
}

.profile-hero__email {
  font-size: 0.9rem;
  color: var(--text-muted);
  margin-top: 2px;
}

.role-badge {
  display: inline-block;
  margin-top: 10px;
  padding: 3px 12px;
  border-radius: var(--radius-pill);
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.role--super {
  background: var(--gold-soft);
  color: var(--gold-dark);
}

.role--admin {
  background: var(--brand-soft);
  color: var(--brand-dark);
}

.role--user {
  background: var(--sage-soft);
  color: #5f7357;
}

/* --- Карточки --- */

.card-heading {
  font-weight: 600;
  color: var(--text);
}

.data-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 0;
  border-top: 1px solid var(--border);
}

.data-row:first-of-type {
  border-top: none;
}

.data-row__label {
  font-size: 0.86rem;
  color: var(--text-muted);
}

.data-row__value {
  font-weight: 500;
  color: var(--text);
  text-align: right;
  word-break: break-word;
}

.perk {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  font-size: 0.9rem;
  color: var(--text-muted);
}

.perk .q-icon {
  color: var(--brand);
}

@media (max-width: 600px) {
  .page {
    padding: 18px 14px 40px;
  }

  .profile-hero {
    padding: 22px;
    gap: 16px;
  }
}
</style>
