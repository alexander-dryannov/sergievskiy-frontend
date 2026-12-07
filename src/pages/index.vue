<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { useSiteSettingsStore } from "@/stores/siteSettings";
import {
  connect,
  disconnect,
  notificationState
} from "@/services/notifications";
import BrandMark from "@/components/BrandMark.vue";
import UploadWidget from "@/components/gallery/UploadWidget.vue";

const router = useRouter();
const auth = useAuthStore();
const site = useSiteSettingsStore();
const leftDrawerOpen = ref(false);

// Шапка и hero читают настройки из store — грузим их один раз на макет.
onMounted(async () => {
  await site.load();
  syncMaintenanceMode();
});

/**
 * Режим «ведутся работы»: флаг нужен гарду роутера, поэтому дублируем
 * его в localStorage. Обычного пользователя сразу уводим на заглушку.
 */
function syncMaintenanceMode() {
  const active = !!site.settings.maintenance_mode;
  if (active) {
    localStorage.setItem("maintenance_mode", "1");
    if (!auth.isAdmin) {
      auth.clearAuth();
      void router.replace("/maintenance");
    }
  } else {
    localStorage.removeItem("maintenance_mode");
  }
}

const navItems = [
  { label: "Главная", icon: "home", to: "/" },
  { label: "Новости", icon: "newspaper", to: "/news" },
  { label: "Расписание", icon: "event", to: "/schedule" },
  { label: "Духовенство", icon: "church", to: "/clergy" },
  { label: "Галерея", icon: "photo_library", to: "/gallery" },
  // { label: "Прихожане", icon: "groups", to: "/community" },
  { label: "Контакты", icon: "contacts", to: "/contacts" }
  // { label: "О храме", icon: "auto_stories", to: "/about" }
];

// WebSocket-канал модерации держим открытым всё время в макете:
// уведомление о blocked-комментарии придёт, даже если админ на другой странице.
watch(
  () => [auth.isAdmin, auth.accessToken] as const,
  ([admin, token]) => {
    if (admin && token) connect(token);
    else disconnect();
  },
  { immediate: true }
);

onBeforeUnmount(disconnect);

const initials = computed(() => {
  const first = auth.user?.first_name?.[0] ?? "";
  const last = auth.user?.last_name?.[0] ?? "";
  return (first + last).toUpperCase() || "?";
});

const roleLabel = computed(() => {
  switch (auth.user?.role) {
    case "superadmin":
      return "Суперадмин";
    case "admin":
      return "Администратор";
    default:
      return "Прихожанин";
  }
});

async function onLogout() {
  await auth.logout();
  await router.push("/login");
}

/** Переход из меню: на телефоне drawer нужно закрыть вручную. */
function goTo(path: string) {
  leftDrawerOpen.value = false;
  void router.push(path);
}
</script>

