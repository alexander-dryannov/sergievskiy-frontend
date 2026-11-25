<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useQuasar } from "quasar";
import GalleryLightbox from "@/components/gallery/GalleryLightbox.vue";
import {
  deleteGalleryItem,
  fetchAlbum,
  formatDuration,
  updateGalleryItem
} from "@/services/gallery";
import { pluralize } from "@/utils/text";
import { useMasonryGrid } from "@/utils/masonry";
import { useAuthStore } from "@/stores/auth";
import type { AlbumDetail, GalleryItem } from "@/types/gallery";

const route = useRoute();
const router = useRouter();
const $q = useQuasar();
const auth = useAuthStore();

const album = ref<AlbumDetail | null>(null);
const loading = ref(true);
const error = ref("");

const lightboxIndex = ref(-1);
const editingItem = ref<GalleryItem | null>(null);

/** Быстрый фильтр по типу контента. */
const kindFilter = ref<"all" | "image" | "video">("all");

const canEdit = computed(() => auth.isAdmin);

/** Готовые файлы для публичной сетки: без «в обработке». */
const readyItems = computed(() => {
  if (!album.value) return [];
  return album.value.items.filter(item => item.status === "ready");
});

const imageCount = computed(
  () => readyItems.value.filter(item => item.kind === "image").length
);

const videoCount = computed(
  () => readyItems.value.filter(item => item.kind === "video").length
);

/** Плитки с учётом выбранного фильтра — он же задаёт набор для лайтбокса. */
const visibleItems = computed(() => {
  if (kindFilter.value === "all") return readyItems.value;
  return readyItems.value.filter(item => item.kind === kindFilter.value);
});

const pendingItems = computed(() => {
  if (!album.value) return [];
  return album.value.items.filter(
    item => item.status === "pending" || item.status === "processing"
  );
});

const failedItems = computed(() => {
  if (!album.value) return [];
  return album.value.items.filter(item => item.status === "error");
});

const albumId = computed(() => Number((route.params as { id?: string }).id));

// Сетка «кирпичной кладкой»: пустот между плитками разных пропорций нет.
const { containerRef: mediaGridRef, tileStyle } = useMasonryGrid(() =>
  visibleItems.value.map(item => item.aspect_ratio)
);

async function load() {
  loading.value = true;
  error.value = "";
  try {
    album.value = await fetchAlbum(albumId.value);
  } catch (err) {
    const status = (err as { response?: { status?: number } }).response?.status;
    error.value =
      status === 404
        ? "Альбом не найден или ещё не опубликован."
        : "Не удалось загрузить альбом.";
  } finally {
    loading.value = false;
  }
}

function openLightbox(index: number) {
  lightboxIndex.value = index;
}

/** Смена фильтра меняет состав сетки — лайтбокс нужно закрыть. */
function setKindFilter(value: "all" | "image" | "video") {
  kindFilter.value = value;
  lightboxIndex.value = -1;
}

async function onCaptionSaved(item: GalleryItem, caption: string) {
  try {
    await updateGalleryItem(item.id, { caption });
    if (album.value) {
      const target = album.value.items.find(entry => entry.id === item.id);
      if (target) target.caption = caption;
    }
    $q.notify({ type: "positive", message: "Подпись сохранена" });
  } catch (err) {
    $q.notify({ type: "negative", message: "Не удалось сохранить подпись." });
  }
}

function editCaption(item: GalleryItem) {
  editingItem.value = item;
  $q.dialog({
    title: "Подпись файла",
    message: item.original_name,
    prompt: {
      model: item.caption,
      type: "textarea",
      placeholder: "Например: Крещение Господне, 2026"
    },
    cancel: { flat: true, label: "Отмена", noCaps: true },
    ok: { flat: true, label: "Сохранить", color: "primary", noCaps: true }
  }).onOk((value: string) => onCaptionSaved(item, (value ?? "").trim()));
}

