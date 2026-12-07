<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useQuasar } from "quasar";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import {
  createFeast,
  deleteFeast,
  fetchFeast,
  fetchFeasts,
  fetchFeastSuggestions,
  updateFeast
} from "@/services/feasts";
import { formatDateTime, formatRange, toISODate } from "@/utils/date";
import type {
  Feast,
  FeastImagePosition,
  FeastImageShape,
  FeastImportance,
  FeastKind,
  FeastPayload,
  FeastSuggestion
} from "@/types/feasts";

const $q = useQuasar();
const router = useRouter();
const auth = useAuthStore();

// --- Список ---

const feasts = ref<Feast[]>([]);
const loadingList = ref(true);
const total = ref(0);
const page = ref(1);
const hasMore = computed(() => feasts.value.length < total.value);

// --- Режим: список / редактор ---

const mode = ref<"list" | "edit">("list");
const editingId = ref<number | null>(null);
const editingCreatedAt = ref("");
const editingUpdatedAt = ref("");
const editorLoading = ref(false);
const saving = ref(false);

interface EditorForm extends FeastPayload {
  /** Файл новой картинки, выбранный в форме. */
  imageFile: File | null;
  /** Удалить текущую картинку. */
  removeImage: boolean;
}

function emptyForm(): EditorForm {
  const today = toISODate(new Date());
  return {
    title: "",
    kind: "feast",
    importance: "normal",
    priority: 0,
    lead: "",
    body: "",
    start_date: today,
    end_date: today,
    image_shape: "horizontal",
    image_position: "left",
    page_image_position: "top",
    image_alt: "",
    is_published: false,
    imageFile: null,
    removeImage: false
  };
}

const form = ref<EditorForm>(emptyForm());
const imagePreview = ref("");
const currentImageUrl = ref("");
const imageInput = ref<HTMLInputElement | null>(null);

// --- Подсказки из прошлых праздников ---

const suggestions = ref<FeastSuggestion[]>([]);
const suggestionsLoaded = ref(false);
const suggestionTitle = ref("");

const selectedSuggestion = computed(
  () =>
    suggestions.value.find(item => item.title === suggestionTitle.value) ?? null
);

const kindOptions: { label: string; value: FeastKind }[] = [
  { label: "Праздник", value: "feast" },
  { label: "День святого", value: "saint" },
  { label: "Памятный день", value: "memorial" }
];

const importanceOptions: { label: string; value: FeastImportance }[] = [
  { label: "Обычный", value: "normal" },
  { label: "Великий", value: "great" },
  { label: "Престольный", value: "patronal" }
];

const shapeOptions: { label: string; value: FeastImageShape }[] = [
  { label: "Горизонтальный", value: "horizontal" },
  { label: "Вертикальный", value: "vertical" }
];

const positionOptions: { label: string; value: FeastImagePosition }[] = [
  { label: "Слева", value: "left" },
  { label: "Справа", value: "right" },
  { label: "Сверху", value: "top" }
];

// Минимальный набор команд, как в редакторе новостей.
const editorToolbar: string[][] = [
  ["bold", "italic"],
  ["unordered", "ordered"],
  ["link"]
];

// --- Список ---

// Обработка картинки идёт в фоне (Celery), поэтому список нужно
// периодически обновлять, пока статус «в работе».
const IMAGE_POLL_INTERVAL = 3000;
const IMAGE_POLL_LIMIT = 30;
let imagePollTimer: number | null = null;
const imagePollAttempts = ref(0);

function isImageProcessing(feast: Feast): boolean {
  return (
    feast.image_status === "pending" || feast.image_status === "processing"
  );
}

async function refreshProcessingImages() {
  const targets = feasts.value.filter(isImageProcessing);
  await Promise.all(
    targets.map(async feast => {
      try {
        const fresh = await fetchFeast(feast.id);
        Object.assign(feast, fresh);
      } catch {
        // Сеть моргнула — попробуем на следующем тике.
      }
    })
  );
}

function stopImagePolling() {
  if (imagePollTimer !== null) {
    window.clearTimeout(imagePollTimer);
    imagePollTimer = null;
  }
}