<template>
  <q-layout view="lHh LpR lFf">
    <q-header class="app-header">
      <q-toolbar class="q-px-sm q-px-md-md">
        <q-btn
          flat
          round
          dense
          icon="menu"
          aria-label="Меню"
          class="lt-md q-mr-xs"
          @click="leftDrawerOpen = !leftDrawerOpen"
        />

        <router-link
          to="/"
          class="text-decoration-none flex items-center header-brand"
        >
          <BrandMark :size="40" />
        </router-link>

        <q-space />

        <!-- Авторизован -->
        <template v-if="auth.isAuthenticated">
          <q-btn flat no-caps class="q-px-sm" aria-label="Меню профиля">
            <q-avatar size="32px" class="user-avatar">
              {{ initials }}
            </q-avatar>
            <span class="q-ml-sm gt-xs">{{ auth.user?.first_name }}</span>

            <q-menu
              anchor="bottom right"
              self="top right"
              :offset="[0, 10]"
              class="profile-menu"
            >
              <div class="profile-menu__head">
                <div class="profile-menu__name">
                  {{ auth.user?.first_name }} {{ auth.user?.last_name }}
                </div>
                <div class="profile-menu__email">{{ auth.user?.email }}</div>
                <div class="profile-menu__role">{{ roleLabel }}</div>
              </div>
              <q-separator />
              <q-list padding dense>
                <q-item clickable v-ripple @click="router.push('/profile')">
                  <q-item-section avatar>
                    <q-icon name="person" size="20px" />
                  </q-item-section>
                  <q-item-section>Личный кабинет</q-item-section>
                </q-item>
                <q-item clickable v-ripple @click="onLogout">
                  <q-item-section avatar>
                    <q-icon name="logout" size="20px" />
                  </q-item-section>
                  <q-item-section>Выйти</q-item-section>
                </q-item>
              </q-list>
            </q-menu>
          </q-btn>
        </template>

        <!-- Аноним: на телефоне кнопки живут в меню, в шапке — от планшета -->
        <template v-else>
          <div class="gt-xs flex items-center">
            <q-btn
              flat
              dense
              no-caps
              icon="login"
              label="Войти"
              class="header-action q-px-sm"
              @click="router.push('/login')"
            />
            <q-btn
              unelevated
              dense
              no-caps
              icon="person_add"
              label="Регистрация"
              color="primary"
              class="header-action q-ml-xs q-px-md"
              @click="router.push('/register')"
            />
          </div>
        </template>
      </q-toolbar>
    </q-header>

    <q-drawer
      v-model="leftDrawerOpen"
      show-if-above
      :width="272"
      :breakpoint="1024"
      class="app-drawer"
    >
      <div class="drawer-inner column no-wrap fit">
        <div class="drawer-brand q-px-lg q-pt-lg q-pb-md lt-md">
          <BrandMark :size="44" />
        </div>

        <q-list class="q-px-sm q-pt-md">
          <q-item-label header>Разделы</q-item-label>

          <q-item
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            clickable
            v-ripple
            :exact="item.to === '/'"
          >
            <q-item-section avatar>
              <q-icon :name="item.icon" size="20px" />
            </q-item-section>
            <q-item-section>{{ item.label }}</q-item-section>
          </q-item>
        </q-list>

        <q-list v-if="auth.isAdmin" class="q-px-sm">
          <q-item-label header>Управление</q-item-label>

          <q-item to="/news/admin" clickable v-ripple>
            <q-item-section avatar>
              <q-icon name="newspaper" size="20px" />
            </q-item-section>
            <q-item-section>Новости</q-item-section>
            <q-item-section side>
              <q-badge v-if="notificationState.blockedUnread" color="negative">
                {{ notificationState.blockedUnread }}
              </q-badge>
            </q-item-section>
          </q-item>

          <q-item to="/gallery/admin" clickable v-ripple>
            <q-item-section avatar>
              <q-icon name="admin_panel_settings" size="20px" />
            </q-item-section>
            <q-item-section>Галерея</q-item-section>
          </q-item>

          <q-item to="/feasts/admin" clickable v-ripple>
            <q-item-section avatar>
              <q-icon name="celebration" size="20px" />
            </q-item-section>
            <q-item-section>Праздники</q-item-section>
          </q-item>

          <q-item to="/clergy/admin" clickable v-ripple>
            <q-item-section avatar>
              <q-icon name="manage_accounts" size="20px" />
            </q-item-section>
            <q-item-section>Духовенство</q-item-section>
          </q-item>

          <q-item to="/contacts/admin" clickable v-ripple>
            <q-item-section avatar>
              <q-icon name="contacts" size="20px" />
            </q-item-section>
            <q-item-section>Контакты</q-item-section>
          </q-item>

          <q-item to="/settings/admin" clickable v-ripple>
            <q-item-section avatar>
              <q-icon name="settings" size="20px" />
            </q-item-section>
            <q-item-section>Настройки сайта</q-item-section>
          </q-item>
        </q-list>

        <q-space />

        <!-- Аноним на телефоне: вход и регистрация — в меню, крупными кнопками -->
        <q-list v-if="!auth.isAuthenticated" class="q-px-md q-pb-md lt-sm">
          <q-item-label header>Аккаунт</q-item-label>
          <div class="drawer-auth">
            <q-btn
              outline
              no-caps
              color="primary"
              icon="login"
              label="Войти"
              class="full-width"
              @click="goTo('/login')"
            />
            <q-btn
              unelevated
              no-caps
              color="primary"
              icon="person_add"
              label="Зарегистрироваться"
              class="full-width q-mt-sm"
              @click="goTo('/register')"
            />
          </div>
        </q-list>

        <!-- <div class="drawer-footer q-pa-md">
          <div class="drawer-footer__card">
            <div class="eyebrow q-mb-xs">Помощь приходу</div>
            <div class="text-body2 muted q-mb-md">
              Пожертвования идут на содержание храма и социальные служения.
            </div>
            <q-btn
              unelevated
              no-caps
              color="primary"
              icon="volunteer_activism"
              label="Поддержать"
              class="full-width"
            />
          </div>
        </div> -->
      </div>
    </q-drawer>

    <q-page-container>
      <router-view />
    </q-page-container>

    <!-- Менеджер загрузок живёт в макете: прогресс виден на любой странице -->
    <UploadWidget />
  </q-layout>
</template>

<style scoped>
.user-avatar {
  background: linear-gradient(145deg, var(--brand-soft), var(--sage-soft));
  color: var(--brand-dark);
  font-size: 0.8rem;
  font-weight: 600;
  border: 1px solid var(--border);
}

/* Шапка: бренд сжимается первым, кнопки не выезжают за экран. */
.header-brand {
  min-width: 0;
  flex: 0 1 auto;
  overflow: hidden;
}

.header-brand :deep(.brand-mark__subtitle) {
  display: none;
}

.header-action {
  flex: none;
}

@media (min-width: 600px) {
  .header-brand :deep(.brand-mark__subtitle) {
    display: block;
  }
}

@media (max-width: 599px) {
  .header-brand :deep(.brand-mark__title) {
    font-size: 0.95rem;
  }
}

.profile-menu {
  min-width: 240px;
}

.profile-menu__head {
  padding: 16px 18px 12px;
}

.profile-menu__name {
  font-weight: 600;
  color: var(--text);
}

.profile-menu__email {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin-top: 2px;
}

.profile-menu__role {
  display: inline-block;
  margin-top: 8px;
  padding: 2px 10px;
  border-radius: var(--radius-pill);
  background: var(--gold-soft);
  color: var(--gold-dark);
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.drawer-inner {
  height: 100%;
}

.drawer-auth {
  display: flex;
  flex-direction: column;
}

.drawer-footer__card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
}
</style>