function confirmDelete(item: GalleryItem) {
  $q.dialog({
    title: "Удалить файл из альбома?",
    message: `${item.original_name}. Файл исчезнет из галереи без возможности вернуть.`,
    cancel: { flat: true, label: "Отмена", noCaps: true },
    ok: { flat: true, label: "Удалить", color: "negative", noCaps: true }
  }).onOk(async () => {
    try {
      await deleteGalleryItem(item.id);
      if (album.value) {
        album.value.items = album.value.items.filter(
          entry => entry.id !== item.id
        );
      }
      $q.notify({ type: "positive", message: "Файл удалён" });
    } catch (err) {
      $q.notify({ type: "negative", message: "Не удалось удалить файл." });
    }
  });
}

function goBack() {
  router.push({ path: "/gallery" });
}

onMounted(load);
</script>

<template>
  <q-page class="album-page">
    <div class="page-inner">
      <div class="page-head">
        <q-btn
          flat
          dense
          no-caps
          icon="arrow_back"
          label="Все альбомы"
          @click="goBack"
        />
      </div>

      <div v-if="loading" class="flex flex-center q-pa-xl">
        <q-spinner color="primary" size="2.6em" />
      </div>

      <div v-else-if="error" class="state-card">
        <q-icon name="error_outline" size="32px" class="state-card__icon" />
        <div class="state-card__text">{{ error }}</div>
        <div class="flex gap-2">
          <q-btn
            flat
            no-caps
            color="primary"
            label="Повторить"
            icon="refresh"
            @click="load"
          />
          <q-btn
            flat
            no-caps
            color="primary"
            label="К альбомам"
            @click="goBack"
          />
        </div>
      </div>

      <template v-else-if="album">
        <div class="album-head">
          <h1 class="album-title">{{ album.title }}</h1>
          <p v-if="album.description" class="album-description">
            {{ album.description }}
          </p>
          <div class="album-meta">
            {{ readyItems.length }}
            {{ pluralize(readyItems.length, "файл", "файла", "файлов") }}
          </div>
        </div>

        <!-- Быстрые фильтры по типу контента -->
        <div v-if="readyItems.length" class="album-filters" role="tablist">
          <button
            type="button"
            role="tab"
            class="filter-chip"
            :class="{ 'filter-chip--active': kindFilter === 'all' }"
            :aria-selected="kindFilter === 'all'"
            @click="setKindFilter('all')"
          >
            <q-icon name="apps" size="16px" />
            <span>Все</span>
            <span class="filter-chip__count">{{ readyItems.length }}</span>
          </button>

          <button
            type="button"
            role="tab"
            class="filter-chip"
            :class="{ 'filter-chip--active': kindFilter === 'image' }"
            :aria-selected="kindFilter === 'image'"
            :disabled="!imageCount"
            @click="setKindFilter('image')"
          >
            <q-icon name="image" size="16px" />
            <span>Фото</span>
            <span class="filter-chip__count">{{ imageCount }}</span>
          </button>

          <button
            type="button"
            role="tab"
            class="filter-chip"
            :class="{ 'filter-chip--active': kindFilter === 'video' }"
            :aria-selected="kindFilter === 'video'"
            :disabled="!videoCount"
            @click="setKindFilter('video')"
          >
            <q-icon name="movie" size="16px" />
            <span>Видео</span>
            <span class="filter-chip__count">{{ videoCount }}</span>
          </button>
        </div>

        <!-- Сетка готового контента -->
        <div v-if="visibleItems.length" ref="mediaGridRef" class="media-grid">
          <div
            v-for="(item, index) in visibleItems"
            :key="item.id"
            class="media-tile"
            :class="{ 'media-tile--video': item.kind === 'video' }"
            :style="tileStyle(index)"
            @click="openLightbox(index)"
          >
            <img
              v-if="item.kind === 'image'"
              :src="item.thumbnail_url || item.preview_url"
              :alt="item.caption || item.original_name"
              class="media-tile__image"
              loading="lazy"
            />
            <div v-else class="media-tile__video">
              <img
                v-if="item.poster_url || item.preview_url"
                :src="item.poster_url || item.preview_url"
                :alt="item.caption || item.original_name"
                class="media-tile__image"
                loading="lazy"
              />
              <div v-else class="media-tile__placeholder">
                <q-icon name="movie" size="40px" />
              </div>

              <span class="media-tile__badge">
                <q-icon name="movie" size="13px" />
                Видео
                <span v-if="item.duration" class="media-tile__badge-time">
                  {{ formatDuration(item.duration) }}
                </span>
              </span>

              <div class="media-tile__play">
                <span class="media-tile__play-btn">
                  <q-icon name="play_arrow" size="32px" />
                </span>
              </div>
            </div>

            <div v-if="item.caption" class="media-tile__caption">
              {{ item.caption }}
            </div>

            <!-- Действия администратора поверх плитки -->
            <div v-if="canEdit" class="media-tile__tools" @click.stop>
              <q-btn
                flat
                dense
                round
                size="sm"
                icon="edit"
                aria-label="Подпись"
                @click="editCaption(item)"
              />
              <q-btn
                flat
                dense
                round
                size="sm"
                icon="delete_outline"
                aria-label="Удалить"
                class="media-tile__remove"
                @click="confirmDelete(item)"
              />
            </div>
          </div>
        </div>

        <div
          v-else-if="readyItems.length"
          class="state-card state-card--inline"
        >
          <q-icon name="filter_alt_off" size="28px" class="state-card__icon" />
          <div class="state-card__text">
            {{
              kindFilter === "video"
                ? "В альбоме нет видео."
                : "В альбоме нет фотографий."
            }}
          </div>
        </div>

        <div v-else class="state-card state-card--inline">
          <q-icon name="photo_library" size="28px" class="state-card__icon" />
          <div class="state-card__text">В альбоме пока нет готовых файлов.</div>
        </div>

        <!-- Служебные состояния для администратора -->
        <div
          v-if="canEdit && (pendingItems.length || failedItems.length)"
          class="admin-status"
        >
          <div v-if="pendingItems.length" class="admin-status__row">
            <q-icon name="hourglass_top" size="16px" />
            <span>
              Обрабатывается файлов: {{ pendingItems.length }} — страница
              обновится автоматически.
            </span>
          </div>
          <div
            v-for="item in failedItems"
            :key="item.id"
            class="admin-status__row admin-status__row--error"
          >
            <q-icon name="error_outline" size="16px" />
            <span class="admin-status__name">{{ item.original_name }}</span>
            <span class="admin-status__error">{{ item.error_message }}</span>
            <q-btn
              flat
              dense
              no-caps
              size="sm"
              label="Удалить"
              @click="confirmDelete(item)"
            />
          </div>
        </div>
      </template>
    </div>

    <GalleryLightbox
      v-if="lightboxIndex >= 0"
      :items="visibleItems"
      :index="lightboxIndex"
      @update:index="lightboxIndex = $event"
      @close="lightboxIndex = -1"
    />
  </q-page>