function scheduleImagePolling() {
  if (imagePollTimer !== null) return;
  if (!feasts.value.some(isImageProcessing)) return;
  if (imagePollAttempts.value >= IMAGE_POLL_LIMIT) return;
  imagePollTimer = window.setTimeout(async () => {
    imagePollTimer = null;
    imagePollAttempts.value += 1;
    await refreshProcessingImages();
    scheduleImagePolling();
  }, IMAGE_POLL_INTERVAL);
}

async function loadList(reset = true) {
  loadingList.value = true;
  try {
    const targetPage = reset ? 1 : page.value + 1;
    const data = await fetchFeasts(targetPage);
    feasts.value = reset ? data.results : [...feasts.value, ...data.results];
    total.value = data.count;
    page.value = targetPage;
    if (reset) imagePollAttempts.value = 0;
    scheduleImagePolling();
  } catch {
    $q.notify({
      type: "negative",
      message: "Не удалось загрузить праздники."
    });
  } finally {
    loadingList.value = false;
  }
}

// --- Редактор ---

function revokePreview() {
  if (imagePreview.value.startsWith("blob:")) {
    URL.revokeObjectURL(imagePreview.value);
  }
  imagePreview.value = "";
}

function openCreate() {
  editingId.value = null;
  editingCreatedAt.value = "";
  editingUpdatedAt.value = "";
  form.value = emptyForm();
  currentImageUrl.value = "";
  suggestionTitle.value = "";
  revokePreview();
  mode.value = "edit";
  void loadSuggestions();
}

async function openEdit(feast: Feast) {
  mode.value = "edit";
  editorLoading.value = true;
  editingId.value = feast.id;
  try {
    const detail = await fetchFeast(feast.id);
    form.value = {
      title: detail.title,
      kind: detail.kind,
      importance: detail.importance,
      priority: detail.priority,
      lead: detail.lead,
      body: detail.body,
      start_date: detail.start_date,
      end_date: detail.end_date || detail.start_date,
      image_shape: detail.image_shape,
      image_position: detail.image_position,
      page_image_position: detail.page_image_position,
      image_alt: detail.image_alt,
      is_published: detail.is_published,
      imageFile: null,
      removeImage: false
    };
    currentImageUrl.value = detail.image_url;
    editingCreatedAt.value = formatDateTime(detail.created_at);
    editingUpdatedAt.value = formatDateTime(detail.updated_at);
    suggestionTitle.value = "";
    revokePreview();
    void loadSuggestions();
  } catch {
    $q.notify({
      type: "negative",
      message: "Не удалось загрузить праздник для правки."
    });
    mode.value = "list";
  } finally {
    editorLoading.value = false;
  }
}

function cancelEdit() {
  revokePreview();
  mode.value = "list";
  editingId.value = null;
}

async function loadSuggestions() {
  if (suggestionsLoaded.value) return;
  try {
    suggestions.value = await fetchFeastSuggestions();
    suggestionsLoaded.value = true;
  } catch {
    suggestions.value = [];
  }
}

function applySuggestion(title: string | null) {
  if (!title) return;
  const item = suggestions.value.find(entry => entry.title === title);
  if (!item) return;
  form.value.title = item.title;
  form.value.kind = item.kind;
  form.value.importance = item.importance;
  form.value.lead = item.lead;
  form.value.body = item.body;
  form.value.start_date = item.suggested_start_date;
  form.value.end_date = item.suggested_end_date;
}

function onStartDateChange() {
  if (!form.value.end_date || form.value.end_date < form.value.start_date) {
    form.value.end_date = form.value.start_date;
  }
}

function onImagePicked(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    $q.notify({
      type: "warning",
      message: "Картинкой может быть только изображение."
    });
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    $q.notify({
      type: "warning",
      message: "Файл больше 10 МБ — выберите другой."
    });
    return;
  }
  revokePreview();
  form.value.imageFile = file;
  form.value.removeImage = false;
  imagePreview.value = URL.createObjectURL(file);
}

function removeCurrentImage() {
  revokePreview();
  form.value.imageFile = null;
  form.value.removeImage = currentImageUrl.value !== "";
  currentImageUrl.value = "";
}

function firstError(error: unknown): string {
  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.detail === "string") return record.detail;
    const first = Object.values(record)[0];
    if (Array.isArray(first) && typeof first[0] === "string") return first[0];
    if (typeof first === "string") return first;
  }
  return "Не удалось сохранить праздник.";
}

