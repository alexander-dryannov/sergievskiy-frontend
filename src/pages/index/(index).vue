<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useSiteSettingsStore } from "@/stores/siteSettings";
import { fetchWeek, fetchWeeks, todayISO } from "@/services/schedule";
import { fetchCurrentFeasts } from "@/services/feasts";
import FeastBanner from "@/components/feasts/FeastBanner.vue";
import { dayNumber, monthGenitive, parseISODate } from "@/utils/date";
import { HERO_SHAPES, cropFrame } from "@/utils/heroImage";
import type { Feast } from "@/types/feasts";

const router = useRouter();
const site = useSiteSettingsStore();

// Hero-блок и шапка берут тексты/иконки из «Настроек сайта».
onMounted(() => site.load());

const hero = computed(() => site.settings);

/** Соотношение сторон загруженной hero-картинки (0 — ещё неизвестно). */
const heroImageAspect = ref(0);

function onHeroImageLoad(event: Event) {
  const img = event.target as HTMLImageElement;
  if (img.naturalWidth > 0 && img.naturalHeight > 0) {
    heroImageAspect.value = img.naturalWidth / img.naturalHeight;
  }
}

const heroShape = computed(
  () => HERO_SHAPES[hero.value.hero_image_shape] ?? HERO_SHAPES.circle
);

/** Inline-стили кадра для hero-картинки (та же математика, что в админке). */
const heroImageStyle = computed(() => {
  const frame = cropFrame(
    hero.value.hero_image_crop,
    heroImageAspect.value,
    heroShape.value.width / heroShape.value.height
  );
  return {
    width: frame.width,
    height: frame.height,
    transform: frame.transform
  };
});

/** Форма hero-картинки — размеры, border-radius + overflow. */
const heroArtShape = computed(() => ({
  width: `${heroShape.value.width}px`,
  height: `${heroShape.value.height}px`,
  borderRadius: heroShape.value.radius
}));

/** Ближайшие богослужения из опубликованного расписания. */
interface UpcomingService {
  key: string;
  date: string;
  time: string;
  title: string;
}

const UPCOMING_LIMIT = 3;
const WEEKDAYS_SHORT = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];

const upcoming = ref<UpcomingService[]>([]);

function weekdayShort(iso: string): string {
  const { year, month, day } = parseISODate(iso);
  return WEEKDAYS_SHORT[new Date(year, month - 1, day).getDay()] ?? "";
}

/**
 * Собирает ближайшие службы из опубликованных седмиц.
 * Если расписания нет, список остаётся пустым — секция не отображается.
 */
async function loadUpcoming() {
  try {
    const today = todayISO();
    const nowTime = new Date().toTimeString().slice(0, 5);
    const weeks = await fetchWeeks();
    const candidates = weeks
      .filter(week => week.end_date >= today)
      .sort((a, b) => a.start_date.localeCompare(b.start_date))
      .slice(0, 3);

    const items: UpcomingService[] = [];
    for (const week of candidates) {
      if (items.length >= UPCOMING_LIMIT) break;
      const detail = await fetchWeek(week.id);
      for (const day of detail.days) {
        if (items.length >= UPCOMING_LIMIT) break;
        if (day.date < today) continue;
        const services = [...day.services].sort((a, b) =>
          a.time.localeCompare(b.time)
        );
        for (const service of services) {
          if (items.length >= UPCOMING_LIMIT) break;
          // Сегодняшние службы, которые уже прошли, не показываем.
          if (day.date === today && service.time <= nowTime) continue;
          items.push({
            key: `${day.date}-${service.id}`,
            date: `${weekdayShort(day.date)}, ${dayNumber(day.date)} ${monthGenitive(day.date)}`,
            time: service.time,
            title: service.title || service.kind_display
          });
        }
      }
    }
    upcoming.value = items;
  } catch {
    // Нет доступа к расписанию — просто не показываем блок.
    upcoming.value = [];
  }
}

onMounted(loadUpcoming);

/** Праздники, которые идут сегодня. Нет праздника — нет блока. */
const feasts = ref<Feast[]>([]);

async function loadFeasts() {
  try {
    feasts.value = await fetchCurrentFeasts();
  } catch {
    // Нет доступа к праздникам — просто не показываем блок.
    feasts.value = [];
  }
}

onMounted(loadFeasts);

