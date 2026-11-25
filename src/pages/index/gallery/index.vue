<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useQuasar } from "quasar";
import { fetchAlbums } from "@/services/gallery";
import { pluralize } from "@/utils/text";
import { useMasonryGrid } from "@/utils/masonry";
import type { AlbumListItem } from "@/types/gallery";
import { useAuthStore } from "@/stores/auth";

const $q = useQuasar();
const router = useRouter();
const auth = useAuthStore();

const albums = ref<AlbumListItem[]>([]);
const loading = ref(true);
const error = ref("");

// Плитки альбомов тоже разной высоты — раскладываем «кирпичной кладкой».
const { containerRef: albumGridRef, tileStyle } = useMasonryGrid(() =>
  albums.value.map(album => album.cover_ratio)
);

async function load() {
  loading.value = true;
  error.value = "";
  try {
    albums.value = await fetchAlbums();
  } catch (err) {
    error.value = "Не удалось загрузить галерею. Проверьте соединение.";
  } finally {
    loading.value = false;
  }
}

function goToAlbum(album: AlbumListItem) {
  router.push({ path: `/gallery/${album.id}` });
}

onMounted(load);
</script>

<template>
  <q-page class="gallery-page">
    <div class="page-inner">
      <div class="page-head">
        <div>
          <div class="eyebrow">Фото и видео</div>
          <h1 class="page-title">Галерея</h1>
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

      <div v-else-if="!albums.length" class="state-card">
        <q-icon name="photo_library" size="32px" class="state-card__icon" />
        <div class="state-card__text">
          В галерее пока нет материалов. Загляните позже — мы обновляем
          фотографии после каждого богослужения.
        </div>
      </div>

      <div v-else ref="albumGridRef" class="album-grid">
        <div
          v-for="(album, index) in albums"
          :key="album.id"
          class="album-card"
          :style="tileStyle(index)"
          @click="goToAlbum(album)"
        >
          <div
            v-if="album.cover_url"
            class="album-card__cover"
            :style="{ backgroundImage: `url(${album.cover_url})` }"
          />
          <div v-else class="album-card__cover album-card__cover--empty">
            <q-icon name="photo_library" size="36px" />
          </div>

          <div class="album-card__overlay">
            <div class="album-card__title">{{ album.title }}</div>
            <div class="album-card__meta">
              {{ album.items_count }}
              {{ pluralize(album.items_count, "файл", "файла", "файлов") }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </q-page>
</template>

<style scoped>
.gallery-page {
  padding: 28px 20px 48px;
}

.page-inner {
  max-width: 1120px;
  margin: 0 auto;
}

.page-head {
  display: flex;
  align-items: flex-end;
  margin-bottom: 24px;
}

.page-title {
  font-size: clamp(1.7rem, 3vw, 2.2rem);
  margin: 0;
}

/* --- Сетка альбомов --- */

.album-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  /* Высота плиток — по пропорциям обложки, без пустот между рядами. */
  grid-auto-rows: 8px;
  gap: 12px;
}

.album-card {
  position: relative;
  border-radius: var(--radius-lg);
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.16s ease,
    box-shadow 0.16s ease;
  box-shadow: var(--shadow-md);
}

.album-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 8px 24px rgba(72, 60, 42, 0.16);
}

.album-card__cover {
  width: 100%;
  height: 100%;
  background-size: cover;
  background-position: center;
  background-color: var(--surface-soft);
}

.album-card__cover--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-faint);
}

.album-card__overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: 14px;
  background: linear-gradient(
    to top,
    rgba(30, 28, 24, 0.7) 0%,
    transparent 60%
  );
  color: #fff;
}

.album-card__title {
  font-weight: 600;
  font-size: 0.95rem;
  line-height: 1.35;
}

.album-card__meta {
  font-size: 0.78rem;
  color: rgba(255, 255, 255, 0.75);
  margin-top: 2px;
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

@media (max-width: 600px) {
  .gallery-page {
    padding: 18px 14px 40px;
  }

  .album-grid {
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  }
}
</style>