async function save(publish: boolean) {
  const title = form.value.title.trim();
  if (!title) {
    $q.notify({ type: "warning", message: "Укажите название праздника." });
    return;
  }
  if (!form.value.start_date) {
    $q.notify({ type: "warning", message: "Укажите дату начала." });
    return;
  }
  if (form.value.end_date && form.value.end_date < form.value.start_date) {
    $q.notify({
      type: "warning",
      message: "Дата окончания не может быть раньше даты начала."
    });
    return;
  }

  saving.value = true;
  try {
    const payload: FeastPayload = {
      title,
      kind: form.value.kind,
      importance: form.value.importance,
      priority: Number(form.value.priority) || 0,
      lead: form.value.lead.trim(),
      body: form.value.body,
      start_date: form.value.start_date,
      end_date: form.value.end_date || form.value.start_date,
      image_shape: form.value.image_shape,
      image_position: form.value.image_position,
      page_image_position: form.value.page_image_position,
      image_alt: form.value.image_alt.trim(),
      is_published: publish,
      remove_image: form.value.removeImage
    };

    if (editingId.value === null) {
      await createFeast(payload, form.value.imageFile);
    } else {
      await updateFeast(editingId.value, payload, form.value.imageFile);
    }

    $q.notify({
      type: "positive",
      message: publish ? "Праздник опубликован" : "Черновик сохранён"
    });
    // Список подсказок устарел: появилась новая запись.
    suggestionsLoaded.value = false;
    suggestions.value = [];
    await loadList(true);
    cancelEdit();
  } catch (error) {
    $q.notify({ type: "negative", message: firstError(error) });
  } finally {
    saving.value = false;
  }
}

async function togglePublished(feast: Feast) {
  try {
    const updated = await updateFeast(feast.id, {
      is_published: !feast.is_published
    });
    Object.assign(feast, updated);
  } catch {
    $q.notify({
      type: "negative",
      message: "Не удалось изменить статус публикации."
    });
  }
}

function confirmDelete(feast: Feast) {
  $q.dialog({
    title: "Удалить праздник?",
    message: `«${feast.title}» будет удалён безвозвратно.`,
    cancel: { flat: true, label: "Отмена", noCaps: true },
    ok: { flat: true, label: "Удалить", color: "negative", noCaps: true }
  }).onOk(async () => {
    try {
      await deleteFeast(feast.id);
      feasts.value = feasts.value.filter(item => item.id !== feast.id);
      $q.notify({ type: "positive", message: "Праздник удалён" });
    } catch {
      $q.notify({
        type: "negative",
        message: "Не удалось удалить праздник."
      });
    }
  });
}

// --- Статус строки ---

type StatusTone = "draft" | "active" | "future" | "past";

function statusOf(feast: Feast): { label: string; tone: StatusTone } {
  if (!feast.is_published) return { label: "Черновик", tone: "draft" };
  if (feast.is_active) return { label: "Идёт сейчас", tone: "active" };
  const today = toISODate(new Date());
  if (feast.start_date > today) {
    return { label: "Запланирован", tone: "future" };
  }
  return { label: "Завершён", tone: "past" };
}

onMounted(async () => {
  if (!auth.isAdmin) {
    await router.replace({ path: "/" });
    return;
  }
  await loadList(true);
});

onBeforeUnmount(() => {
  stopImagePolling();
  revokePreview();
});
</script>