const sections = [
  {
    title: "Новости прихода",
    text: "События, объявления и жизнь общины.",
    icon: "newspaper",
    to: "/news",
    tone: "brand"
  },
  {
    title: "Расписание богослужений",
    text: "Праздники, требы и время совершения служб.",
    icon: "event",
    to: "/schedule",
    tone: "gold"
  },
  {
    title: "Духовенство",
    text: "Священнослужители храма и их служение.",
    icon: "church",
    to: "/clergy",
    tone: "sage"
  },
  {
    title: "Контакты",
    text: "Адрес, телефоны, почта и карта проезда.",
    icon: "contacts",
    to: "/contacts",
    tone: "brand"
  }
] as const;
</script>

<template>
  <q-page class="page">
    <div class="page__inner">
      <!-- Приветствие -->
      <section class="hero">
        <div class="hero__content">
          <div class="eyebrow q-mb-sm">{{ hero.hero_eyebrow }}</div>
          <h1 class="hero__title">{{ hero.hero_title }}</h1>
          <p class="hero__text">
            {{ hero.hero_text }}
          </p>

          <div class="hero__actions">
            <q-btn
              unelevated
              no-caps
              color="primary"
              :label="hero.hero_btn1_label"
              :icon="hero.hero_btn1_icon"
              @click="router.push(hero.hero_btn1_link)"
            />
            <q-btn
              flat
              no-caps
              :label="hero.hero_btn2_label"
              :icon-right="hero.hero_btn2_icon"
              @click="router.push(hero.hero_btn2_link)"
            />
          </div>
        </div>

        <div
          class="hero__art"
          :class="`hero__art--${hero.hero_image_fit || 'blend'}`"
          aria-hidden="true"
          :style="heroArtShape"
        >
          <div class="hero__art-glow"></div>
          <template v-if="hero.hero_image_url">
            <div class="hero__art-shape">
              <img
                :src="hero.hero_image_url"
                class="hero__art-image"
                :style="heroImageStyle"
                alt=""
                @load="onHeroImageLoad"
              />
            </div>
          </template>
          <q-icon v-else :name="hero.hero_icon" class="hero__art-icon" />
        </div>
      </section>

      <!-- Праздник или день святого: блок есть, только если он идёт сегодня -->
      <FeastBanner v-if="feasts.length" :feasts="feasts" class="q-mt-xl" />

      <!-- Разделы -->
      <section class="q-mt-xl">
        <div class="section-head">
          <h2 class="section-title">Разделы сайта</h2>
          <span class="faint text-caption section-hint"
            >Скоро наполним содержимым</span
          >
        </div>

        <div class="row q-col-gutter-md">
          <div
            v-for="section in sections"
            :key="section.title"
            class="col-12 col-sm-6"
          >
            <div
              class="section-card"
              :class="`section-card--${section.tone}`"
              @click="router.push(section.to)"
            >
              <div class="section-card__icon">
                <q-icon :name="section.icon" size="22px" />
              </div>
              <div class="section-card__body">
                <div class="section-card__title">{{ section.title }}</div>
                <div class="section-card__text">{{ section.text }}</div>
              </div>
              <q-icon
                name="arrow_forward"
                size="18px"
                class="section-card__arrow"
              />
            </div>
          </div>
        </div>
      </section>

      <!-- Ближайшие богослужения: блок есть, только если расписание заполнено -->
      <section v-if="upcoming.length" class="q-mt-xl q-mb-xl">
        <div class="section-head">
          <h2 class="section-title">Ближайшие богослужения</h2>
          <q-btn
            flat
            dense
            no-caps
            label="Всё расписание"
            icon-right="arrow_forward"
            class="muted"
            @click="router.push('/schedule')"
          />
        </div>

        <div class="soft-card services">
          <div
            v-for="(service, index) in upcoming"
            :key="service.key"
            class="service"
            :class="{ 'service--divided': index > 0 }"
          >
            <div class="service__date">
              <span class="service__day">{{ service.date }}</span>
              <span class="service__time">{{ service.time }}</span>
            </div>
            <div class="service__title">{{ service.title }}</div>
            <q-icon name="schedule" size="18px" class="faint" />
          </div>
        </div>
      </section>
    </div>
  </q-page>
</template>

<style scoped>
.page {
  padding: 28px 20px 48px;
}

.page__inner {
  max-width: 1080px;
  margin: 0 auto;
}

/* --- Hero --- */

.hero {
  position: relative;
  display: flex;
  align-items: center;
  gap: 24px;
  overflow: hidden;
  padding: 44px 40px;
  border-radius: var(--radius-xl);
  border: 1px solid var(--border);
  background:
    radial-gradient(
      110% 130% at 100% 0%,
      rgba(194, 168, 120, 0.22) 0%,
      rgba(194, 168, 120, 0) 55%
    ),
    linear-gradient(135deg, var(--surface) 0%, var(--surface-soft) 100%);
  box-shadow: var(--shadow);
}

