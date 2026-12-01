<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useQuasar } from "quasar";
import { useRouter } from "vue-router";
import {
  createClergy,
  deleteClergy,
  fetchClergy,
  updateClergy
} from "@/services/clergy";
import { useAuthStore } from "@/stores/auth";
import type {
  AwardEntry,
  ClergyMember,
  ClergyMemberPayload,
  EducationEntry
} from "@/types/clergy";
import PhotoCropper from "@/components/clergy/PhotoCropper.vue";
import { parseISODate } from "@/utils/date";

const $q = useQuasar();
const router = useRouter();
const auth = useAuthStore();

// --- Список ---

const members = ref<ClergyMember[]>([]);
const loading = ref(true);

// --- Режим: список / редактор ---

const mode = ref<"list" | "edit">("list");
const editingId = ref<number | null>(null);
const saving = ref(false);

interface EditorForm {
  rank: string;
  last_name: string;
  first_name: string;
  patronymic: string;
  position: string;
  deanery: string;
  current_position: string;
  temple: string;
  city: string;
  street: string;
  house_number: string;
  biography: string;
  secular_education_level: string;
  deacon_ordination_date: string;
  deacon_ordination_bishop: string;
  deacon_ordination_temple: string;
  priest_ordination_date: string;
  priest_ordination_bishop: string;
  priest_ordination_temple: string;
  name_day: string;
  birth_date: string;
  is_published: boolean;
  sort_order: number;
  roles: string[];
  secular_education: EducationEntry[];
  spiritual_education: EducationEntry[];
  awards: AwardEntry[];
}

function emptyForm(): EditorForm {
  return {
    rank: "",
    last_name: "",
    first_name: "",
    patronymic: "",
    position: "",
    deanery: "",
    current_position: "",
    temple: "",
    city: "",
    street: "",
    house_number: "",
    biography: "",
    secular_education_level: "",
    deacon_ordination_date: "",
    deacon_ordination_bishop: "",
    deacon_ordination_temple: "",
    priest_ordination_date: "",
    priest_ordination_bishop: "",
    priest_ordination_temple: "",
    name_day: "",
    birth_date: "",
    is_published: true,
    sort_order: 0,
    roles: [],
    secular_education: [],
    spiritual_education: [],
    awards: []
  };
}

const form = ref<EditorForm>(emptyForm());

// --- Фото ---

const photoFile = ref<File | null>(null);
const removePhoto = ref(false);
const photoPreview = ref("");
const currentPhotoUrl = ref("");
const photoInput = ref<HTMLInputElement | null>(null);

/** Форма кадра: круг / квадрат / вертикальный прямоугольник */
const photoShape = ref<"circle" | "square" | "portrait">("circle");

/** Открыт ли кроппер (после выбора файла) */
const showCropper = ref(false);

/** URL, который показываем внутри кроппера (objectURL выбранного файла) */
const cropSource = ref("");

const previewUrl = computed(
  () => photoPreview.value || (removePhoto.value ? "" : currentPhotoUrl.value)
);

// --- День тезоименитства: только число и месяц ---

/**
 * Тезоименитство повторяется каждый год, поэтому в форме вводится ДД.ММ,
 * а в базу уходит дата с фиксированным годом-заглушкой.
 */
const NAME_DAY_YEAR = "2000";

/** YYYY-MM-DD -> «ДД.ММ» для поля формы. */
function nameDayFromISO(iso: string): string {
  if (!iso) return "";
  const { month, day } = parseISODate(iso);
  if (!month || !day) return "";
  return `${String(day).padStart(2, "0")}.${String(month).padStart(2, "0")}`;
}

