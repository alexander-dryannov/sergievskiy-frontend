<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useQuasar } from "quasar";
import { useRouter } from "vue-router";
import {
  createAlbum,
  deleteAlbum,
  fetchAlbum,
  fetchAlbums,
  fetchLimits,
  formatBytes,
  updateAlbum
} from "@/services/gallery";
import { useAuthStore } from "@/stores/auth";
import { useUploadsStore } from "@/stores/uploads";
import type {
  AlbumListItem,
  AlbumPayload,
  UploadLimits
} from "@/types/gallery";

const $q = useQuasar();
const router = useRouter();
const auth = useAuthStore();
const uploads = useUploadsStore();

const albums = ref<AlbumListItem[]>([]);
const limits = ref<UploadLimits | null>(null);
const loading = ref(true);

const dialog = ref(false);
const editing = ref<AlbumListItem | null>(null);
const form = ref<AlbumPayload>({
  title: "",
  description: "",
  cover: null,
  is_published: false,
  ordering: 0
});
const saving = ref(false);

/** Активный альбом для загрузки файлов. */
const uploadTarget = ref<AlbumListItem | null>(null);
const uploadDialog = ref(false);
const pickedFiles = ref<File[]>([]);
const dragOver = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

const canEdit = computed(() => auth.isAdmin);

/**
 * Предпросмотр выбранных файлов.
 *
 * ObjectURL держим в отдельном списке и освобождаем при удалении файла,
 * отправке и закрытии окна — иначе браузер копит ссылки на blob.
 */
interface Preview {
  file: File;
  url: string;
  name: string;
  size: number;
  kind: "image" | "video";
  /** Поворот изображения в градусах, передаётся на сервер при загрузке. */
  rotation: number;
}

const previews = ref<Preview[]>([]);

function makePreview(file: File): Preview {
  return {
    file,
    url: URL.createObjectURL(file),
    name: file.name,
    size: file.size,
    kind: file.type.startsWith("video/") ? "video" : "image",
    rotation: 0
  };
}

/** Поворот превью: 0 → 90 → 180 → 270. */
function rotatePreview(index: number) {
  const preview = previews.value[index];
  if (!preview || preview.kind !== "image") return;
  preview.rotation = (preview.rotation + 90) % 360;
}

function clearPreviews() {
  previews.value.forEach(preview => URL.revokeObjectURL(preview.url));
  previews.value = [];
  pickedFiles.value = [];
}

const isCreate = computed(() => editing.value === null);

function emptyPayload(source?: AlbumListItem): AlbumPayload {
  return {
    title: source?.title ?? "",
    description: source?.description ?? "",
    cover: null,
    is_published: source?.is_published ?? false,
    ordering: source?.ordering ?? 0
  };
}

async function load() {
  loading.value = true;
  try {
    albums.value = await fetchAlbums();
  } catch (err) {
    $q.notify({
      type: "negative",
      message: "Не удалось загрузить список альбомов."
    });
  } finally {
    loading.value = false;
  }
}

function openCreate() {
  editing.value = null;
  form.value = emptyPayload();
  dialog.value = true;
}

function openEdit(album: AlbumListItem) {
  editing.value = album;
  form.value = emptyPayload(album);
  dialog.value = true;
}

async function save() {
  const title = form.value.title.trim();
  if (!title) {
    $q.notify({ type: "warning", message: "Укажите название альбома." });
    return;
  }

  saving.value = true;
  try {
    const payload: AlbumPayload = { ...form.value, title };
    const saved = editing.value
      ? await updateAlbum(editing.value.id, payload)
      : await createAlbum(payload);

    $q.notify({
      type: "positive",
      message: editing.value ? "Альбом обновлён" : "Альбом создан"
    });
    dialog.value = false;

    // Новый альбом сразу открываем для загрузки — так админ не ищет его в списке.
    if (!editing.value) {
      const created = albums.value.find(item => item.id === saved.id);
      if (!created) await load();
      openUploadTarget(saved.id);
    } else {
      await load();
    }
  } catch (err) {
    $q.notify({ type: "negative", message: "Не удалось сохранить альбом." });
  } finally {
    saving.value = false;
  }
}

