<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useQuasar } from "quasar";
import NewsCard from "@/components/news/NewsCard.vue";
import { fetchNewsList, fetchPinnedNews } from "@/services/news";
import type { NewsListItem } from "@/types/news";

const $q = useQuasar();

const pinned = ref<NewsListItem[]>([]);
const posts = ref<NewsListItem[]>([]);
const loading = ref(true);
const loadingMore = ref(false);
const error = ref("");
const total = ref(0);
const page = ref(1);

const hasMore = computed(() => posts.value.length < total.value);

async function load() {
  loading.value = true;
  error.value = "";
  try {
    // Закреплённые и лента грузятся параллельно; в ленте закреплённые
    // исключаем, чтобы карточки не дублировались в двух блоках.
    const [pinnedData, listData] = await Promise.all([
      fetchPinnedNews(),
      fetchNewsList(1, true)
    ]);
    pinned.value = pinnedData;
    posts.value = listData.results;
    total.value = listData.count;
    page.value = 1;
  } catch (err) {
    error.value = "Не удалось загрузить новости. Проверьте соединение.";
  } finally {
    loading.value = false;
  }
}

async function loadMore() {
  loadingMore.value = true;
  try {
    const data = await fetchNewsList(page.value + 1, true);
    posts.value = [...posts.value, ...data.results];
    total.value = data.count;
    page.value += 1;
  } catch (err) {
    $q.notify({ type: "negative", message: "Не удалось догрузить новости." });
  } finally {
    loadingMore.value = false;
  }
}

onMounted(load);
</script>

<template>
  <q-page class="news-page">
    <div class="page-inner">
      <div class="page-head">
        <div>
          <div class="eyebrow">Жизнь прихода</div>
          <h1 class="page-title">Новости</h1>
        </div>
      </div>

      <div v-if="loading" class="flex flex-center q-pa-xl">
        <q-spinner color="primary" size="2.6em" />
      </div>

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

      <template v-else-if="pinned.length || posts.length">
        <!-- Закреплённые записи: над основной хронологической лентой -->
        <section v-if="pinned.length" class="news-section">
          <div class="news-section__head">
            <q-icon name="push_pin" size="16px" />
            <span>Важное</span>
          </div>
          <div class="news-grid">
            <NewsCard
              v-for="post in pinned"
              :key="`pin-${post.id}`"
              :post="post"
            />
          </div>
        </section>

        <section class="news-section">
          <div class="news-grid">
            <NewsCard v-for="post in posts" :key="post.id" :post="post" />
          </div>

          <div v-if="hasMore" class="load-more">
            <q-btn
              outline
              no-caps
              color="primary"
              label="Показать ещё"
              :loading="loadingMore"
              @click="loadMore"
            />
          </div>
        </section>
      </template>

      <div v-else class="state-card">
        <q-icon name="newspaper" size="32px" class="state-card__icon" />
        <div class="state-card__text">
          Новостей пока нет — загляните позже.
        </div>
      </div>
    </div>
  </q-page>
</template>

<style scoped>
.news-page {
  padding: 28px 20px 48px;
}

.page-inner {
  max-width: 1120px;
  margin: 0 auto;
}

.page-head {
  margin-bottom: 24px;
}

.page-title {
  font-size: clamp(1.6rem, 2.6vw, 2rem);
  margin: 0;
}

.news-section + .news-section {
  margin-top: 8px;
}

.news-section__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
  padding-left: 2px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--gold-dark);
}

.news-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
}

@media (min-width: 640px) {
  .news-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1024px) {
  .news-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

.load-more {
  display: flex;
  justify-content: center;
  margin-top: 28px;
}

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
</style>
