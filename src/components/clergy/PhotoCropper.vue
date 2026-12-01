<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";

type Shape = "circle" | "square" | "portrait";

const props = withDefaults(
  defineProps<{
    /** URL изображения для кадрирования */
    src: string;
    /** Высота/ширина кадра в пикселях */
    size?: number;
    /** Форма кадра */
    shape?: Shape;
  }>(),
  {
    size: 260,
    shape: "circle"
  }
);

const emit = defineEmits<{
  /** Кадр подтверждён — отдаём canvas с обрезанным изображением */
  confirm: [canvas: HTMLCanvasElement];
  /** Кадрирование отменено */
  cancel: [];
  /** Пользователь выбрал другую форму кадра */
  "update:shape": [shape: Shape];
}>();

const shapeOptions: { value: Shape; label: string }[] = [
  { value: "circle", label: "Круг" },
  { value: "square", label: "Квадрат" },
  { value: "portrait", label: "Прямоугольник" }
];

const containerRef = ref<HTMLDivElement | null>(null);
const image = ref<HTMLImageElement | null>(null);
const naturalW = ref(0);
const naturalH = ref(0);
const ready = ref(false);

// --- Геометрия кадра ---

const PORTRAIT_RATIO = 0.75; // ширина / высота, как на бэкенде
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

/** zoom — множитель над базовым «покрытием» кадра */
const zoom = ref(1);
const offsetX = ref(0);
const offsetY = ref(0);

const frame = computed(() => {
  const s = props.size;
  if (props.shape === "portrait") {
    return { w: Math.round(s * PORTRAIT_RATIO), h: s };
  }
  return { w: s, h: s };
});

/** Базовый масштаб, при котором изображение ровно покрывает кадр */
const baseScale = computed(() => {
  if (!naturalW.value || !naturalH.value) return 1;
  const { w, h } = frame.value;
  return Math.max(w / naturalW.value, h / naturalH.value);
});

const scale = computed(() => baseScale.value * zoom.value);
const drawnW = computed(() => naturalW.value * scale.value);
const drawnH = computed(() => naturalH.value * scale.value);

const imageStyle = computed(() => ({
  width: `${drawnW.value}px`,
  height: `${drawnH.value}px`,
  transform: `translate(${offsetX.value}px, ${offsetY.value}px)`
}));

// --- Загрузка изображения ---

function load() {
  ready.value = false;
  if (!props.src) {
    image.value = null;
    return;
  }
  const el = new Image();
  el.onload = () => {
    naturalW.value = el.naturalWidth;
    naturalH.value = el.naturalHeight;
    image.value = el;
    zoom.value = 1;
    recenter();
    ready.value = true;
  };
  el.src = props.src;
}

/** Центрирует изображение внутри кадра */
function recenter() {
  const { w, h } = frame.value;
  offsetX.value = (w - drawnW.value) / 2;
  offsetY.value = (h - drawnH.value) / 2;
  clamp();
}

/** Не выпускаем изображение за края кадра: кадр всегда полностью покрыт */
function clamp() {
  const { w, h } = frame.value;
  offsetX.value = Math.min(0, Math.max(w - drawnW.value, offsetX.value));
  offsetY.value = Math.min(0, Math.max(h - drawnH.value, offsetY.value));
}

watch(() => props.src, load);
watch(
  () => props.shape,
  () => {
    zoom.value = 1;
    recenter();
  }
);

// --- Перетаскивание (Pointer Events: мышь и одиночный touch) ---

const dragging = ref(false);
let activePointer: number | null = null;
let startX = 0;
let startY = 0;
let startOffsetX = 0;
let startOffsetY = 0;

function onPointerDown(e: PointerEvent) {
  if (!ready.value) return;
  dragging.value = true;
  activePointer = e.pointerId;
  startX = e.clientX;
  startY = e.clientY;
  startOffsetX = offsetX.value;
  startOffsetY = offsetY.value;
  containerRef.value?.setPointerCapture(e.pointerId);
}

function onPointerMove(e: PointerEvent) {
  if (!dragging.value || e.pointerId !== activePointer) return;
  offsetX.value = startOffsetX + (e.clientX - startX);
  offsetY.value = startOffsetY + (e.clientY - startY);
  clamp();
}

function onPointerUp(e: PointerEvent) {
  if (e.pointerId !== activePointer) return;
  dragging.value = false;
  activePointer = null;
  if (containerRef.value?.hasPointerCapture(e.pointerId)) {
    containerRef.value.releasePointerCapture(e.pointerId);
  }
}

// --- Зум ---

function zoomAround(nextZoom: number, cx: number, cy: number) {
  const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom));
  if (clamped === zoom.value) return;
  const ratio = clamped / zoom.value;
  // Точка под курсором (или центр кадра) остаётся на месте
  offsetX.value = cx - ratio * (cx - offsetX.value);
  offsetY.value = cy - ratio * (cy - offsetY.value);
  zoom.value = clamped;
  clamp();
}