.hero__content {
  position: relative;
  z-index: 1;
  max-width: 620px;
}

.hero__title {
  font-size: clamp(2rem, 4vw, 2.9rem);
  line-height: 1.12;
  margin: 0 0 14px;
}

.hero__text {
  margin: 0 0 26px;
  font-size: 1.02rem;
  line-height: 1.65;
  color: var(--text-muted);
}

.hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.hero__art {
  position: relative;
  flex: none;
  display: grid;
  place-items: center;
  margin-left: auto;
  overflow: hidden;
  border: 1px solid var(--border);
  transition:
    width 0.25s ease,
    height 0.25s ease,
    border-radius 0.25s ease;
}

/* «Вписать в дизайн»: мягкое паспарту вместо жёсткой рамки — тёплое поле
   и тонкая золотая линия отделяют снимок от карточки, не спорят с ней. */
.hero__art--blend {
  border-color: transparent;
  background: var(--surface-soft);
  box-shadow:
    0 0 0 6px var(--surface-soft),
    0 0 0 7px rgba(194, 168, 120, 0.35),
    0 16px 32px -20px rgba(72, 60, 42, 0.32);
}

.hero__art-glow {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    circle at 50% 45%,
    rgba(194, 168, 120, 0.35) 0%,
    rgba(76, 110, 139, 0.12) 45%,
    rgba(76, 110, 139, 0) 70%
  );
}

.hero__art-shape {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: inherit;
}

/* Лёгкая вуаль по краям: снимок «оседает» в паспарту, а не обрывается. */
.hero__art--blend .hero__art-shape::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background:
    radial-gradient(
      115% 110% at 50% 42%,
      rgba(252, 250, 245, 0) 52%,
      rgba(72, 60, 42, 0.16) 100%
    ),
    rgba(194, 168, 120, 0.06);
}

.hero__art-icon {
  position: relative;
  font-size: 104px;
  color: var(--brand);
  opacity: 0.75;
}

.hero__art-image {
  position: absolute;
  left: 50%;
  top: 50%;
  object-fit: cover;
  object-position: center;
  will-change: transform;
  max-width: none;
}

/* Чуть приглушаем снимок под спокойную палитру сайта. */
.hero__art--blend .hero__art-image {
  filter: saturate(0.92) contrast(0.97);
}

/* --- Заголовки секций --- */

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 16px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.section-hint {
  white-space: nowrap;
}

/* --- Карточки разделов --- */

.section-card {
  display: flex;
  align-items: center;
  gap: 16px;
  height: 100%;
  padding: 20px;
  cursor: pointer;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease,
    border-color 0.2s ease;
}

.section-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow);
  border-color: var(--border-strong);
}

.section-card__icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 46px;
  height: 46px;
  border-radius: var(--radius-sm);
}

.section-card--brand .section-card__icon {
  background: var(--brand-soft);
  color: var(--brand-dark);
}

.section-card--gold .section-card__icon {
  background: var(--gold-soft);
  color: var(--gold-dark);
}

.section-card--sage .section-card__icon {
  background: var(--sage-soft);
  color: #5f7357;
}

.section-card__body {
  min-width: 0;
}

.section-card__title {
  font-weight: 600;
  color: var(--text);
  margin-bottom: 2px;
}

.section-card__text {
  font-size: 0.86rem;
  line-height: 1.5;
  color: var(--text-muted);
}

.section-card__arrow {
  margin-left: auto;
  flex: none;
  color: var(--text-faint);
}

/* --- Расписание --- */

.services {
  overflow: hidden;
}

.service {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 16px 22px;
}

.service--divided {
  border-top: 1px solid var(--border);
}

.service__date {
  display: flex;
  flex-direction: column;
  flex: none;
  min-width: 132px;
}

.service__day {
  font-size: 0.82rem;
  color: var(--text-muted);
}

.service__time {
  font-family: var(--font-serif);
  font-size: 1.15rem;
  color: var(--brand-dark);
}

.service__title {
  font-weight: 500;
  color: var(--text);
}

/* --- Адаптив --- */

@media (max-width: 700px) {
  .hero {
    padding: 30px 22px;
  }

  .hero__art {
    display: none;
  }

  .page {
    padding: 18px 14px 40px;
  }

  .service {
    flex-wrap: wrap;
    gap: 4px 14px;
    padding: 14px 18px;
  }

  .service__date {
    flex-direction: row;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
    width: 100%;
  }
}
</style>