<template>
  <q-page class="feasts-admin">
    <div class="page-inner">
      <!-- ===== СПИСОК ===== -->
      <template v-if="mode === 'list'">
        <div class="page-head">
          <div>
            <div class="eyebrow">Управление</div>
            <h1 class="page-title">Праздники — администрирование</h1>
          </div>
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="add"
            label="Новый праздник"
            @click="openCreate"
          />
        </div>

        <div class="hint">
          <q-icon name="info" size="18px" />
          <span>
            Блок на главной показывается автоматически, пока сегодняшняя дата
            попадает в период праздника. После окончания даты он скрывается сам.
          </span>
        </div>

        <div
          v-if="loadingList && !feasts.length"
          class="flex flex-center q-pa-xl"
        >
          <q-spinner color="primary" size="2.6em" />
        </div>

        <div v-else-if="!feasts.length" class="state-card">
          <q-icon name="celebration" size="32px" class="state-card__icon" />
          <div class="state-card__text">
            Праздников ещё нет. Добавьте первый — он появится на главной в день
            празднования.
          </div>
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="add"
            label="Создать праздник"
            @click="openCreate"
          />
        </div>

        <div v-else class="admin-list">
          <div v-for="feast in feasts" :key="feast.id" class="admin-row">
            <div
              class="admin-row__cover"
              :class="`admin-row__cover--${feast.image_shape}`"
            >
              <img
                v-if="feast.image_url"
                :src="feast.image_url"
                :alt="feast.title"
              />
              <q-icon v-else name="celebration" size="24px" />
            </div>

            <div class="admin-row__body">
              <div class="admin-row__title">
                {{ feast.title }}
                <span
                  class="status-mark"
                  :class="`status-mark--${statusOf(feast).tone}`"
                >
                  {{ statusOf(feast).label }}
                </span>
                <span v-if="isImageProcessing(feast)" class="processing-mark">
                  <template v-if="imagePollAttempts < IMAGE_POLL_LIMIT">
                    <q-spinner size="12px" />
                    картинка обрабатывается
                  </template>
                  <template v-else>
                    обработка не завершилась — обновите страницу
                  </template>
                </span>
                <span
                  v-else-if="feast.image_status === 'error'"
                  class="error-mark"
                >
                  ошибка картинки
                </span>
              </div>
              <div class="admin-row__meta">
                {{ feast.kind_display }} · {{ feast.date_range_display }} ·
                создан {{ formatDateTime(feast.created_at) }} · обновлён
                {{ formatDateTime(feast.updated_at) }}
              </div>
            </div>

            <div class="admin-row__actions">
              <q-btn
                flat
                dense
                no-caps
                icon="edit"
                label="Править"
                color="primary"
                @click="openEdit(feast)"
              />
              <q-btn
                flat
                dense
                no-caps
                :icon="feast.is_published ? 'visibility_off' : 'publish'"
                :label="feast.is_published ? 'В черновик' : 'Опубликовать'"
                @click="togglePublished(feast)"
              />
              <q-btn
                flat
                dense
                round
                icon="delete_outline"
                aria-label="Удалить"
                class="admin-row__danger"
                @click="confirmDelete(feast)"
              />
            </div>
          </div>

          <div v-if="hasMore" class="load-more">
            <q-btn
              outline
              no-caps
              color="primary"
              label="Показать ещё"
              :loading="loadingList"
              @click="loadList(false)"
            />
          </div>
        </div>
      </template>

      <!-- ===== РЕДАКТОР ===== -->
      <template v-else>
        <div class="page-head">
          <div>
            <div class="eyebrow">
              {{ editingId === null ? "Новый праздник" : "Правка праздника" }}
            </div>
            <h1 class="page-title">{{ form.title || "Без названия" }}</h1>
          </div>
        </div>

        <div v-if="editorLoading" class="flex flex-center q-pa-xl">
          <q-spinner color="primary" size="2.6em" />
        </div>

        <div v-else class="editor-card">
          <!-- Подсказки из уже существующих праздников -->
          <div v-if="suggestions.length" class="suggestion-block">
            <div class="field-label">Взять из прошлых праздников</div>
            <q-select
              v-model="suggestionTitle"
              :options="suggestions"
              option-label="title"
              option-value="title"
              emit-value
              map-options
              outlined
              dense
              clearable
              options-dense
              label="Выберите существующий праздник"
              class="suggestion-select"
              @update:model-value="applySuggestion"
            />
            <div v-if="selectedSuggestion" class="suggestion-hint">
              <q-icon name="auto_awesome" size="16px" />
              <span>
                Прошлый период:
                {{
                  formatRange(
                    selectedSuggestion.last_start_date,
                    selectedSuggestion.last_end_date
                  )
                }}. Предложено:
                {{
                  formatRange(
                    selectedSuggestion.suggested_start_date,
                    selectedSuggestion.suggested_end_date
                  )
                }}. Дата может сдвигаться — окно ±15 дней:
                {{
                  formatRange(
                    selectedSuggestion.window_start,
                    selectedSuggestion.window_end
                  )
                }}. Даты можно поправить вручную.
              </span>
            </div>
          </div>

          <div class="editor-card__field">
            <q-input
              v-model="form.title"
              label="Название"
              outlined
              dense
              maxlength="250"
            />
          </div>

          <div class="editor-card__field fields-grid">
            <q-select
              v-model="form.kind"
              :options="kindOptions"
              label="Тип"
              outlined
              dense
              emit-value
              map-options
              options-dense
            />
            <q-select
              v-model="form.importance"
              :options="importanceOptions"
              label="Значимость"
              outlined
              dense
              emit-value
              map-options
              options-dense
            />
            <q-input
              v-model.number="form.priority"
              type="number"
              label="Приоритет показа"
              outlined
              dense
              hint="Больше — выше в блоке на главной"
            />
          </div>

          <div class="editor-card__field">
            <div class="field-label">Даты</div>
            <div class="fields-grid">
              <q-input
                v-model="form.start_date"
                type="date"
                label="Начало"
                outlined
                dense
                @update:model-value="onStartDateChange"
              />
              <q-input
                v-model="form.end_date"
                type="date"
                label="Окончание"
                outlined
                dense
                :min="form.start_date"
                hint="Для одного дня совпадает с началом"
              />
            </div>
          </div>

          <div class="editor-card__field">
            <q-input
              v-model="form.lead"
              label="Краткое описание для главной"
              type="textarea"
              autogrow
              outlined
              dense
              maxlength="500"
            />
          </div>

          <div class="editor-card__field">
            <div class="field-label">Текст</div>
            <div class="editor-shell">
              <q-editor
                v-model="form.body"
                :toolbar="editorToolbar"
                flat
                min-height="16rem"
                placeholder="Расскажите о празднике..."
              />
            </div>
          </div>

          <!-- Картинка -->
          <div class="editor-card__field">
            <div class="field-label">Картинка</div>
            <div class="image-picker">
              <div
                class="image-preview"
                :class="`image-preview--${form.image_shape}`"
              >
                <img
                  v-if="imagePreview || (currentImageUrl && !form.removeImage)"
                  :src="imagePreview || currentImageUrl"
                  alt="Картинка праздника"
                />
                <div v-else class="image-preview__empty">
                  <q-icon name="image" size="26px" />
                  <span>Картинка не выбрана</span>
                </div>
              </div>
              <div class="image-actions">
                <q-btn
                  outline
                  no-caps
                  color="primary"
                  icon="image"
                  label="Выбрать файл"
                  @click="imageInput?.click()"
                />
                <q-btn
                  v-if="currentImageUrl && !form.removeImage"
                  flat
                  no-caps
                  color="negative"
                  icon="delete_outline"
                  label="Убрать картинку"
                  @click="removeCurrentImage"
                />
                <input
                  ref="imageInput"
                  type="file"
                  accept="image/*"
                  style="display: none"
                  @change="onImagePicked"
                />
                <div class="photo-note">
                  JPG/PNG/WebP до 10 МБ. Сервер сожмёт и конвертирует в WebP.
                </div>
              </div>
            </div>
          </div>

          <div class="editor-card__field">
            <div class="field-label">Форма картинки</div>
            <div class="shape-picker">
              <button
                v-for="option in shapeOptions"
                :key="option.value"
                type="button"
                class="shape-option"
                :class="{
                  'shape-option--active': form.image_shape === option.value
                }"
                @click="form.image_shape = option.value"
              >
                <span
                  class="shape-option__thumb"
                  :class="`shape-option__thumb--${option.value}`"
                ></span>
                <span class="shape-option__label">{{ option.label }}</span>
              </button>
            </div>
          </div>

          <div class="editor-card__field">
            <div class="field-label">Положение картинки на главной</div>
            <div class="position-picker">
              <button
                v-for="option in positionOptions"
                :key="`home-${option.value}`"
                type="button"
                class="position-option"
                :class="{
                  'position-option--active':
                    form.image_position === option.value
                }"
                @click="form.image_position = option.value"
              >
                <span
                  class="position-thumb"
                  :class="`position-thumb--${option.value}`"
                >
                  <span class="position-thumb__image"></span>
                  <span class="position-thumb__text"></span>
                </span>
                <span class="position-option__label">{{ option.label }}</span>
              </button>
            </div>
          </div>

          <div class="editor-card__field">
            <div class="field-label">
              Положение картинки на странице праздника
            </div>
            <div class="position-picker">
              <button
                v-for="option in positionOptions"
                :key="`page-${option.value}`"
                type="button"
                class="position-option"
                :class="{
                  'position-option--active':
                    form.page_image_position === option.value
                }"
                @click="form.page_image_position = option.value"
              >
                <span
                  class="position-thumb"
                  :class="`position-thumb--${option.value}`"
                >
                  <span class="position-thumb__image"></span>
                  <span class="position-thumb__text"></span>
                </span>
                <span class="position-option__label">{{ option.label }}</span>
              </button>
            </div>
          </div>

          <div class="editor-card__field">
            <q-input
              v-model="form.image_alt"
              label="Описание картинки (alt)"
              outlined
              dense
              maxlength="250"
              hint="Для доступности и поиска"
            />
          </div>

          <div class="editor-card__field switch-grid">
            <div class="switch-row">
              <div>
                <div class="switch-row__title">Опубликовать</div>
                <div class="switch-row__hint">
                  Черновик виден только администраторам
                </div>
              </div>
              <q-toggle v-model="form.is_published" color="primary" />
            </div>
          </div>

          <div v-if="editingId !== null" class="editor-card__field dates-info">
            <span>Создан: {{ editingCreatedAt }}</span>
            <span>Обновлён: {{ editingUpdatedAt }}</span>
          </div>

          <div class="editor-actions">
            <q-btn flat no-caps label="Отмена" @click="cancelEdit" />
            <q-space />
            <q-btn
              outline
              no-caps
              color="primary"
              label="Черновик"
              icon="edit_note"
              :loading="saving"
              @click="save(false)"
            />
            <q-btn
              unelevated
              no-caps
              color="primary"
              label="Опубликовать"
              icon="publish"
              :loading="saving"
              @click="save(true)"
            />
          </div>
        </div>
      </template>
    </div>
  </q-page>