function onWheel(e: WheelEvent) {
  if (!ready.value) return;
  e.preventDefault();
  const rect = containerRef.value?.getBoundingClientRect();
  const cx = rect ? e.clientX - rect.left : frame.value.w / 2;
  const cy = rect ? e.clientY - rect.top : frame.value.h / 2;
  zoomAround(zoom.value * (e.deltaY > 0 ? 0.9 : 1.1), cx, cy);
}

function onZoomInput(value: number | null) {
  if (typeof value !== "number") return;
  zoomAround(value, frame.value.w / 2, frame.value.h / 2);
}

// --- Экспорт кадра ---

function buildCanvas(): HTMLCanvasElement {
  const { w, h } = frame.value;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const el = image.value;
  if (!el) return canvas;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(el, offsetX.value, offsetY.value, drawnW.value, drawnH.value);
  return canvas;
}

function confirm() {
  emit("confirm", buildCanvas());
}

onMounted(load);
</script>

<template>
  <div class="photo-cropper">
    <!-- Выбор формы кадра -->
    <div class="cropper-shapes" role="group" aria-label="Форма кадра">
      <button
        v-for="option in shapeOptions"
        :key="option.value"
        type="button"
        class="cropper-shapes__btn"
        :class="{ 'cropper-shapes__btn--active': shape === option.value }"
        :aria-pressed="shape === option.value"
        :title="option.label"
        @click="emit('update:shape', option.value)"
      >
        <span class="cropper-shapes__icon" :class="`icon--${option.value}`" />
        <span class="cropper-shapes__label">{{ option.label }}</span>
      </button>
    </div>

    <!-- Кадр -->
    <div
      ref="containerRef"
      class="cropper-area"
      :style="{ width: frame.w + 'px', height: frame.h + 'px' }"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @wheel="onWheel"
    >
      <img
        v-if="ready"
        class="cropper-img"
        :src="src"
        alt=""
        draggable="false"
        :style="imageStyle"
      />
      <div v-else class="cropper-placeholder">Загрузка фото…</div>

      <!-- Маска подсвечивает выбранную форму кадра -->
      <div
        class="cropper-mask"
        :class="`cropper-mask--${shape}`"
        aria-hidden="true"
      />
    </div>

    <!-- Масштаб -->
    <div class="cropper-zoom">
      <q-icon name="zoom_out" size="18px" />
      <q-slider
        :model-value="zoom"
        :min="1"
        :max="3"
        :step="0.01"
        color="primary"
        dense
        class="cropper-zoom__slider"
        @update:model-value="onZoomInput"
      />
      <q-icon name="zoom_in" size="18px" />
    </div>

    <div class="cropper-hint">
      Перетащите фото, чтобы выбрать фрагмент. Колесо мыши или ползунок —
      масштаб.
    </div>

    <div class="cropper-actions">
      <q-btn flat no-caps label="Отмена" @click="emit('cancel')" />
      <q-btn
        unelevated
        no-caps
        color="primary"
        icon="check"
        label="Подтвердить"
        :disable="!ready"
        @click="confirm"
      />
    </div>
  </div>
</template>

<style scoped>
.photo-cropper {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

/* --- Выбор формы --- */

.cropper-shapes {
  display: flex;
  gap: 8px;
}

.cropper-shapes__btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text-muted);
  font-size: 0.82rem;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
}

.cropper-shapes__btn:hover {
  background: var(--surface-soft);
}

.cropper-shapes__btn--active {
  border-color: var(--primary);
  color: var(--primary);
  background: var(--surface-soft);
}

.cropper-shapes__icon {
  display: block;
  background: currentColor;
}

.icon--circle {
  width: 18px;
  height: 18px;
  border-radius: 50%;
}

.icon--square {
  width: 18px;
  height: 18px;
  border-radius: 3px;
}

.icon--portrait {
  width: 14px;
  height: 19px;
  border-radius: 3px;
}

/* --- Кадр --- */

.cropper-area {
  position: relative;
  overflow: hidden;
  background: var(--bg-soft);
  border: 1px solid var(--border);
  touch-action: none;
  cursor: grab;
}

.cropper-area:active {
  cursor: grabbing;
}

.cropper-img {
  position: absolute;
  top: 0;
  left: 0;
  max-width: none;
  user-select: none;
  -webkit-user-drag: none;
  pointer-events: none;
}

.cropper-placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-faint);
  font-size: 0.82rem;
}

/* Затемнение вокруг формы кадра */
.cropper-mask {
  position: absolute;
  inset: 0;
  pointer-events: none;
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.35);
}

.cropper-mask--circle {
  border-radius: 50%;
}

.cropper-mask--square,
.cropper-mask--portrait {
  border-radius: 8px;
}

/* --- Масштаб --- */

.cropper-zoom {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  max-width: 280px;
  color: var(--text-muted);
}

.cropper-zoom__slider {
  flex: 1;
}

/* --- Подсказка и действия --- */

.cropper-hint {
  font-size: 0.74rem;
  color: var(--text-faint);
  text-align: center;
  line-height: 1.5;
  max-width: 320px;
}

.cropper-actions {
  display: flex;
  gap: 8px;
}
</style>
