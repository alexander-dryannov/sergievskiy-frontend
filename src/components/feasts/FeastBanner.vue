<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import type { Feast } from "@/types/feasts";

const props = defineProps<{
  /** Активные на сегодня праздники: первый — главный, остальные — списком. */
  feasts: Feast[];
}>();

const router = useRouter();

const main = computed(() => props.feasts[0]);
const others = computed(() => props.feasts.slice(1));

const sectionTitle = computed(() => {
  switch (main.value?.kind) {
    case "saint":
      return "День святого";
    case "memorial":
      return "Памятный день";
    default:
      return "Праздник";
  }
});

/** Ссылка «Подробнее»: внешняя из настройки или страница праздника. */
const mainLink = computed(() => {
  const feast = main.value;
  if (!feast) return "";
  if (feast.link_url) return feast.link_url;
  return `/feasts/${feast.id}`;
});

/** Кнопка нужна, если есть внешняя ссылка или полный текст на странице. */
const showMainLink = computed(
  () => Boolean(main.value?.link_url) || Boolean(main.value?.body)
);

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
</script>

<template>
  <section v-if="main" class="feast-block">
    <div class="section-head">
      <div>
        <div class="eyebrow">Церковный календарь</div>
        <h2 class="section-title">{{ sectionTitle }}</h2>
      </div>
      <span class="feast-block__date">{{ main.date_range_display }}</span>
    </div>

    <article
      class="feast-card"
      :class="[
        `feast-card--shape-${main.image_shape}`,
        `feast-card--pos-${main.image_position}`,
        { 'feast-card--no-media': !main.image_url }
      ]"
    >
      <div v-if="main.image_url" class="feast-card__media">
        <img
          :src="main.image_url"
          :alt="main.image_alt || main.title"
          loading="lazy"
        />
      </div>

      <div class="feast-card__body">
        <div class="feast-card__badges">
          <span class="feast-badge">{{ main.kind_display }}</span>
          <span
            v-if="main.importance !== 'normal'"
            class="feast-badge feast-badge--gold"
          >
            {{ main.importance_display }}
          </span>
        </div>

        <h3 class="feast-card__title">{{ main.title }}</h3>

        <div class="feast-card__dates">
          <q-icon name="event" size="16px" />
          <span>{{ main.date_range_display }}</span>
          <span v-if="main.duration_days > 1" class="faint">
            · {{ main.duration_days }} дн.
          </span>
        </div>

        <p v-if="main.lead" class="feast-card__lead">{{ main.lead }}</p>

        <div v-if="main.body" class="feast-card__text" v-html="main.body"></div>

        <q-btn
          v-if="showMainLink"
          outline
          no-caps
          color="primary"
          icon-right="arrow_forward"
          :label="main.link_label || 'Подробнее'"
          class="feast-card__link"
          @click="openLink(mainLink)"
        />
      </div>
    </article>

    <div v-if="others.length" class="feast-others">
      <div v-for="other in others" :key="other.id" class="feast-other">
        <q-icon name="auto_awesome" size="14px" />
        <span class="feast-other__title">{{ other.title }}</span>
        <span class="feast-other__date">{{ other.date_range_display }}</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.feast-block__date {
  font-size: 0.86rem;
  color: var(--text-muted);
}

.feast-card {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  grid-template-areas: "media body";
  gap: 26px;
  align-items: start;
  padding: 22px;
  background:
    radial-gradient(
      120% 150% at 0% 0%,
      rgba(194, 168, 120, 0.16) 0%,
      rgba(194, 168, 120, 0) 60%
    ),
    var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow);
}

.feast-card--shape-vertical {
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
}

/* Положение картинки: слева / справа / сверху от текста. */
.feast-card--pos-right {
  grid-template-areas: "body media";
}

.feast-card--pos-top {
  grid-template-columns: 1fr;
  grid-template-areas:
    "media"
    "body";
}

.feast-card--no-media {
  grid-template-columns: 1fr;
  grid-template-areas: "body";
}

.feast-card__media {
  grid-area: media;
  position: relative;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--bg-soft);
  aspect-ratio: 16 / 9;
  min-height: 220px;
  width: 100%;
}

.feast-card--shape-vertical .feast-card__media {
  aspect-ratio: 3 / 4;
  max-width: 340px;
  min-height: 0;
  justify-self: start;
}

.feast-card--pos-top .feast-card__media {
  max-height: 420px;
}

.feast-card--pos-top.feast-card--shape-vertical .feast-card__media {
  max-width: 300px;
  justify-self: center;
}

.feast-card__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.feast-card__body {
  grid-area: body;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
}

.feast-card__badges {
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

.feast-card__title {
  font-family: var(--font-serif);
  font-size: clamp(1.4rem, 2.6vw, 2rem);
  line-height: 1.2;
  margin: 0 0 8px;
}

.feast-card__dates {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.86rem;
  color: var(--text-muted);
  margin-bottom: 12px;
}

.feast-card__lead {
  margin: 0 0 10px;
  font-size: 1rem;
  line-height: 1.6;
  color: var(--text);
}

.feast-card__text {
  font-size: 0.96rem;
  line-height: 1.7;
  color: var(--text);
  word-break: break-word;
}

.feast-card__text :deep(p) {
  margin: 0 0 0.9em;
}

.feast-card__text :deep(ul),
.feast-card__text :deep(ol) {
  margin: 0 0 0.9em;
  padding-left: 1.4em;
}

.feast-card__text :deep(li) {
  margin-bottom: 0.3em;
}

.feast-card__text :deep(a) {
  color: var(--brand);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.feast-card__link {
  margin-top: 14px;
}

.feast-others {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 10px;
  padding: 10px 16px;
  background: var(--surface-soft);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.feast-other {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 0.86rem;
  color: var(--text-muted);
}

.feast-other__title {
  color: var(--text);
  font-weight: 500;
}

.feast-other__date {
  margin-left: auto;
  white-space: nowrap;
}

@media (max-width: 760px) {
  .feast-card,
  .feast-card--shape-vertical,
  .feast-card--pos-right,
  .feast-card--pos-top {
    grid-template-columns: 1fr;
    grid-template-areas:
      "media"
      "body";
    padding: 16px;
    gap: 16px;
  }

  .feast-card--no-media {
    grid-template-areas: "body";
  }

  .feast-card--shape-vertical .feast-card__media {
    max-width: 260px;
  }

  .feast-other {
    flex-wrap: wrap;
  }

  .feast-other__date {
    margin-left: 0;
    width: 100%;
  }
}
</style>