function confirmRemove(album: AlbumListItem) {
  $q.dialog({
    title: "Удалить альбом?",
    message: `«${album.title}» и ${album.items_count} файл(ов) будут удалены без возможности восстановления.`,
    cancel: { flat: true, label: "Отмена", noCaps: true },
    ok: { flat: true, label: "Удалить", color: "negative", noCaps: true }
  }).onOk(async () => {
    try {
      await deleteAlbum(album.id);
      albums.value = albums.value.filter(item => item.id !== album.id);
      $q.notify({ type: "positive", message: "Альбом удалён" });
    } catch (err) {
      $q.notify({ type: "negative", message: "Не удалось удалить альбом." });
    }
  });
}

async function togglePublish(album: AlbumListItem) {
  try {
    await updateAlbum(album.id, { is_published: !album.is_published });
    album.is_published = !album.is_published;
    $q.notify({
      type: "positive",
      message: album.is_published ? "Альбом опубликован" : "Альбом скрыт"
    });
  } catch (err) {
    $q.notify({
      type: "negative",
      message: "Не удалось изменить статус публикации."
    });
  }
}

// --- Загрузка файлов ---

function openUploadTarget(albumId: number) {
  const target = albums.value.find(item => item.id === albumId) ?? null;
  uploadTarget.value = target;
  clearPreviews();
  uploadDialog.value = true;
}

function acceptFiles(list: FileList | File[]) {
  const files = Array.from(list);
  const maxMb = limits.value?.max_upload_mb ?? 200;

  for (const file of files) {
    if (file.size > maxMb * 1024 * 1024) {
      $q.notify({
        type: "warning",
        message: `Файл «${file.name}» больше ${maxMb} МБ и пропущен.`
      });
      continue;
    }
    pickedFiles.value = [...pickedFiles.value, file];
    previews.value = [...previews.value, makePreview(file)];
  }
}

function onDrop(event: DragEvent) {
  dragOver.value = false;
  const files = event.dataTransfer?.files;
  if (files) acceptFiles(files);
}

function onPick(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.files?.length) acceptFiles(input.files);
  // Сбрасываем значение, чтобы повторный выбор того же файла сработал.
  input.value = "";
}

function removePicked(index: number) {
  const [removed] = previews.value.splice(index, 1);
  if (removed) URL.revokeObjectURL(removed.url);
  pickedFiles.value.splice(index, 1);
}

function startUpload() {
  if (!uploadTarget.value || !pickedFiles.value.length) return;

  uploads.enqueue(
    uploadTarget.value.id,
    previews.value.map(preview => ({
      file: preview.file,
      rotation: preview.rotation
    }))
  );
  // ObjectURL больше не нужны: их создаёт уже store для своих превью.
  clearPreviews();
  uploadDialog.value = false;

  $q.notify({
    type: "info",
    message: "Загрузка пошла в фоне — можно закрыть окно и работать дальше."
  });
}

watch(
  () => uploads.hasFinished,
  (finished, wasFinished) => {
    // Когда очередь опустела, обновляем счётчики в списке альбомов.
    if (finished && !wasFinished) void load();
  }
);

// Отмена окна не должна оставлять висящие blob-ссылки.
watch(uploadDialog, open => {
  if (!open) clearPreviews();
});

onMounted(async () => {
  if (!canEdit.value) {
    // Обычным пользователям админ-панель не нужна — отправляем в публичную галерею.
    await router.replace({ path: "/gallery" });
    return;
  }
  await Promise.all([
    load(),
    fetchLimits().then(data => (limits.value = data))
  ]);
});
</script>

