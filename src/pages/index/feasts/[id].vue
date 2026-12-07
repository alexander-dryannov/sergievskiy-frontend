<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { fetchFeast } from "@/services/feasts";
import { formatDateTime } from "@/utils/date";
import type { Feast } from "@/types/feasts";

const route = useRoute();
const router = useRouter();

const feast = ref<Feast | null>(null);
const loading = ref(true);
const error = ref("");

const feastId = computed(() => Number((route.params as { id?: string }).id));

/** Ссылка «Подробнее» — только если задана вручную (внешняя или внутренняя). */
const externalLink = computed(() => feast.value?.link_url ?? "");

async function load() {
  loading.value = true;
  error.value = "";
  try {
    feast.value = await fetchFeast(feastId.value);
  } catch (err) {
    const status = (err as { response?: { status?: number } }).response?.status;
    error.value =
      status === 404
        ? "Праздник не найден или ещё не опубликован."
        : "Не удалось загрузить праздник.";
  } finally {
    loading.value = false;
  }
}

function openLink(url: string) {
  if (/^https?:\/\//i.test(url) || url.startsWith("//")) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  if (/^(mailto|tel):/i.test(url)) {
    window.location.href = url;
    return;
  }
  router.push(url);
}

onMounted(load);
watch(feastId, load);
</script>

<template>
  <q-page class="feast-page">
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
          label="На главную"
          @click="router.push('/')"
        />
      </div>

      <template v-else-if="feast">
        <q-btn
          flat
          no-caps
          icon="arrow_back"
          label="На главную"
          class="back-btn q-mb-md"
          @click="router.push('/')"
        />

        <article class="feast-detail">
          <header class="feast-detail__head">
            <div class="feast-detail__badges">
              <span class="feast-badge">{{ feast.kind_display }}</span>
              <span
                v-if="feast.importance !== 'normal'"
                class="feast-badge feast-badge--gold"
              >
                {{ feast.importance_display }}
              </span>
            </div>

            <h1 class="feast-detail__title">{{ feast.title }}</h1>

            <div class="feast-detail__dates">
              <q-icon name="event" size="16px" />
              <span>{{ feast.date_range_display }}</span>
              <span v-if="feast.duration_days > 1" class="faint">
                · {{ feast.duration_days }} дн.
              </span>
            </div>
          </header>

          <div
            class="feast-layout"
            :class="[
              `feast-layout--pos-${feast.page_image_position}`,
              `feast-layout--shape-${feast.image_shape}`,
              { 'feast-layout--no-media': !feast.image_url }
            ]"
          >
            <div v-if="feast.image_url" class="feast-layout__media">
              <img
                :src="feast.image_url"
                :alt="feast.image_alt || feast.title"
              />
            </div>

            <div class="feast-layout__body">
              <p v-if="feast.lead" class="feast-detail__lead">
                {{ feast.lead }}
              </p>

              <div
                v-if="feast.body"
                class="feast-detail__body"
                v-html="feast.body"
              ></div>

              <q-btn
                v-if="externalLink"
                outline
                no-caps
                color="primary"
                icon-right="arrow_forward"
                :label="feast.link_label || 'Подробнее'"
                class="feast-detail__link"
                @click="openLink(externalLink)"
              />
            </div>
          </div>

          <footer class="feast-detail__foot">
            <span>Обновлено {{ formatDateTime(feast.updated_at) }}</span>
          </footer>
        </article>
      </template>
    </div>
  </q-page>
</template>

<style scoped>
.feast-page {
  padding: 28px 20px 48px;
}

.page-inner {
  max-width: 860px;
  margin: 0 auto;
}

.back-btn {
  color: var(--text-muted);
  margin-left: -12px;
}

.feast-detail {
  padding: 26px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow);
}

.feast-detail__head {
  margin-bottom: 22px;
}

.feast-detail__badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}

.feast-badge {
  padding: 2px 10px;
  border-radius: var(--radius-pill);
  background: var(--brand-soft);
  color: var(--brand-dark);
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.feast-badge--gold {
  background: var(--gold-soft);
  color: var(--gold-dark);
}

.feast-detail__title {
  font-family: var(--font-serif);
  font-size: clamp(1.6rem, 3.4vw, 2.3rem);
  line-height: 1.2;
  margin: 0 0 10px;
}

.feast-detail__dates {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.88rem;
  color: var(--text-muted);
}

/* --- Раскладка картинки и текста --- */

.feast-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
  grid-template-areas: "media body";
  gap: 24px;
  align-items: start;
}

.feast-layout--pos-right {
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  grid-template-areas: "body media";
}

.feast-layout--pos-top {
  grid-template-columns: 1fr;
  grid-template-areas:
    "media"
    "body";
}

.feast-layout--no-media {
  grid-template-columns: 1fr;
  grid-template-areas: "body";
}

.feast-layout__media {
  grid-area: media;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--bg-soft);
  aspect-ratio: 16 / 9;
  border: 1px solid var(--border);
}

.feast-layout--shape-vertical .feast-layout__media {
  aspect-ratio: 3 / 4;
  max-width: 320px;
}

.feast-layout--pos-top .feast-layout__media {
  max-height: 460px;
}

.feast-layout--pos-top.feast-layout--shape-vertical .feast-layout__media {
  justify-self: center;
}

.feast-layout__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.feast-layout__body {
  grid-area: body;
  min-width: 0;
}

.feast-detail__lead {
  margin: 0 0 16px;
  font-size: 1.05rem;
  line-height: 1.65;
  color: var(--text);
}

.feast-detail__body {
  font-size: 1.02rem;
  line-height: 1.75;
  color: var(--text);
  word-break: break-word;
}

.feast-detail__body :deep(p) {
  margin: 0 0 1em;
}

.feast-detail__body :deep(ul),
.feast-detail__body :deep(ol) {
  margin: 0 0 1em;
  padding-left: 1.5em;
}

.feast-detail__body :deep(li) {
  margin-bottom: 0.35em;
}

.feast-detail__body :deep(a) {
  color: var(--brand);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.feast-detail__link {
  margin-top: 16px;
}

.feast-detail__foot {
  margin-top: 24px;
  padding-top: 14px;
  border-top: 1px solid var(--border);
  font-size: 0.76rem;
  color: var(--text-faint);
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

@media (max-width: 760px) {
  .feast-detail {
    padding: 18px;
  }

  .feast-layout,
  .feast-layout--pos-right,
  .feast-layout--pos-top {
    grid-template-columns: 1fr;
    grid-template-areas:
      "media"
      "body";
    gap: 18px;
  }

  .feast-layout--no-media {
    grid-template-areas: "body";
  }

  .feast-layout--shape-vertical .feast-layout__media {
    max-width: 260px;
  }
}
</style>
