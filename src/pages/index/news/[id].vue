<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useQuasar } from "quasar";
import NewsComments from "@/components/news/NewsComments.vue";
import { fetchComments, fetchNewsPost } from "@/services/news";
import { formatDateTime } from "@/utils/date";
import { useAuthStore } from "@/stores/auth";
import type { NewsComment, NewsPostDetail } from "@/types/news";

const route = useRoute();
const router = useRouter();
const $q = useQuasar();
const auth = useAuthStore();

const post = ref<NewsPostDetail | null>(null);
const comments = ref<NewsComment[]>([]);
const loading = ref(true);
const error = ref("");

const postId = computed(() => Number((route.params as { id?: string }).id));

async function load() {
  loading.value = true;
  error.value = "";
  try {
    post.value = await fetchNewsPost(postId.value);
    comments.value = await fetchComments(postId.value);
  } catch (err) {
    const status = (err as { response?: { status?: number } }).response?.status;
    error.value =
      status === 404
        ? "Новость не найдена или ещё не опубликована."
        : "Не удалось загрузить новость.";
  } finally {
    loading.value = false;
  }
}

function onCommentCreated(comment: NewsComment) {
  // Blocked-комментарий скрыт от публики и виден только модератору.
  if (!comment.is_blocked || auth.isAdmin) {
    comments.value = [...comments.value, comment];
  }
}

onMounted(load);
</script>

<template>
  <q-page class="news-detail">
    <div class="page-inner">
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
          icon="arrow_back"
          label="К списку новостей"
          @click="router.push('/news')"
        />
      </div>

      <template v-else-if="post">
        <q-btn
          flat
          no-caps
          icon="arrow_back"
          label="Назад к новостям"
          class="back-btn q-mb-md"
          @click="router.push('/news')"
        />

        <!-- Обернем пост в карточку -->
        <q-card class="post-card q-mb-lg">
          <!-- 1. Заголовок -->
          <h1 class="news-detail__title">{{ post.title }}</h1>

          <!-- 2. Мета-данные: дата и время публикации -->
          <div class="news-detail__meta">
            <q-icon name="schedule" size="15px" />
            <span>{{
              formatDateTime(post.published_at ?? post.created_at)
            }}</span>
          </div>

          <!-- 3. Главное изображение на всю ширину контента, 16:9 -->
          <div class="news-detail__cover">
            <img
              v-if="post.cover_full_url"
              :src="post.cover_full_url"
              :alt="post.title"
            />
            <div v-else class="news-detail__placeholder">
              <q-icon name="newspaper" size="38px" />
              <span>Новости</span>
            </div>
          </div>

          <!-- 4. Текст новости -->
          <div class="news-detail__body" v-html="post.body" />
        </q-card>

        <!-- Комментарии без лишнего разделителя -->
        <NewsComments
          :post-id="post.id"
          :allow-comments="post.allow_comments"
          :comments="comments"
          @created="onCommentCreated"
        />
      </template>
    </div>
  </q-page>
</template>

<style scoped>
.news-detail {
  padding: 28px 20px 48px;
}

.page-inner {
  max-width: 780px;
  margin: 0 auto;
}

.back-btn {
  color: var(--text-muted);
  margin-left: -12px;
}

.news-detail__title {
  font-family: var(--font-serif);
  font-size: clamp(1.5rem, 3.4vw, 2.2rem);
  line-height: 1.25;
  margin: 0 0 10px;
}

.news-detail__meta {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 0.84rem;
  color: var(--text-muted);
  margin-bottom: 22px;
}

.news-detail__cover {
  aspect-ratio: 16 / 9;
  border-radius: var(--radius-lg);
  overflow: hidden;
  background: var(--bg-soft);
  margin-bottom: 26px;
  border: 1px solid var(--border);
}

.news-detail__cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.news-detail__placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: linear-gradient(145deg, var(--brand-soft), var(--sage-soft));
  color: var(--brand-dark);
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  font-size: 0.85rem;
}

.news-detail__body {
  font-size: 1.02rem;
  line-height: 1.75;
  color: var(--text);
  word-break: break-word;
}

/* Форматирование HTML из редактора: спокойная типографика чтения.
   Набор тегов совпадает с минимальным тулбаром QEditor. */
.news-detail__body :deep(p) {
  margin: 0 0 1em;
}

.news-detail__body :deep(ul),
.news-detail__body :deep(ol) {
  margin: 0 0 1em;
  padding-left: 1.5em;
}

.news-detail__body :deep(li) {
  margin-bottom: 0.35em;
}

.news-detail__body :deep(a) {
  color: var(--brand);
  text-decoration: underline;
  text-underline-offset: 2px;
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

/* Стили для карточек */
.post-card {
  padding: 24px;
}

/* Убираем разделитель и стили для карточки комментариев */
/* comments-card {
  padding: 24px;
} */
</style>
