<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useQuasar } from "quasar";
import type { GalleryItem } from "@/types/gallery";
import { formatDuration } from "@/services/gallery";

const props = defineProps<{
  items: GalleryItem[];
  index: number;
}>();

const emit = defineEmits<{
  "update:index": [value: number];
  close: [];
}>();

const $q = useQuasar();

const videoRef = ref<HTMLVideoElement | null>(null);
const hlsInstance = ref<unknown>(null);

const current = computed<GalleryItem | null>(
  () => props.items[props.index] ?? null
);

const canPrev = computed(() => props.index > 0);
const canNext = computed(() => props.index < props.items.length - 1);

/**
 * HLS-плеер подключается лениво: библиотека нужна только для видео,
 * и в Safari нативное воспроизведение m3u8 работает без неё.
 */
async function attachSource(item: GalleryItem) {
  const element = videoRef.value;
  if (!element) return;

  detachHls();

  // hls.js первым: canPlayType("application/vnd.apple.mpegurl") отвечает
  // «maybe» и в Chrome на Linux, где нативного HLS на самом деле нет.
  if (item.hls_url) {
    try {
      const { default: Hls } = await import("hls.js");
      if (Hls.isSupported()) {
        const hls = new Hls({ enableWorker: true });
        hls.loadSource(item.hls_url);
        hls.attachMedia(element);
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            $q.notify({
              type: "negative",
              message: "Не удалось воспроизвести видео."
            });
            hls.destroy();
          }
        });
        hlsInstance.value = hls;
        return;
      }
    } catch {
      // Библиотека не загрузилась — пробуем нативный HLS.
    }

    // Нативный HLS (Safari, iOS) — без дополнительных зависимостей.
    if (element.canPlayType("application/vnd.apple.mpegurl")) {
      element.src = item.hls_url;
      return;
    }
  }

  // Fallback: прогрессивный WebM (поддерживается всеми современными браузерами).
  element.src = item.video_url || item.hls_url || "";
}

function detachHls() {
  const hls = hlsInstance.value as { destroy: () => void } | null;
  if (hls) {
    hls.destroy();
    hlsInstance.value = null;
  }
  const element = videoRef.value;
  if (element) {
    element.pause();
    element.removeAttribute("src");
    element.load();
  }
}

function show(index: number) {
  if (index < 0 || index >= props.items.length) return;
  emit("update:index", index);
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") emit("close");
  else if (event.key === "ArrowLeft") show(props.index - 1);
  else if (event.key === "ArrowRight") show(props.index + 1);
}

// immediate + flush: "post" — lightbox монтируется сразу с нужным index,
// поэтому ждать изменения props.index нельзя, а <video> уже должен быть в DOM.
watch(
  [() => props.index, videoRef],
  () => {
    if (current.value?.kind === "video") {
      void attachSource(current.value);
    } else {
      detachHls();
    }
  },
  { immediate: true, flush: "post" }
);

onBeforeUnmount(detachHls);
</script>

<template>
  <q-dialog
    :model-value="current !== null"
    maximized
    transition-show="fade"
    transition-hide="fade"
    @update:model-value="(value: boolean) => !value && emit('close')"
  >
    <div class="lightbox" @keydown="onKeydown" tabindex="-1" ref="dialogRef">
      <div class="lightbox__top">
        <div class="lightbox__info">
          <div v-if="current?.caption" class="lightbox__caption">
            {{ current.caption }}
          </div>
          <div class="lightbox__counter">
            {{ props.index + 1 }} / {{ props.items.length }}
            <span v-if="current?.kind === 'video' && current.duration">
              · {{ formatDuration(current.duration) }}
            </span>
          </div>
        </div>

        <q-btn
          flat
          round
          icon="close"
          aria-label="Закрыть"
          @click="emit('close')"
        />
      </div>

      <button
        v-if="canPrev"
        type="button"
        class="lightbox__nav lightbox__nav--prev"
        aria-label="Предыдущее"
        @click="show(props.index - 1)"
      >
        <q-icon name="chevron_left" size="40px" />
      </button>

      <div class="lightbox__stage">
        <img
          v-if="current && current.kind === 'image'"
          :src="current.image_url || current.thumbnail_url"
          :alt="current.caption || current.original_name"
          class="lightbox__image"
        />

        <video
          v-else-if="current && current.kind === 'video'"
          ref="videoRef"
          class="lightbox__video"
          controls
          playsinline
          :poster="current.poster_url || undefined"
        />

        <div v-else class="lightbox__empty">
          <q-icon name="broken_image" size="48px" />
          <div>Файл недоступен</div>
        </div>
      </div>

      <button
        v-if="canNext"
        type="button"
        class="lightbox__nav lightbox__nav--next"
        aria-label="Следующее"
        @click="show(props.index + 1)"
      >
        <q-icon name="chevron_right" size="40px" />
      </button>
    </div>
  </q-dialog>
</template>

<style scoped>
.lightbox {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background: rgba(20, 18, 15, 0.96);
  outline: none;
}

.lightbox__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  color: #fff;
}

.lightbox__info {
  min-width: 0;
}

.lightbox__caption {
  font-size: 0.92rem;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lightbox__counter {
  font-size: 0.76rem;
  color: rgba(255, 255, 255, 0.65);
  margin-top: 2px;
}

.lightbox__stage {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 8px;
  min-height: 0;
}

.lightbox__image,
.lightbox__video {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: var(--radius-sm);
}

.lightbox__video {
  width: min(100%, 1100px);
  background: #000;
}

.lightbox__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: rgba(255, 255, 255, 0.6);
}

.lightbox__nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 88px;
  border: none;
  background: rgba(255, 255, 255, 0.06);
  color: #fff;
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.lightbox__nav:hover {
  background: rgba(255, 255, 255, 0.16);
}

.lightbox__nav--prev {
  left: 8px;
  border-radius: 0 var(--radius) var(--radius) 0;
}

.lightbox__nav--next {
  right: 8px;
  border-radius: var(--radius) 0 0 var(--radius);
}

@media (max-width: 600px) {
  .lightbox__nav {
    width: 40px;
    height: 64px;
  }
}
</style>