/** «ДД.ММ» -> YYYY-MM-DD (год-заглушка) или '' для пустого/некорректного. */
function nameDayToISO(value: string): string {
  const match = value.trim().match(/^(\d{1,2})\.(\d{1,2})$/);
  if (!match) return "";
  const day = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return "";
  return `${NAME_DAY_YEAR}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

const titleLabel = computed(() =>
  editingId.value === null
    ? "Новый священнослужитель"
    : `${form.value.rank} ${form.value.last_name} ${form.value.first_name}`.trim()
);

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

// --- Загрузка ---

/**
 * Фото конвертируется в Celery-задаче, поэтому сразу после сохранения
 * статус ещё pending/processing. Опрашиваем список, пока очередь не пуста,
 * иначе плашка «фото обрабатывается» висит до перезагрузки страницы.
 */
const PHOTO_POLL_INTERVAL_MS = 3000;
const PHOTO_POLL_MAX_ATTEMPTS = 40;

let photoPollTimer: ReturnType<typeof setTimeout> | null = null;
let photoPollAttempts = 0;

function hasPhotoInProgress(): boolean {
  return members.value.some(
    member =>
      member.photo_status === "pending" || member.photo_status === "processing"
  );
}

function stopPhotoPolling() {
  if (photoPollTimer) {
    clearTimeout(photoPollTimer);
    photoPollTimer = null;
  }
}

function schedulePhotoPolling() {
  if (photoPollTimer || mode.value !== "list") return;
  if (!hasPhotoInProgress()) return;
  if (photoPollAttempts >= PHOTO_POLL_MAX_ATTEMPTS) return;
  photoPollTimer = setTimeout(async () => {
    photoPollTimer = null;
    if (mode.value !== "list") return;
    photoPollAttempts += 1;
    try {
      members.value = await fetchClergy();
    } catch {
      // Сеть пропала — повторим на следующем тике.
    }
    schedulePhotoPolling();
  }, PHOTO_POLL_INTERVAL_MS);
}

async function load() {
  loading.value = true;
  try {
    members.value = await fetchClergy();
  } catch {
    $q.notify({
      type: "negative",
      message: "Не удалось загрузить список духовенства."
    });
  } finally {
    loading.value = false;
    schedulePhotoPolling();
  }
}

// --- Редактор ---

function revokePreview() {
  if (photoPreview.value) {
    URL.revokeObjectURL(photoPreview.value);
    photoPreview.value = "";
  }
  if (cropSource.value) {
    URL.revokeObjectURL(cropSource.value);
    cropSource.value = "";
  }
  showCropper.value = false;
}

function resetPhotoState() {
  revokePreview();
  photoFile.value = null;
  removePhoto.value = false;
  currentPhotoUrl.value = "";
}

function openCreate() {
  editingId.value = null;
  form.value = emptyForm();
  resetPhotoState();
  photoShape.value = "circle";
  mode.value = "edit";
}

function openEdit(member: ClergyMember) {
  editingId.value = member.id;
  form.value = {
    rank: member.rank,
    last_name: member.last_name,
    first_name: member.first_name,
    patronymic: member.patronymic,
    position: member.position,
    deanery: member.deanery,
    current_position: member.current_position,
    temple: member.temple,
    city: member.city,
    street: member.street,
    house_number: member.house_number,
    biography: member.biography,
    secular_education_level: member.secular_education_level,
    deacon_ordination_date: member.deacon_ordination?.date ?? "",
    deacon_ordination_bishop: member.deacon_ordination?.bishop ?? "",
    deacon_ordination_temple: member.deacon_ordination?.temple ?? "",
    priest_ordination_date: member.priest_ordination?.date ?? "",
    priest_ordination_bishop: member.priest_ordination?.bishop ?? "",
    priest_ordination_temple: member.priest_ordination?.temple ?? "",
    name_day: nameDayFromISO(member.personal.name_day),
    birth_date: member.personal.birth_date,
    is_published: member.is_published,
    sort_order: member.sort_order,
    roles: [...member.roles],
    secular_education: member.secular_education.map(entry => ({ ...entry })),
    spiritual_education: member.spiritual_education.map(entry => ({
      ...entry
    })),
    awards: member.awards.map(award => ({ ...award }))
  };
  resetPhotoState();
  currentPhotoUrl.value = member.photo_url;
  photoShape.value = member.photo_shape ?? "circle";
  mode.value = "edit";
}

function cancelEdit() {
  resetPhotoState();
  mode.value = "list";
  editingId.value = null;
  schedulePhotoPolling();
}

/** Файл, выбранный пользователем, но ещё не подтверждённый через кроппер */
const pendingPhotoFile = ref<File | null>(null);

function onPhotoPicked(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    $q.notify({ type: "warning", message: "Нужно выбрать изображение." });
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    $q.notify({ type: "warning", message: "Файл больше 10 МБ." });
    return;
  }
  // Закрываем прошлый кроппер и освобождаем ресурсы
  if (cropSource.value) URL.revokeObjectURL(cropSource.value);
  if (photoPreview.value) {
    URL.revokeObjectURL(photoPreview.value);
    photoPreview.value = "";
  }
  pendingPhotoFile.value = file;
  removePhoto.value = false;
  cropSource.value = URL.createObjectURL(file);
  showCropper.value = true;
}

/** Обрезанное изображение подтверждено — формируем файл для отправки */
function onCropConfirm(canvas: HTMLCanvasElement) {
  try {
    canvas.toBlob(
      blob => {
        if (!blob) {
          $q.notify({
            type: "negative",
            message: "Не удалось обработать фото."
          });
          return;
        }
        const file = new File([blob], "photo.webp", { type: "image/webp" });
        photoFile.value = file;
        removePhoto.value = false;
        pendingPhotoFile.value = null;

        if (photoPreview.value) URL.revokeObjectURL(photoPreview.value);
        photoPreview.value = URL.createObjectURL(blob);

        showCropper.value = false;
        if (cropSource.value) {
          URL.revokeObjectURL(cropSource.value);
          cropSource.value = "";
        }
      },
      "image/webp",
      0.92
    );
  } catch {
    // Кросс-доменное хранилище без CORS: canvas нельзя прочитать.
    $q.notify({
      type: "negative",
      message: "Не удалось обрезать фото. Загрузите файл заново."
    });
  }
}

function cancelCrop() {
  showCropper.value = false;
  pendingPhotoFile.value = null;
  if (cropSource.value) {
    URL.revokeObjectURL(cropSource.value);
    cropSource.value = "";
  }
}

/**
 * Открывает кроппер: для только что выбранного файла — из него,
 * для уже сохранённого фото — из текущего изображения.
 */
async function reopenCropper() {
  if (cropSource.value) URL.revokeObjectURL(cropSource.value);
  cropSource.value = "";

  if (photoFile.value) {
    cropSource.value = URL.createObjectURL(photoFile.value);
    showCropper.value = true;
    return;
  }

  const url = previewUrl.value;
  if (!url) return;
  // Забираем картинку в blob, чтобы canvas не оказался «загрязнённым».
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(String(response.status));
    cropSource.value = URL.createObjectURL(await response.blob());
  } catch {
    cropSource.value = url;
  }
  showCropper.value = true;
}

function removeCurrentPhoto() {
  const hadExisting = currentPhotoUrl.value !== "";
  resetPhotoState();
  // Отмечаем удаление только если было загруженное ранее фото
  removePhoto.value = hadExisting;
}

// --- Динамические списки ---

function addRole() {
  form.value.roles.push("");
}

function addEducation(kind: "secular" | "spiritual") {
  const entry: EducationEntry = { year: "", institution: "", specialty: "" };
  if (kind === "secular") form.value.secular_education.push(entry);
  else form.value.spiritual_education.push(entry);
}

function addAward() {
  form.value.awards.push({ year: "", title: "" });
}

// --- Сохранение ---

function validate(): string | null {
  if (!form.value.rank.trim()) return "Укажите сан.";
  if (!form.value.last_name.trim()) return "Укажите фамилию.";
  if (!form.value.first_name.trim()) return "Укажите имя.";
  if (!form.value.position.trim()) return "Укажите должность.";
  if (form.value.name_day.trim() && !nameDayToISO(form.value.name_day)) {
    return "День тезоименитства укажите как ДД.ММ, например 25.11.";
  }
  return null;
}

function buildPayload(): ClergyMemberPayload {
  return {
    rank: form.value.rank.trim(),
    last_name: form.value.last_name.trim(),
    first_name: form.value.first_name.trim(),
    patronymic: form.value.patronymic.trim(),
    position: form.value.position.trim(),
    remove_photo: removePhoto.value,
    photo_shape: photoShape.value,
    roles: form.value.roles.map(role => role.trim()).filter(Boolean),
    deanery: form.value.deanery.trim(),
    current_position: form.value.current_position.trim(),
    temple: form.value.temple.trim(),
    city: form.value.city.trim(),
    street: form.value.street.trim(),
    house_number: form.value.house_number.trim(),
    biography: form.value.biography,
    secular_education_level: form.value.secular_education_level.trim(),
    secular_education: form.value.secular_education
      .map(entry => ({
        year: entry.year.trim(),
        institution: entry.institution.trim(),
        specialty: entry.specialty.trim()
      }))
      .filter(entry => entry.institution),
    spiritual_education: form.value.spiritual_education
      .map(entry => ({
        year: entry.year.trim(),
        institution: entry.institution.trim(),
        specialty: entry.specialty.trim()
      }))
      .filter(entry => entry.institution),
    deacon_ordination_date: form.value.deacon_ordination_date,
    deacon_ordination_bishop: form.value.deacon_ordination_bishop.trim(),
    deacon_ordination_temple: form.value.deacon_ordination_temple.trim(),
    priest_ordination_date: form.value.priest_ordination_date,
    priest_ordination_bishop: form.value.priest_ordination_bishop.trim(),
    priest_ordination_temple: form.value.priest_ordination_temple.trim(),
    name_day: nameDayToISO(form.value.name_day),
    birth_date: form.value.birth_date,
    awards: form.value.awards
      .map(award => ({ year: award.year.trim(), title: award.title.trim() }))
      .filter(award => award.title),
    is_published: form.value.is_published,
    sort_order: Number(form.value.sort_order) || 0
  };
}

async function save() {
  const problem = validate();
  if (problem) {
    $q.notify({ type: "warning", message: problem });
    return;
  }

  saving.value = true;
  try {
    const payload = buildPayload();
    if (editingId.value === null) {
      await createClergy(payload, photoFile.value);
      $q.notify({ type: "positive", message: "Священнослужитель добавлен" });
    } else {
      await updateClergy(editingId.value, payload, photoFile.value);
      $q.notify({ type: "positive", message: "Изменения сохранены" });
    }
    await load();
    cancelEdit();
    // Новая фотография только что ушла в очередь — начинаем опрос заново.
    photoPollAttempts = 0;
    schedulePhotoPolling();
  } catch (error) {
    $q.notify({ type: "negative", message: firstError(error) });
  } finally {
    saving.value = false;
  }
}

async function togglePublished(member: ClergyMember) {
  try {
    await updateClergy(member.id, { is_published: !member.is_published });
    member.is_published = !member.is_published;
    $q.notify({
      type: "positive",
      message: member.is_published ? "Опубликован" : "Скрыт с сайта"
    });
  } catch (error) {
    $q.notify({ type: "negative", message: firstError(error) });
  }
}

function confirmDelete(member: ClergyMember) {
  $q.dialog({
    title: "Удалить запись?",
    message: `«${member.rank} ${member.full_name}» будет удалён вместе с фото, образованием и наградами.`,
    cancel: { flat: true, label: "Отмена", noCaps: true },
    ok: { flat: true, label: "Удалить", color: "negative", noCaps: true }
  }).onOk(async () => {
    try {
      await deleteClergy(member.id);
      members.value = members.value.filter(item => item.id !== member.id);
      $q.notify({ type: "positive", message: "Запись удалена" });
    } catch (error) {
      $q.notify({ type: "negative", message: firstError(error) });
    }
  });
}

onMounted(async () => {
  if (!auth.isAdmin) {
    await router.replace({ path: "/clergy" });
    return;
  }
  await load();
});

onBeforeUnmount(() => {
  revokePreview();
  stopPhotoPolling();
});
</script>

<template>
  <q-page class="clergy-admin">
    <div class="page-inner">
      <!-- ===== СПИСОК ===== -->
      <template v-if="mode === 'list'">
        <div class="page-head">
          <div>
            <div class="eyebrow">Управление</div>
            <h1 class="page-title">Духовенство — администрирование</h1>
          </div>
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="add"
            label="Добавить"
            @click="openCreate"
          />
        </div>

        <div v-if="loading" class="flex flex-center q-pa-xl">
          <q-spinner color="primary" size="2.6em" />
        </div>

        <div v-else-if="!members.length" class="state-card">
          <q-icon name="church" size="32px" class="state-card__icon" />
          <div class="state-card__text">
            Записей ещё нет. Добавьте первого священнослужителя — он появится на
            публичной странице после публикации.
          </div>
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="add"
            label="Добавить"
            @click="openCreate"
          />
        </div>

        <div v-else class="admin-list">
          <div v-for="member in members" :key="member.id" class="admin-row">
            <div
              class="admin-row__photo"
              :class="`admin-row__photo--${member.photo_shape || 'circle'}`"
            >
              <img
                v-if="member.photo_avatar_url"
                :src="member.photo_avatar_url"
                :alt="member.full_name"
              />
              <q-icon v-else name="person" size="24px" />
            </div>

            <div class="admin-row__body">
              <div class="admin-row__title">
                {{ member.rank }} {{ member.full_name }}
                <span v-if="!member.is_published" class="draft-mark">
                  черновик
                </span>
                <span
                  v-if="
                    member.photo_status === 'processing' ||
                    member.photo_status === 'pending'
                  "
                  class="processing-mark"
                >
                  <q-spinner size="12px" />
                  фото обрабатывается
                </span>
                <span
                  v-else-if="member.photo_status === 'error'"
                  class="error-mark"
                >
                  ошибка фото
                </span>
              </div>
              <div class="admin-row__meta">
                {{ member.position }}
                <template v-if="member.deanery">
                  · {{ member.deanery }}
                </template>
                · порядок: {{ member.sort_order }}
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
                @click="openEdit(member)"
              />
              <q-btn
                flat
                dense
                no-caps
                :icon="member.is_published ? 'visibility_off' : 'publish'"
                :label="member.is_published ? 'Скрыть' : 'Опубликовать'"
                @click="togglePublished(member)"
              />
              <q-btn
                flat
                dense
                round
                icon="delete_outline"
                aria-label="Удалить"
                class="admin-row__danger"
                @click="confirmDelete(member)"
              />
            </div>
          </div>
        </div>
      </template>

      <!-- ===== РЕДАКТОР ===== -->
      <template v-else>
        <div class="page-head">
          <div>
            <div class="eyebrow">
              {{ editingId === null ? "Новая запись" : "Правка записи" }}
            </div>
            <h1 class="page-title">{{ titleLabel }}</h1>
          </div>
        </div>

        <div class="editor-stack">
          <!-- Основное -->
          <section class="editor-card">
            <div class="editor-card__head">Основное</div>
            <div class="grid-2">
              <q-input
                v-model="form.rank"
                label="Сан *"
                outlined
                dense
                maxlength="100"
                hint="Например: Протоиерей"
              />
              <q-input
                v-model="form.position"
                label="Должность *"
                outlined
                dense
                maxlength="200"
                hint="Например: Настоятель"
              />
              <q-input
                v-model="form.last_name"
                label="Фамилия *"
                outlined
                dense
                maxlength="100"
              />
              <q-input
                v-model="form.first_name"
                label="Имя *"
                outlined
                dense
                maxlength="100"
              />
              <q-input
                v-model="form.patronymic"
                label="Отчество"
                outlined
                dense
                maxlength="100"
              />
            </div>

            <div class="editor-card__head editor-card__head--sub"> Фото </div>

            <!-- Режим кадрирования -->
            <div v-if="showCropper" class="photo-cropper-wrap">
              <PhotoCropper
                :src="cropSource"
                :shape="photoShape"
                @update:shape="photoShape = $event"
                @confirm="onCropConfirm"
                @cancel="cancelCrop"
              />
            </div>

            <!-- Обычный режим: превью + действия -->
            <div v-else class="photo-picker">
              <div
                class="photo-preview"
                :class="`photo-preview--${photoShape}`"
              >
                <img v-if="previewUrl" :src="previewUrl" alt="Фото" />
                <div v-else class="photo-preview__empty">
                  <q-icon name="person" size="28px" />
                  <span>Нет фото</span>
                </div>
              </div>
              <div class="photo-actions">
                <q-btn
                  outline
                  no-caps
                  color="primary"
                  icon="image"
                  label="Выбрать файл"
                  @click="photoInput?.click()"
                />
                <q-btn
                  v-if="photoFile || previewUrl"
                  flat
                  no-caps
                  color="primary"
                  icon="crop"
                  label="Изменить кадр"
                  @click="reopenCropper"
                />
                <q-btn
                  v-if="previewUrl"
                  flat
                  no-caps
                  color="negative"
                  icon="delete_outline"
                  label="Убрать фото"
                  @click="removeCurrentPhoto"
                />
                <input
                  ref="photoInput"
                  type="file"
                  accept="image/*"
                  style="display: none"
                  @change="onPhotoPicked"
                />
                <div class="photo-note">
                  JPG/PNG/WebP до 10 МБ. Выберите форму кадра и перетащите фото,
                  чтобы показать нужный фрагмент.
                </div>
              </div>
            </div>
          </section>

          <!-- Роли и должности -->
          <section class="editor-card">
            <div class="editor-card__head">Роли и должности</div>
            <div class="list-rows">
              <div
                v-for="(role, index) in form.roles"
                :key="`role-${index}`"
                class="list-row"
              >
                <q-input
                  v-model="form.roles[index]"
                  label="Должность"
                  outlined
                  dense
                  class="list-row__grow"
                />
                <q-btn
                  flat
                  dense
                  round
                  icon="close"
                  aria-label="Удалить должность"
                  class="list-row__remove"
                  @click="form.roles.splice(index, 1)"
                />
              </div>
            </div>
            <q-btn
              flat
              dense
              no-caps
              color="primary"
              icon="add"
              label="Добавить должность"
              @click="addRole"
            />
          </section>

          <!-- Благочиние и место -->
          <section class="editor-card">
            <div class="editor-card__head">Благочиние и текущее место</div>
            <div class="grid-2">
              <q-input
                v-model="form.deanery"
                label="Благочинный округ"
                outlined
                dense
              />
              <q-input
                v-model="form.current_position"
                label="Текущая должность"
                outlined
                dense
              />
              <q-input v-model="form.temple" label="Храм" outlined dense />
              <q-input v-model="form.city" label="Город" outlined dense />
              <q-input v-model="form.street" label="Улица" outlined dense />
              <q-input
                v-model="form.house_number"
                label="Дом"
                outlined
                dense
                maxlength="20"
              />
            </div>
          </section>

          <!-- Биография -->
          <section class="editor-card">
            <div class="editor-card__head">Биография</div>
            <q-input
              v-model="form.biography"
              type="textarea"
              autogrow
              outlined
              dense
              placeholder="Абзацы разделяются переводом строки"
            />
          </section>

          <!-- Образование -->
          <section class="editor-card">
            <div class="editor-card__head">Светское образование</div>
            <q-input
              v-model="form.secular_education_level"
              label="Уровень образования"
              outlined
              dense
              hint="Например: Высшее"
            />

            <div class="editor-card__head editor-card__head--sub">
              Учебные заведения
            </div>
            <div class="list-rows">
              <div
                v-for="(entry, index) in form.secular_education"
                :key="`sec-${index}`"
                class="list-row list-row--edu"
              >
                <q-input
                  v-model="entry.year"
                  label="Год"
                  outlined
                  dense
                  class="list-row__year"
                />
                <q-input
                  v-model="entry.institution"
                  label="Учебное заведение"
                  outlined
                  dense
                  class="list-row__grow"
                />
                <q-input
                  v-model="entry.specialty"
                  label="Специальность"
                  outlined
                  dense
                  class="list-row__grow"
                />
                <q-btn
                  flat
                  dense
                  round
                  icon="close"
                  aria-label="Удалить запись"
                  class="list-row__remove"
                  @click="form.secular_education.splice(index, 1)"
                />
              </div>
            </div>
            <q-btn
              flat
              dense
              no-caps
              color="primary"
              icon="add"
              label="Добавить учебное заведение"
              @click="addEducation('secular')"
            />
          </section>

          <section class="editor-card">
            <div class="editor-card__head">Духовное образование</div>
            <div class="list-rows">
              <div
                v-for="(entry, index) in form.spiritual_education"
                :key="`sp-${index}`"
                class="list-row list-row--edu"
              >
                <q-input
                  v-model="entry.year"
                  label="Год"
                  outlined
                  dense
                  class="list-row__year"
                />
                <q-input
                  v-model="entry.institution"
                  label="Учебное заведение"
                  outlined
                  dense
                  class="list-row__grow"
                />
                <q-input
                  v-model="entry.specialty"
                  label="Специальность"
                  outlined
                  dense
                  class="list-row__grow"
                />
                <q-btn
                  flat
                  dense
                  round
                  icon="close"
                  aria-label="Удалить запись"
                  class="list-row__remove"
                  @click="form.spiritual_education.splice(index, 1)"
                />
              </div>
            </div>
            <q-btn
              flat
              dense
              no-caps
              color="primary"
              icon="add"
              label="Добавить учебное заведение"
              @click="addEducation('spiritual')"
            />
          </section>

          <!-- Хиротонии -->
          <section class="editor-card">
            <div class="editor-card__head">Хиротонии</div>

            <div class="editor-card__head editor-card__head--sub">
              Диаконская
            </div>
            <div class="grid-2">
              <q-input
                v-model="form.deacon_ordination_date"
                label="Дата"
                type="date"
                outlined
                dense
              />
              <q-input
                v-model="form.deacon_ordination_bishop"
                label="Епископ"
                outlined
                dense
              />
              <q-input
                v-model="form.deacon_ordination_temple"
                label="Храм"
                outlined
                dense
                class="grid-span-2"
              />
            </div>

            <div class="editor-card__head editor-card__head--sub">
              Иерейская
            </div>
            <div class="grid-2">
              <q-input
                v-model="form.priest_ordination_date"
                label="Дата"
                type="date"
                outlined
                dense
              />
              <q-input
                v-model="form.priest_ordination_bishop"
                label="Епископ"
                outlined
                dense
              />
              <q-input
                v-model="form.priest_ordination_temple"
                label="Храм"
                outlined
                dense
                class="grid-span-2"
              />
            </div>
          </section>

          <!-- Личные данные -->
          <section class="editor-card">
            <div class="editor-card__head">Личные данные</div>
            <div class="grid-2">
              <q-input
                v-model="form.name_day"
                label="День тезоименитства"
                outlined
                dense
                mask="##.##"
                placeholder="25.11"
                hint="Только день и месяц, год не нужен"
              />
              <q-input
                v-model="form.birth_date"
                label="Дата рождения"
                type="date"
                outlined
                dense
              />
            </div>
          </section>

          <!-- Награды -->
          <section class="editor-card">
            <div class="editor-card__head">Награды</div>
            <div class="list-rows">
              <div
                v-for="(award, index) in form.awards"
                :key="`award-${index}`"
                class="list-row"
              >
                <q-input
                  v-model="award.year"
                  label="Год"
                  outlined
                  dense
                  class="list-row__year"
                />
                <q-input
                  v-model="award.title"
                  label="Название награды"
                  outlined
                  dense
                  class="list-row__grow"
                />
                <q-btn
                  flat
                  dense
                  round
                  icon="close"
                  aria-label="Удалить награду"
                  class="list-row__remove"
                  @click="form.awards.splice(index, 1)"
                />
              </div>
            </div>
            <q-btn
              flat
              dense
              no-caps
              color="primary"
              icon="add"
              label="Добавить награду"
              @click="addAward"
            />
          </section>

          <!-- Публикация -->
          <section class="editor-card">
            <div class="editor-card__head">Публикация</div>
            <div class="switch-row">
              <div>
                <div class="switch-row__title">Опубликовано</div>
                <div class="switch-row__hint">
                  Запись видна на публичной странице «Духовенство»
                </div>
              </div>
              <q-toggle v-model="form.is_published" color="primary" />
            </div>
            <div class="sort-row">
              <q-input
                v-model.number="form.sort_order"
                label="Порядок в списке"
                type="number"
                outlined
                dense
                hint="Меньшее значение — выше в списке"
              />
            </div>
          </section>

          <div class="editor-actions">
            <q-btn flat no-caps label="Отмена" @click="cancelEdit" />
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
      </template>
    </div>
  </q-page>
</template>

<style scoped>
.clergy-admin {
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
  margin-bottom: 20px;
}

.page-title {
  font-size: clamp(1.5rem, 2.4vw, 1.9rem);
  margin: 0;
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

.admin-row__photo {
  flex: none;
  width: 52px;
  height: 52px;
  border-radius: var(--radius-pill);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, var(--brand-soft), var(--sage-soft));
  color: var(--brand-dark);
  border: 1px solid var(--border);
}

.admin-row__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* Форма аватара повторяет выбранный кадр фото */
.admin-row__photo--square,
.admin-row__photo--portrait {
  border-radius: var(--radius);
}

.admin-row__photo--portrait {
  width: 40px;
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

.draft-mark {
  padding: 1px 8px;
  border-radius: var(--radius-pill);
  background: var(--bg-soft);
  color: var(--text-faint);
  font-size: 0.68rem;
  letter-spacing: 0.04em;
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

/* --- Редактор --- */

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

.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.grid-span-2 {
  grid-column: 1 / -1;
}

/* --- Фото --- */

.photo-picker {
  display: flex;
  gap: 18px;
  flex-wrap: wrap;
}

.photo-preview {
  flex: none;
  width: 120px;
  height: 120px;
  border-radius: var(--radius-pill);
  overflow: hidden;
  border: 1px solid var(--border);
  background: var(--bg-soft);
}

.photo-preview--square {
  border-radius: var(--radius);
}

.photo-preview--portrait {
  width: 90px;
  height: 120px;
  border-radius: var(--radius);
}

.photo-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.photo-preview__empty {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: var(--text-faint);
  font-size: 0.7rem;
}

.photo-actions {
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

.photo-cropper-wrap {
  display: flex;
  justify-content: center;
  padding: 8px 0;
}

/* --- Динамические списки --- */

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

.list-row--edu {
  flex-wrap: wrap;
}

.list-row__grow {
  flex: 1;
  min-width: 160px;
}

.list-row__year {
  flex: none;
  width: 96px;
}

.list-row__remove {
  color: var(--text-faint);
  margin-top: 4px;
}

/* --- Публикация --- */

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

.sort-row {
  margin-top: 12px;
  max-width: 240px;
}

.editor-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 4px;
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
  .clergy-admin {
    padding: 18px 14px 40px;
  }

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

  .grid-2 {
    grid-template-columns: 1fr;
  }

  .grid-span-2 {
    grid-column: auto;
  }
}
</style>