</template>

<style scoped>
.album-page {
  padding: 24px 20px 48px;
}

.page-inner {
  max-width: 1120px;
  margin: 0 auto;
}

.page-head {
  margin-bottom: 8px;
}

.album-head {
  margin-bottom: 22px;
}

.album-title {
  font-size: clamp(1.5rem, 2.6vw, 2rem);
  margin: 0;
}

.album-description {
  margin: 8px 0 0;
  max-width: 720px;
  color: var(--text-muted);
  line-height: 1.6;
}

.album-meta {
  margin-top: 8px;
  font-size: 0.8rem;
  color: var(--text-faint);
}

/* --- Быстрые фильтры --- */

.album-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0 0 16px;
}

.filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--text-muted);
  font: inherit;
  font-size: 0.85rem;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.filter-chip:hover:not(:disabled) {
  border-color: var(--brand-soft);
  color: var(--text);
}

.filter-chip--active {
  background: var(--brand);
  border-color: var(--brand);
  color: #fff;
}

.filter-chip:disabled {
  opacity: 0.45;
  cursor: default;
}

.filter-chip__count {
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  padding: 1px 6px;
  border-radius: var(--radius-pill);
  background: rgba(72, 60, 42, 0.08);
  color: inherit;
}

.filter-chip--active .filter-chip__count {
  background: rgba(255, 255, 255, 0.22);
}

