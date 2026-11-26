<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useQuasar } from "quasar";
import { useRouter } from "vue-router";
import { fetchContacts, updateContacts } from "@/services/contacts";
import { useAuthStore } from "@/stores/auth";
import type { ContactEmail, ContactPhone, MapProvider } from "@/types/contacts";

const $q = useQuasar();
const router = useRouter();
const auth = useAuthStore();

const loading = ref(true);
const saving = ref(false);

const address = ref("");
const mapProvider = ref<MapProvider>("");
const mapIframe = ref("");
const mapLat = ref<string>("");
const mapLng = ref<string>("");
const mapZoom = ref<number>(16);
const phones = ref<ContactPhone[]>([]);
const emails = ref<ContactEmail[]>([]);

const mapProviderOptions = [
  { label: "Без карты", value: "" },
  { label: "Яндекс.Карта (iframe)", value: "yandex" },
  { label: "OpenStreetMap (Leaflet)", value: "osm" }
];

function firstError(error: unknown): string {
  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.detail === "string") return record.detail;
    const first = Object.values(record)[0];
    if (Array.isArray(first) && typeof first[0] === "string") return first[0];
    if (typeof first === "string") return first;
  }
  return "Не удалось сохранить изменения.";
}

function fillForm(data: Awaited<ReturnType<typeof fetchContacts>>) {
  address.value = data.address;
  mapProvider.value = data.map_provider;
  mapIframe.value = data.yandex_map_iframe;
  mapLat.value = data.map_lat === null ? "" : String(data.map_lat);
  mapLng.value = data.map_lng === null ? "" : String(data.map_lng);
  mapZoom.value = data.map_zoom || 16;
  phones.value = data.phones.map(phone => ({ ...phone }));
  emails.value = data.emails.map(email => ({ ...email }));
}

async function load() {
  loading.value = true;
  try {
    fillForm(await fetchContacts());
  } catch {
    $q.notify({ type: "negative", message: "Не удалось загрузить контакты." });
  } finally {
    loading.value = false;
  }
}

function addPhone() {
  phones.value.push({ kind: "", number: "" });
}

function addEmail() {
  emails.value.push({ kind: "", email: "" });
}

async function save() {
  if (!address.value.trim()) {
    $q.notify({ type: "warning", message: "Укажите адрес храма." });
    return;
  }

  const lat = mapLat.value.trim();
  const lng = mapLng.value.trim();
  if (mapProvider.value === "osm" && (!lat || !lng)) {
    $q.notify({
      type: "warning",
      message: "Для OpenStreetMap укажите широту и долготу."
    });
    return;
  }

  saving.value = true;
  try {
    const data = await updateContacts({
      address: address.value.trim(),
      map_provider: mapProvider.value,
      yandex_map_iframe: mapIframe.value.trim(),
      map_lat: lat ? Number(lat) : null,
      map_lng: lng ? Number(lng) : null,
      map_zoom: Number(mapZoom.value) || 16,
      phones: phones.value
        .map(phone => ({
          kind: phone.kind.trim(),
          number: phone.number.trim()
        }))
        .filter(phone => phone.number),
      emails: emails.value
        .map(email => ({
          kind: email.kind.trim(),
          email: email.email.trim()
        }))
        .filter(email => email.email)
    });
    fillForm(data);
    $q.notify({ type: "positive", message: "Изменения сохранены" });
  } catch (error) {
    $q.notify({ type: "negative", message: firstError(error) });
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  if (!auth.isAdmin) {
    await router.replace({ path: "/contacts" });
    return;
  }
  await load();
});
</script>