</template>

<style scoped>
.feasts-admin {
  padding: 28px 20px 48px;
}

.page-inner {
  max-width: 1000px;
  margin: 0 auto;
}

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;
}

.page-title {
  font-size: clamp(1.6rem, 2.6vw, 2rem);
  margin: 0;
}

.hint {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 18px;
  padding: 12px 16px;
  font-size: 0.84rem;
  line-height: 1.5;
  color: var(--brand-dark);
  background: var(--brand-soft);
  border-radius: var(--radius);
}

/* --- Список --- */

.admin-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.admin-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.admin-row__cover {
  flex: none;
  width: 84px;
  aspect-ratio: 16 / 9;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--surface-soft);
  color: var(--text-faint);
}

.admin-row__cover--vertical {
  width: 56px;
  aspect-ratio: 3 / 4;
}

.admin-row__cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.admin-row__body {
  flex: 1;
  min-width: 0;
}

.admin-row__title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-weight: 600;
  color: var(--text);
}

.admin-row__meta {
  font-size: 0.78rem;
  color: var(--text-muted);
  margin-top: 2px;
}

.admin-row__actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.admin-row__danger {
  color: var(--negative);
}

.status-mark {
  padding: 1px 8px;
  border-radius: var(--radius-pill);
  font-size: 0.68rem;
  letter-spacing: 0.04em;
}

