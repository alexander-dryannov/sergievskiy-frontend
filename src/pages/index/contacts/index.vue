<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useMeta } from "quasar";
import OsmMap from "@/components/contacts/OsmMap.vue";
import { fetchContacts } from "@/services/contacts";
import type { ContactInfo } from "@/types/contacts";

const contacts = ref<ContactInfo | null>(null);
const loading = ref(true);
const error = ref("");

/** Карта OpenStreetMap готова, когда выбран OSM и заданы координаты. */
const osmCoords = computed(() => {
  const data = contacts.value;
  if (!data || data.map_provider !== "osm") return null;
  if (data.map_lat === null || data.map_lng === null) return null;
  return { lat: data.map_lat, lng: data.map_lng, zoom: data.map_zoom || 16 };
});

const showYandexMap = computed(
  () =>
    contacts.value?.map_provider === "yandex" &&
    contacts.value.yandex_map_iframe.trim() !== ""
);

useMeta(() => ({
  title: "Контакты",
  meta: {
    description: {
      content:
        "Контакты храма: адрес, телефоны, электронная почта и карта проезда."
    }
  }
}));

async function load() {
  loading.value = true;
  error.value = "";
  try {
    contacts.value = await fetchContacts();
  } catch {
    error.value = "Не удалось загрузить контакты. Проверьте соединение.";
  } finally {
    loading.value = false;
  }
}

/** Телефон для tel:-ссылки: убираем всё, кроме цифр и ведущего +. */
function telHref(number: string): string {
  return `tel:${number.replace(/[^\d+]/g, "")}`;
}

onMounted(load);
</script>

<template>
  <q-page class="contacts-page">
    <div class="page-inner">
      <div class="page-head">
        <div>
          <div class="eyebrow q-mb-xs">Приход</div>
          <h1 class="page-title">Контакты</h1>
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

      <template v-else-if="contacts">
        <div class="contacts-grid">
          <!-- Адрес -->
          <section class="contact-card">
            <div class="contact-card__icon">
              <q-icon name="place" size="22px" />
            </div>
            <div class="contact-card__body">
              <div class="contact-card__title">Адрес храма</div>
              <div class="contact-card__value">
                {{ contacts.address || "Адрес пока не указан" }}
              </div>
            </div>
          </section>

          <!-- Телефоны -->
          <section class="contact-card">
            <div class="contact-card__icon">
              <q-icon name="call" size="22px" />
            </div>
            <div class="contact-card__body">
              <div class="contact-card__title">Телефоны</div>
              <div v-if="!contacts.phones.length" class="contact-card__value">
                Телефоны пока не указаны
              </div>
              <ul v-else class="contact-list">
                <li
                  v-for="(phone, index) in contacts.phones"
                  :key="`phone-${index}`"
                  class="contact-list__item"
                >
                  <span v-if="phone.kind" class="contact-list__kind">
                    {{ phone.kind }}
                  </span>
                  <a :href="telHref(phone.number)" class="contact-list__link">
                    {{ phone.number }}
                  </a>
                </li>
              </ul>
            </div>
          </section>

          <!-- Email -->
          <section class="contact-card">
            <div class="contact-card__icon">
              <q-icon name="mail" size="22px" />
            </div>
            <div class="contact-card__body">
              <div class="contact-card__title">Электронная почта</div>
              <div v-if="!contacts.emails.length" class="contact-card__value">
                Адреса пока не указаны
              </div>
              <ul v-else class="contact-list">
                <li
                  v-for="(email, index) in contacts.emails"
                  :key="`email-${index}`"
                  class="contact-list__item"
                >
                  <span v-if="email.kind" class="contact-list__kind">
                    {{ email.kind }}
                  </span>
                  <a :href="`mailto:${email.email}`" class="contact-list__link">
                    {{ email.email }}
                  </a>
                </li>
              </ul>
            </div>
          </section>
        </div>

        <!-- Карта -->
        <section v-if="showYandexMap || osmCoords" class="map-card">
          <div class="map-card__head">Как нас найти</div>
          <div
            v-if="showYandexMap"
            class="map-card__frame"
            v-html="contacts.yandex_map_iframe"
          />
          <OsmMap
            v-else-if="osmCoords"
            :lat="osmCoords.lat"
            :lng="osmCoords.lng"
            :zoom="osmCoords.zoom"
          />
        </section>
      </template>
    </div>
  </q-page>
</template>

<style scoped>
.contacts-page {
  padding: 28px 20px 48px;
}

.page-inner {
  max-width: 1160px;
  margin: 0 auto;
}

.page-head {
  margin-bottom: 20px;
}

.page-title {
  font-size: clamp(1.5rem, 2.4vw, 1.9rem);
  margin: 0;
}

/* --- Карточки контактов --- */

.contacts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
}

.contact-card {
  display: flex;
  gap: 14px;
  padding: 18px 20px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.contact-card__icon {
  flex: none;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-pill);
  background: linear-gradient(145deg, var(--brand-soft), var(--sage-soft));
  color: var(--brand-dark);
  border: 1px solid var(--border);
}

.contact-card__body {
  min-width: 0;
}

.contact-card__title {
  font-family: var(--font-serif);
  font-size: 1.05rem;
  color: var(--text);
  margin-bottom: 6px;
}

.contact-card__value {
  color: var(--text-muted);
  line-height: 1.6;
}

.contact-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.contact-list__item {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.contact-list__kind {
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-faint);
}

.contact-list__link {
  color: var(--brand-dark);
  text-decoration: none;
  font-weight: 500;
}

.contact-list__link:hover {
  text-decoration: underline;
}

/* --- Карта --- */

.map-card {
  margin-top: 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}

.map-card__head {
  font-family: var(--font-serif);
  font-size: 1.08rem;
  color: var(--text);
  padding: 16px 20px 12px;
}

.map-card__frame {
  position: relative;
  width: 100%;
  line-height: 0;
}

.map-card__frame :deep(iframe) {
  display: block;
  width: 100%;
  min-height: 480px;
  border: 0;
}

@media (max-width: 700px) {
  .map-card__frame :deep(iframe) {
    min-height: 340px;
  }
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

@media (max-width: 700px) {
  .contacts-page {
    padding: 18px 14px 40px;
  }
}
</style>