<template>
  <q-page class="contacts-admin">
    <div class="page-inner">
      <div class="page-head">
        <div>
          <div class="eyebrow">Управление</div>
          <h1 class="page-title">Контакты — администрирование</h1>
        </div>
      </div>

      <div v-if="loading" class="flex flex-center q-pa-xl">
        <q-spinner color="primary" size="2.6em" />
      </div>

      <div v-else class="editor-stack">
        <!-- Основное -->
        <section class="editor-card">
          <div class="editor-card__head">Основное</div>
          <q-input
            v-model="address"
            label="Адрес храма *"
            outlined
            dense
            maxlength="300"
            hint="Например: г. Москва, ул. Сергия Радонежского, д. 1"
          />

          <div class="editor-card__head editor-card__head--sub">Карта</div>
          <q-select
            v-model="mapProvider"
            :options="mapProviderOptions"
            label="Способ показа карты"
            outlined
            dense
            emit-value
            map-options
            options-dense
          />

          <template v-if="mapProvider === 'yandex'">
            <div class="editor-card__head editor-card__head--sub">
              Код вставки Яндекс.Карты
            </div>
            <q-input
              v-model="mapIframe"
              label="Код вставки карты"
              type="textarea"
              autogrow
              outlined
              dense
              placeholder='<iframe src="https://yandex.ru/map-widget/..." ...></iframe>'
              hint="Скопируйте HTML-код из конструктора карт Яндекс («Поделиться» → «Код для вставки»)."
            />
          </template>

          <template v-else-if="mapProvider === 'osm'">
            <div class="editor-card__head editor-card__head--sub">
              Координаты OpenStreetMap
            </div>
            <div class="grid-3">
              <q-input
                v-model="mapLat"
                label="Широта"
                type="number"
                step="any"
                outlined
                dense
                placeholder="55.755826"
              />
              <q-input
                v-model="mapLng"
                label="Долгота"
                type="number"
                step="any"
                outlined
                dense
                placeholder="37.617300"
              />
              <q-input
                v-model.number="mapZoom"
                label="Масштаб"
                type="number"
                outlined
                dense
                :min="1"
                :max="19"
              />
            </div>
            <div class="map-note">
              Координаты можно взять на
              <a
                href="https://www.openstreetmap.org/"
                target="_blank"
                rel="noopener noreferrer"
                >openstreetmap.org</a
              >
              (правая кнопка → «Показать адрес»).
            </div>
          </template>
        </section>

        <!-- Телефоны -->
        <section class="editor-card">
          <div class="editor-card__head">Телефоны</div>
          <div class="list-rows">
            <div
              v-for="(phone, index) in phones"
              :key="`phone-${index}`"
              class="list-row"
            >
              <q-input
                v-model="phone.kind"
                label="Чей номер"
                outlined
                dense
                maxlength="50"
                class="list-row__kind"
              />
              <q-input
                v-model="phone.number"
                label="Номер"
                outlined
                dense
                maxlength="30"
                class="list-row__grow"
              />
              <q-btn
                flat
                dense
                round
                icon="close"
                aria-label="Удалить телефон"
                class="list-row__remove"
                @click="phones.splice(index, 1)"
              />
            </div>
          </div>
          <q-btn
            flat
            dense
            no-caps
            color="primary"
            icon="add"
            label="Добавить телефон"
            @click="addPhone"
          />
        </section>

        <!-- Email -->
        <section class="editor-card">
          <div class="editor-card__head">Электронная почта</div>
          <div class="list-rows">
            <div
              v-for="(email, index) in emails"
              :key="`email-${index}`"
              class="list-row"
            >
              <q-input
                v-model="email.kind"
                label="Чей email"
                outlined
                dense
                maxlength="50"
                class="list-row__kind"
              />
              <q-input
                v-model="email.email"
                label="Email"
                type="email"
                outlined
                dense
                class="list-row__grow"
              />
              <q-btn
                flat
                dense
                round
                icon="close"
                aria-label="Удалить email"
                class="list-row__remove"
                @click="emails.splice(index, 1)"
              />
            </div>
          </div>
          <q-btn
            flat
            dense
            no-caps
            color="primary"
            icon="add"
            label="Добавить email"
            @click="addEmail"
          />
        </section>

        <div class="editor-actions">
          <q-space />
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="save"
            label="Сохранить"
            :loading="saving"
            @click="save"
          />
        </div>
      </div>
    </div>
  </q-page>
</template>

<style scoped>
.contacts-admin {
  padding: 28px 20px 48px;
}

.page-inner {
  max-width: 1000px;
  margin: 0 auto;
}

.page-head {
  margin-bottom: 20px;
}

.page-title {
  font-size: clamp(1.5rem, 2.4vw, 1.9rem);
  margin: 0;
}

.editor-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.editor-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  padding: 18px 20px 20px;
}

.editor-card__head {
  font-family: var(--font-serif);
  font-size: 1.08rem;
  color: var(--text);
  margin-bottom: 12px;
}

.editor-card__head--sub {
  font-family: var(--font-sans);
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-faint);
  margin: 18px 0 10px;
}

.grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.map-note {
  margin-top: 10px;
  font-size: 0.78rem;
  color: var(--text-faint);
  line-height: 1.5;
}

.map-note a {
  color: var(--brand-dark);
}

.list-rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 6px;
}

.list-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.list-row__kind {
  flex: none;
  width: 220px;
}

.list-row__grow {
  flex: 1;
  min-width: 160px;
}

.list-row__remove {
  color: var(--text-faint);
  margin-top: 4px;
}

.editor-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 4px;
}

@media (max-width: 700px) {
  .contacts-admin {
    padding: 18px 14px 40px;
  }

  .list-row {
    flex-wrap: wrap;
  }

  .list-row__kind {
    width: 100%;
  }

  .grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
