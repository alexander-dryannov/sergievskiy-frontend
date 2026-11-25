<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useMeta } from "quasar";
import ClergyCard from "@/components/clergy/ClergyCard.vue";
import ClergyDetail from "@/components/clergy/ClergyDetail.vue";
import { fetchClergy } from "@/services/clergy";
import type { ClergyMember } from "@/types/clergy";

const members = ref<ClergyMember[]>([]);
const loading = ref(true);
const error = ref("");
const selectedId = ref<number | null>(null);

const selected = computed(
  () => members.value.find(member => member.id === selectedId.value) ?? null
);

// SEO: заголовок и описание раздела; список открыт для индексации.
useMeta(() => ({
  title: "Духовенство",
  meta: {
    description: {
      content:
        "Священнослужители храма: сан, должности, благочиние, биография, образование, хиротонии и награды."
    }
  }
}));

async function load() {
  loading.value = true;
  error.value = "";
  try {
    members.value = await fetchClergy();
    selectedId.value = members.value[0]?.id ?? null;
  } catch {
    error.value =
      "Не удалось загрузить список духовенства. Проверьте соединение.";
  } finally {
    loading.value = false;
  }
}

function select(id: number) {
  // Данные всех профилей уже в памяти — переключение мгновенное.
  selectedId.value = id;
}

onMounted(load);
</script>

<template>
  <q-page class="clergy-page">
    <div class="page-inner">
      <div class="page-head">
        <div>
          <div class="eyebrow q-mb-xs">Приход</div>
          <h1 class="page-title">Духовенство</h1>
        </div>
        <div
          v-if="!loading && !error && members.length"
          class="page-head__count"
        >
          Сотрудников: {{ members.length }}
        </div>
      </div>

      <!-- Загрузка -->
      <div v-if="loading" class="flex flex-center q-pa-xl">
        <q-spinner color="primary" size="2.6em" />
      </div>

      <!-- Ошибка -->
      <div v-else-if="error" class="state-card">
        <q-icon name="error_outline" size="32px" class="state-card__icon" />
        <div class="state-card__text">{{ error }}</div>
        <q-btn
          flat
          no-caps
          color="primary"
          label="Повторить"
          icon="refresh"
          @click="load"
        />
      </div>

      <!-- Пусто -->
      <div v-else-if="!members.length" class="state-card">
        <q-icon name="person_outline" size="32px" class="state-card__icon" />
        <div class="state-card__text">
          Сведения о духовенстве пока не опубликованы. Загляните позже.
        </div>
      </div>

      <!-- Двухпанельный интерфейс: список слева, детали справа -->
      <div v-else class="layout">
        <nav class="clergy-list" aria-label="Список духовенства">
          <div class="clergy-list__inner">
            <ClergyCard
              v-for="member in members"
              :key="member.id"
              :member="member"
              :active="member.id === selectedId"
              @select="select(member.id)"
            />
          </div>
        </nav>

        <main class="clergy-content">
          <ClergyDetail v-if="selected" :member="selected" />
        </main>
      </div>
    </div>
  </q-page>
</template>

<style scoped>
.clergy-page {
  padding: 28px 20px 48px;
}

.page-inner {
  max-width: 1240px;
  margin: 0 auto;
}

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 22px;
}

.page-title {
  font-size: clamp(1.7rem, 3vw, 2.2rem);
  margin: 0;
}

.page-head__count {
  font-size: 0.82rem;
  color: var(--text-faint);
  padding-bottom: 4px;
}

/* --- Две колонки: 30% / 70% --- */

.layout {
  display: grid;
  grid-template-columns: minmax(280px, 30%) 1fr;
  gap: 22px;
  align-items: start;
}

.clergy-list {
  position: sticky;
  top: 16px;
  max-height: min(72vh, 760px);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--border-strong) transparent;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.clergy-list::-webkit-scrollbar {
  width: 8px;
}

.clergy-list::-webkit-scrollbar-thumb {
  background: var(--border-strong);
  border-radius: var(--radius-pill);
}

.clergy-list__inner {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
}

.clergy-content {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  padding: 26px 30px 32px;
  min-height: 320px;
}

/* --- Состояния --- */

.state-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 44px 24px;
  text-align: center;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.state-card__icon {
  color: var(--text-faint);
}

.state-card__text {
  max-width: 420px;
  color: var(--text-muted);
  line-height: 1.6;
}

/* --- Мобильная версия: список сверху, детали снизу --- */

@media (max-width: 900px) {
  .clergy-page {
    padding: 18px 14px 40px;
  }

  .layout {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  /* Горизонтальная прокрутка карточек над деталью */
  .clergy-list {
    position: static;
    max-height: none;
    overflow-x: auto;
    overflow-y: hidden;
    background: transparent;
    border: none;
    box-shadow: none;
    scrollbar-width: none;
  }

  .clergy-list::-webkit-scrollbar {
    display: none;
  }

  .clergy-list__inner {
    flex-direction: row;
    width: max-content;
    padding: 2px 2px 10px;
  }

  .clergy-list__inner .clergy-card {
    width: 232px;
    flex: none;
  }

  .clergy-content {
    padding: 18px 16px 24px;
  }
}
</style>
