<script setup lang="ts">
import { computed, ref } from "vue";
import type { HeroImageCrop, HeroImageShape } from "@/types/siteSettings";
import {
  HERO_SHAPES,
  MAX_ZOOM,
  MIN_ZOOM,
  clamp,
  cropFrame,
  cropZoom,
  normalizeCrop
} from "@/utils/heroImage";

const props = defineProps<{
  /** URL изображения (blob или серверный). */
  src: string;
  shape: HeroImageShape;
  crop: HeroImageCrop;
}>();

const emit = defineEmits<{
  "update:crop": [crop: HeroImageCrop];
}>();

/** Превью крупнее боевого размера, но с тем же соотношением сторон. */
const PREVIEW_SCALE = 1.15;

const stage = ref<HTMLDivElement | null>(null);
/** Соотношение сторон загруженной картинки (0 — ещё неизвестно). */
const imageAspect = ref(0);

const geometry = computed(() => HERO_SHAPES[props.shape] ?? HERO_SHAPES.circle);

const stageStyle = computed(() => ({
  width: `${Math.round(geometry.value.width * PREVIEW_SCALE)}px`,
  height: `${Math.round(geometry.value.height * PREVIEW_SCALE)}px`,
  borderRadius: geometry.value.radius
}));

const containerAspect = computed(
  () => geometry.value.width / geometry.value.height
);

const currentCrop = computed(() => normalizeCrop(props.crop));
const zoom = computed(() => cropZoom(currentCrop.value));
const zoomPercent = computed(() => Math.round(zoom.value * 100));

const frame = computed(() =>
  cropFrame(currentCrop.value, imageAspect.value, containerAspect.value)
);

const imgStyle = computed(() => ({
  width: frame.value.width,
  height: frame.value.height,
  transform: frame.value.transform
}));

function emitCrop(patch: Partial<HeroImageCrop>) {
  emit("update:crop", { ...currentCrop.value, ...patch });
}

/** Зум хранится как размер кадра: width = height = 1 / zoom. */
function setZoom(next: number) {
  const value = clamp(next, MIN_ZOOM, MAX_ZOOM);
  emitCrop({ width: 1 / value, height: 1 / value });
}

function onSliderInput(event: Event) {
  setZoom(Number((event.target as HTMLInputElement).value) / 100);
}

function onWheel(event: WheelEvent) {
  event.preventDefault();
  setZoom(zoom.value * (event.deltaY > 0 ? 1.06 : 1 / 1.06));
}

function onImageLoad(event: Event) {
  const img = event.target as HTMLImageElement;
  if (img.naturalWidth > 0 && img.naturalHeight > 0) {
    imageAspect.value = img.naturalWidth / img.naturalHeight;
  }
}

// --- Перетаскивание кадра ---

let dragging = false;
let startX = 0;
let startY = 0;
let startCrop: HeroImageCrop = normalizeCrop(null);

function onPointerDown(event: PointerEvent) {
  if (!props.src) return;
  dragging = true;
  startX = event.clientX;
  startY = event.clientY;
  startCrop = { ...currentCrop.value };
  (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
  event.preventDefault();
}

function onPointerMove(event: PointerEvent) {
  if (!dragging) return;
  const rect = stage.value?.getBoundingClientRect();
  if (!rect || rect.width === 0 || rect.height === 0) return;

  const { maxPanX, maxPanY } = frame.value;
  const dx = event.clientX - startX;
  const dy = event.clientY - startY;

  const next = { ...startCrop };
  // Картинка следует за курсором, поэтому положение кадра меняется
  // в обратную сторону: d(x) = -dx / (2 * maxPan * размер_блока).
  if (maxPanX > 0) {
    next.x = clamp(startCrop.x - dx / (2 * maxPanX * rect.width), 0, 1);
  }
  if (maxPanY > 0) {
    next.y = clamp(startCrop.y - dy / (2 * maxPanY * rect.height), 0, 1);
  }
  emit("update:crop", next);
}

function onPointerUp(event: PointerEvent) {
  dragging = false;
  (event.currentTarget as Element).releasePointerCapture?.(event.pointerId);
}

function reset() {
  emit("update:crop", { x: 0.5, y: 0.5, width: 1, height: 1 });
}
</script>

<template>
  <div class="crop-editor">
    <div
      ref="stage"
      class="crop-stage"
      :class="{ 'crop-stage--draggable': Boolean(src) }"
      :style="stageStyle"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @wheel="onWheel"
    >
      <img
        v-if="src"
        :src="src"
        class="crop-img"
        :style="imgStyle"
        draggable="false"
        alt=""
        @load="onImageLoad"
      />
      <div v-else class="crop-empty">
        <q-icon name="upload_file" size="26px" />
        <span>Нет изображения</span>
      </div>
    </div>

    <div class="crop-controls">
      <label class="crop-size">
        <span class="crop-size__label">Размер</span>
        <input
          class="crop-size__slider"
          type="range"
          :min="MIN_ZOOM * 100"
          :max="MAX_ZOOM * 100"
          step="1"
          :value="zoomPercent"
          :disabled="!src"
          @input="onSliderInput"
        />
        <span class="crop-size__value">{{ zoomPercent }}%</span>
      </label>

      <button type="button" class="crop-reset" :disabled="!src" @click="reset">
        Сбросить
      </button>
    </div>

    <div class="crop-hint">
      Перетащите изображение, чтобы выбрать видимую часть. 100% — картинка ровно
      по границам блока, меньше не бывает.
    </div>
  </div>
</template>

<style scoped>
.crop-editor {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.crop-stage {
  position: relative;
  overflow: hidden;
  background: var(--bg-soft);
  box-shadow: inset 0 0 0 1px var(--border);
  touch-action: none;
  user-select: none;
}

.crop-stage--draggable {
  cursor: grab;
}

.crop-stage--draggable:active {
  cursor: grabbing;
}

.crop-img {
  position: absolute;
  left: 50%;
  top: 50%;
  object-fit: cover;
  object-position: center;
  transform-origin: center center;
  pointer-events: none;
  will-change: transform;
  max-width: none;
}

.crop-empty {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 0.72rem;
  color: var(--text-faint);
}

.crop-controls {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.crop-size {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.78rem;
  color: var(--text-muted);
}

.crop-size__label {
  white-space: nowrap;
}

.crop-size__slider {
  width: 140px;
  accent-color: var(--brand);
  cursor: pointer;
}

.crop-size__slider:disabled {
  cursor: default;
  opacity: 0.5;
}

.crop-size__value {
  min-width: 42px;
  font-variant-numeric: tabular-nums;
  color: var(--text);
}

.crop-reset {
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--text-muted);
  padding: 3px 12px;
  font-size: 0.74rem;
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    color 0.16s ease;
}

.crop-reset:hover:not(:disabled) {
  border-color: var(--brand);
  color: var(--brand-dark);
}

.crop-reset:disabled {
  cursor: default;
  opacity: 0.5;
}

.crop-hint {
  max-width: 340px;
  font-size: 0.74rem;
  line-height: 1.5;
  color: var(--text-faint);
}
</style>