.status-mark--draft {
  background: var(--bg-soft);
  color: var(--text-faint);
}

.status-mark--active {
  background: var(--brand-soft);
  color: var(--brand-dark);
}

.status-mark--future {
  background: var(--gold-soft);
  color: var(--gold-dark);
}

.status-mark--past {
  background: var(--surface-soft);
  color: var(--text-muted);
}

.processing-mark {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.7rem;
  color: var(--text-faint);
}

.error-mark {
  font-size: 0.7rem;
  color: var(--negative);
}

.load-more {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}

/* --- Редактор --- */

.editor-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  padding: 22px 22px 18px;
}

.editor-card__field + .editor-card__field {
  margin-top: 18px;
}

.field-label {
  font-size: 0.78rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-faint);
  margin-bottom: 8px;
}

.fields-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.fields-grid > :last-child:nth-child(3) {
  grid-column: 1 / -1;
}

.suggestion-block {
  padding: 14px 16px;
  margin-bottom: 18px;
  background: var(--gold-soft);
  border-radius: var(--radius);
}

.suggestion-select {
  max-width: 460px;
}

.suggestion-hint {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 10px;
  font-size: 0.78rem;
  line-height: 1.5;
  color: var(--gold-dark);
}

.image-picker {
  display: flex;
  gap: 18px;
  flex-wrap: wrap;
}