/* --- Адаптивная сетка медиа --- */

.media-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  /* Высоту задаёт «кирпичная кладка»: плитка занимает N строк по 8px. */
  grid-auto-rows: 8px;
  gap: 12px;
}

.media-tile {
  position: relative;
  border-radius: var(--radius);
  overflow: hidden;
  background: var(--surface-soft);
  cursor: pointer;
  transition:
    box-shadow 0.16s ease,
    transform 0.16s ease;
}

.media-tile:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 18px rgba(72, 60, 42, 0.14);
}

/* Видео заметно отличается от фото: акцентная рамка и тёмная подложка. */
.media-tile--video {
  box-shadow:
    0 0 0 2px var(--brand-soft),
    var(--shadow-sm);
}

.media-tile--video:hover {
  box-shadow:
    0 0 0 2px var(--brand),
    0 8px 22px rgba(72, 60, 42, 0.2);
}

.media-tile__badge {
  position: absolute;
  top: 8px;
  left: 8px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border-radius: var(--radius-pill);
  background: rgba(20, 18, 15, 0.72);
  backdrop-filter: blur(4px);
  color: #fff;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.media-tile__image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.media-tile__video {
  position: relative;
  width: 100%;
  height: 100%;
}

.media-tile__placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--text-faint);
}

.media-tile__play {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  background: rgba(20, 18, 15, 0.18);
  transition: background-color 0.16s ease;
}

.media-tile__play-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  padding-left: 3px;
  border-radius: 50%;
  background: rgba(20, 18, 15, 0.55);
  border: 2px solid rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(4px);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
  transition:
    transform 0.16s ease,
    background-color 0.16s ease;
}

.media-tile:hover .media-tile__play {
  background: rgba(20, 18, 15, 0.32);
}

.media-tile:hover .media-tile__play-btn {
  transform: scale(1.06);
  background: var(--brand);
}

.media-tile__badge-time {
  margin-left: 2px;
  padding-left: 7px;
  border-left: 1px solid rgba(255, 255, 255, 0.35);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0;
}

.media-tile__caption {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 18px 12px 9px;
  background: linear-gradient(to top, rgba(30, 28, 24, 0.78), transparent);
  color: #fff;
  font-size: 0.8rem;
  line-height: 1.35;
}

.media-tile__tools {
  position: absolute;
  top: 6px;
  right: 6px;
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: var(--radius-pill);
  background: rgba(255, 255, 255, 0.86);
  opacity: 0;
  transition: opacity 0.16s ease;
}

.media-tile:hover .media-tile__tools {
  opacity: 1;
}

.media-tile__remove {
  color: var(--negative);
}

/* --- Статусы обработки (админ) --- */

.admin-status {
  margin-top: 18px;
  padding: 14px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
}

.admin-status__row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.82rem;
  color: var(--text-muted);
}

.admin-status__row + .admin-status__row {
  margin-top: 8px;
}

.admin-status__row--error {
  color: var(--negative);
}

.admin-status__name {
  font-weight: 500;
}

.admin-status__error {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-muted);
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

.state-card--inline {
  flex-direction: row;
  padding: 20px 24px;
  text-align: left;
}

.state-card__icon {
  color: var(--text-faint);
}

.state-card__text {
  color: var(--text-muted);
  line-height: 1.6;
}

@media (max-width: 600px) {
  .album-page {
    padding: 16px 14px 40px;
  }

  .media-grid {
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  }

  .media-tile__tools {
    opacity: 1;
  }
}
</style>
