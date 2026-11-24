<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import { formatDate } from "@/utils/date";
import type { NewsListItem } from "@/types/news";

const props = defineProps<{ post: NewsListItem }>();

const router = useRouter();

const dateLabel = computed(() =>
  formatDate(props.post.published_at ?? props.post.created_at)
);

function open() {
  router.push({ path: `/news/${props.post.id}` });
}
</script>

<template>
  <article class="news-card" @click="open">
    <div class="news-card__media">
      <img
        v-if="post.cover_url"
        :src="post.cover_url"
        :alt="post.title"
        loading="lazy"
      />
      <!-- Заглушка: цветной блок с надписью «Новости» -->
      <div v-else class="news-card__placeholder">
        <q-icon name="newspaper" size="30px" />
        <span>Новости</span>
      </div>
      <span v-if="post.is_pinned" class="news-card__pin">
        <q-icon name="push_pin" size="14px" />
        Закреплено
      </span>
    </div>

    <div class="news-card__body">
      <h3 class="news-card__title">{{ post.title }}</h3>
      <div class="news-card__date">{{ dateLabel }}</div>
      <p v-if="post.lead" class="news-card__lead">{{ post.lead }}</p>
      <div class="news-card__foot">
        <span v-if="post.allow_comments" class="news-card__comments">
          <q-icon name="chat_bubble_outline" size="15px" />
          {{ post.comments_count }}
        </span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.news-card {
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
  cursor: pointer;
  transition:
    box-shadow 0.18s ease,
    transform 0.18s ease;
}

.news-card:hover {
  box-shadow: var(--shadow);
  transform: translateY(-2px);
}

/* 16:9 — единая геометрия сетки ленты */
.news-card__media {
  position: relative;
  aspect-ratio: 16 / 9;
  background: var(--bg-soft);
}

.news-card__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.news-card__placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: linear-gradient(145deg, var(--brand-soft), var(--sage-soft));
  color: var(--brand-dark);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  font-size: 0.78rem;
}

.news-card__pin {
  position: absolute;
  top: 10px;
  left: 10px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  background: rgba(20, 18, 15, 0.66);
  color: #fff;
  font-size: 0.7rem;
  font-weight: 600;
}

.news-card__body {
  padding: 16px 18px 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.news-card__title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 1.18rem;
  line-height: 1.35;
  color: var(--text);
  /* Крупный кликабельный заголовок: 2 строки максимум. */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.news-card:hover .news-card__title {
  color: var(--brand-dark);
}

.news-card__date {
  font-size: 0.8rem;
  color: var(--text-muted);
}

.news-card__lead {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.55;
  color: var(--text-muted);
  /* Аннотация 2-3 строки с многоточием. */
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.news-card__foot {
  display: flex;
  align-items: center;
  min-height: 20px;
}

.news-card__comments {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.78rem;
  color: var(--text-faint);
}
</style>