<template>
  <q-page class="admin-page">
    <div class="page-inner">
      <div class="page-head">
        <div>
          <div class="eyebrow">Управление</div>
          <h1 class="page-title">Галерея — администрирование</h1>
        </div>

        <q-btn
          unelevated
          no-caps
          color="primary"
          icon="add_photo_alternate"
          label="Новый альбом"
          @click="openCreate"
        />
      </div>

      <div class="admin-hint">
        <q-icon name="info" size="18px" />
        <span>
          Файлы обрабатываются в фоне: после «Загрузить» можно уйти с этой
          страницы — прогресс виден в виджете в правом нижнем углу.
        </span>
      </div>

      <div v-if="loading" class="flex flex-center q-pa-xl">
        <q-spinner color="primary" size="2.6em" />
      </div>

      <div v-else-if="!albums.length" class="state-card">
        <q-icon name="photo_library" size="32px" class="state-card__icon" />
        <div class="state-card__text">
          Альбомов ещё нет. Создайте первый — потом сможете загрузить в него
          фотографии и видео.
        </div>
        <q-btn
          unelevated
          no-caps
          color="primary"
          icon="add"
          label="Создать альбом"
          @click="openCreate"
        />
      </div>

      <div v-else class="admin-list">
        <div v-for="album in albums" :key="album.id" class="admin-row">
          <div class="admin-row__cover">
            <img
              v-if="album.cover_url"
              :src="album.cover_url"
              :alt="album.title"
            />
            <q-icon v-else name="image_not_supported" size="24px" />
          </div>

          <div class="admin-row__body">
            <div class="admin-row__title">
              {{ album.title }}
              <span v-if="!album.is_published" class="draft-mark"
                >черновик</span
              >
            </div>
            <div class="admin-row__meta">
              {{ album.items_count }} файл(ов) ·
              {{ new Date(album.created_at).toLocaleDateString("ru-RU") }}
            </div>
            <div v-if="album.description" class="admin-row__desc">
              {{ album.description }}
            </div>
          </div>

          <div class="admin-row__actions">
            <q-btn
              flat
              dense
              no-caps
              icon="upload_file"
              label="Загрузить"
              color="primary"
              @click="openUploadTarget(album.id)"
            />
            <q-btn
              flat
              dense
              no-caps
              icon="visibility"
              :label="album.is_published ? 'Скрыть' : 'Опубликовать'"
              @click="togglePublish(album)"
            />
            <q-btn
              flat
              dense
              round
              icon="edit"
              aria-label="Изменить"
              @click="openEdit(album)"
            />
            <q-btn
              flat
              dense
              round
              icon="delete_outline"
              aria-label="Удалить"
              class="admin-row__danger"
              @click="confirmRemove(album)"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Создание и правка альбома -->
    <q-dialog v-model="dialog" @update:model-value="editing = null">
      <div class="app-dialog" style="width: 520px; max-width: 94vw">
        <div class="app-dialog__head">
          <div class="app-dialog__title">
            {{ isCreate ? "Новый альбом" : "Параметры альбома" }}
          </div>
        </div>

        <div class="app-dialog__body column q-gutter-md">
          <q-input
            v-model="form.title"
            label="Название"
            outlined
            dense
            :rules="[value => !!value.trim() || 'Укажите название']"
          />

          <q-input
            v-model="form.description"
            label="Описание"
            type="textarea"
            outlined
            dense
            autogrow
          />

          <q-input
            v-model.number="form.ordering"
            label="Порядок"
            type="number"
            outlined
            dense
            hint="Меньше — выше в списке"
          />

          <div class="switch-row">
            <div>
              <div class="switch-row__title">Опубликован</div>
              <div class="switch-row__hint">
                Неопубликованный альбом видите только вы.
              </div>
            </div>
            <q-toggle v-model="form.is_published" color="primary" />
          </div>
        </div>

        <div class="app-dialog__foot">
          <q-space />
          <q-btn flat no-caps label="Отмена" @click="dialog = false" />
          <q-btn
            unelevated
            no-caps
            color="primary"
            :label="isCreate ? 'Создать' : 'Сохранить'"
            :loading="saving"
            @click="save"
          />
        </div>
      </div>
    </q-dialog>

    <!-- Выбор файлов: drag&drop + проводник + предпросмотр -->
    <q-dialog v-model="uploadDialog">
      <div class="app-dialog" style="width: 620px; max-width: 94vw">
        <div class="app-dialog__head">
          <div class="app-dialog__title">
            Загрузка в «{{ uploadTarget?.title }}»
          </div>
          <div class="app-dialog__subtitle">
            Фотографии и видео. Лимит одного файла —
            {{ limits?.max_upload_mb ?? 200 }} МБ.
          </div>
        </div>

        <div class="app-dialog__body column q-gutter-md">
          <div
            class="dropzone"
            :class="{
              'dropzone--over': dragOver,
              'dropzone--filled': pickedFiles.length
            }"
            @dragover.prevent="dragOver = true"
            @dragleave.prevent="dragOver = false"
            @drop.prevent="onDrop"
            @click="fileInput?.click()"
          >
            <q-icon name="cloud_upload" size="34px" />
            <div class="dropzone__title">
              Перетащите файлы сюда или нажмите для выбора
            </div>
            <div v-if="pickedFiles.length" class="dropzone__count">
              Выбрано файлов: {{ pickedFiles.length }}
            </div>
          </div>

          <input
            ref="fileInput"
            type="file"
            multiple
            accept="image/*,video/*"
            style="display: none"
            @change="onPick"
          />

          <!-- Предпросмотр до отправки на сервер -->
          <div v-if="pickedFiles.length" class="preview-grid">
            <div
              v-for="(preview, index) of previews"
              :key="preview.name + index"
              class="preview-card"
            >
              <img
                v-if="preview.kind === 'image'"
                :src="preview.url"
                :alt="preview.name"
                class="preview-card__media"
                :style="{ transform: `rotate(${preview.rotation}deg)` }"
              />
              <video
                v-else
                :src="preview.url"
                class="preview-card__media"
                muted
                preload="metadata"
              />

              <button
                v-if="preview.kind === 'image'"
                type="button"
                class="preview-card__rotate"
                aria-label="Повернуть на 90 градусов"
                :title="`Поворот: ${preview.rotation}°`"
                @click.stop="rotatePreview(index)"
              >
                <q-icon name="rotate_right" size="16px" />
              </button>

              <button
                type="button"
                class="preview-card__remove"
                aria-label="Убрать файл"
                @click.stop="removePicked(index)"
              >
                <q-icon name="close" size="16px" />
              </button>

              <div class="preview-card__meta">
                <span class="preview-card__name" :title="preview.name">
                  {{ preview.name }}
                </span>
                <span class="preview-card__size">
                  {{ formatBytes(preview.size) }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div class="app-dialog__foot">
          <span v-if="uploads.isBusy" class="foot-hint">
            В очереди уже есть загрузка — новые файлы встанут после неё.
          </span>
          <q-space />
          <q-btn flat no-caps label="Отмена" @click="uploadDialog = false" />
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="playlist_add_check"
            label="Загрузить"
            :disable="!pickedFiles.length"
            @click="startUpload"
          />
        </div>
      </div>
    </q-dialog>
  </q-page>
</template>

<style scoped>
.admin-page {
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

.admin-hint {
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

/* --- Список альбомов --- */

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
  width: 64px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--surface-soft);
  color: var(--text-faint);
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
  font-weight: 600;
  color: var(--text);
}

.admin-row__meta {
  font-size: 0.78rem;
  color: var(--text-muted);
  margin-top: 2px;
}

.admin-row__desc {
  font-size: 0.82rem;
  color: var(--text-muted);
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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

/* --- Диалог альбома --- */

.switch-row {
  display: flex;
  align-items: center;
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

/* --- Зона загрузки --- */

.dropzone {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 34px 20px;
  border: 2px dashed var(--border-strong);
  border-radius: var(--radius);
  background: var(--surface-soft);
  color: var(--text-muted);
  cursor: pointer;
  text-align: center;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease,
    color 0.16s ease;
}

.dropzone:hover,
.dropzone--over {
  border-color: var(--brand);
  background: var(--brand-soft);
  color: var(--brand-dark);
}

.dropzone--filled {
  padding: 20px;
}

.dropzone__title {
  font-size: 0.88rem;
}

.dropzone__count {
  font-size: 0.8rem;
  font-weight: 600;
}

.preview-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 10px;
  max-height: 34vh;
  overflow-y: auto;
  padding: 2px;
}

.preview-card {
  position: relative;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--surface-soft);
}

.preview-card__media {
  width: 100%;
  height: 92px;
  object-fit: cover;
  display: block;
  background: #14120f;
}

.preview-card__remove {
  position: absolute;
  top: 4px;
  right: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: var(--radius-pill);
  background: rgba(20, 18, 15, 0.72);
  color: #fff;
  cursor: pointer;
}

.preview-card__rotate {
  position: absolute;
  top: 4px;
  left: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: var(--radius-pill);
  background: rgba(20, 18, 15, 0.72);
  color: #fff;
  cursor: pointer;
}

.preview-card__rotate:hover {
  background: var(--brand);
}

.preview-card__remove:hover {
  background: var(--negative);
}

.preview-card__meta {
  padding: 6px 8px;
  font-size: 0.72rem;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.preview-card__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text);
}

.preview-card__size {
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.foot-hint {
  font-size: 0.78rem;
  color: var(--gold-dark);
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
}
</style>