.image-preview {
  position: relative;
  flex: none;
  width: min(320px, 100%);
  aspect-ratio: 16 / 9;
  border-radius: var(--radius);
  overflow: hidden;
  border: 1px solid var(--border);
  background: var(--bg-soft);
}

.image-preview--vertical {
  width: min(220px, 100%);
  aspect-ratio: 3 / 4;
}

.image-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.image-preview__empty {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--text-faint);
  font-size: 0.78rem;
}

.image-actions {
  flex: 1;
  min-width: 220px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.photo-note {
  font-size: 0.76rem;
  color: var(--text-faint);
  line-height: 1.5;
}

.shape-picker {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.shape-option {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    background 0.16s ease;
}

.shape-option:hover {
  border-color: var(--brand);
}

.shape-option--active {
  border-color: var(--brand);
  background: var(--brand-soft);
}

.shape-option__thumb {
  display: block;
  background: var(--border-strong);
  border-radius: 4px;
}

.shape-option--active .shape-option__thumb {
  background: var(--brand);
}

.shape-option__thumb--horizontal {
  width: 46px;
  height: 26px;
}

.shape-option__thumb--vertical {
  width: 28px;
  height: 38px;
}

.shape-option__label {
  font-size: 0.74rem;
  color: var(--text-muted);
}

.shape-option--active .shape-option__label {
  color: var(--brand-dark);
}

.position-picker {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.position-option {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    background 0.16s ease;
}

.position-option:hover {
  border-color: var(--brand);
}

.position-option--active {
  border-color: var(--brand);
  background: var(--brand-soft);
}

.position-thumb {
  position: relative;
  display: block;
  width: 58px;
  height: 38px;
  border-radius: 4px;
  background: var(--surface-soft);
  border: 1px solid var(--border);
}

.position-thumb__image,
.position-thumb__text {
  position: absolute;
  display: block;
  border-radius: 2px;
}

.position-thumb__image {
  background: var(--border-strong);
}

.position-thumb__text {
  background: var(--border);
}

.position-option--active .position-thumb__image {
  background: var(--brand);
}

/* Слева: картинка у левого края, текст справа. */
.position-thumb--left .position-thumb__image {
  left: 4px;
  top: 4px;
  width: 20px;
  height: 28px;
}

.position-thumb--left .position-thumb__text {
  right: 5px;
  top: 8px;
  width: 22px;
  height: 20px;
}

/* Справа: текст слева, картинка у правого края. */
.position-thumb--right .position-thumb__image {
  right: 4px;
  top: 4px;
  width: 20px;
  height: 28px;
}

.position-thumb--right .position-thumb__text {
  left: 5px;
  top: 8px;
  width: 22px;
  height: 20px;
}

/* Сверху: картинка над текстом. */
.position-thumb--top .position-thumb__image {
  left: 4px;
  right: 4px;
  top: 4px;
  height: 14px;
}

.position-thumb--top .position-thumb__text {
  left: 4px;
  right: 4px;
  top: 22px;
  height: 10px;
}

.position-option__label {
  font-size: 0.74rem;
  color: var(--text-muted);
}

.position-option--active .position-option__label {
  color: var(--brand-dark);
}

.editor-shell {
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--surface);
}

.switch-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 10px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface-soft);
}

.switch-row__title {
  font-weight: 500;
}

.switch-row__hint {
  font-size: 0.78rem;
  color: var(--text-muted);
  margin-top: 2px;
}

.dates-info {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 0.78rem;
  color: var(--text-faint);
}

.editor-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--border);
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
  .page-head {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .admin-row {
    flex-wrap: wrap;
  }

  .admin-row__actions {
    width: 100%;
    justify-content: flex-start;
  }

  .fields-grid {
    grid-template-columns: 1fr;
  }

  .fields-grid > :last-child:nth-child(3) {
    grid-column: auto;
  }
}
</style>
