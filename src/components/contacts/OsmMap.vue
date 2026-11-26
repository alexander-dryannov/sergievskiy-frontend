<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";

/**
 * Карта OpenStreetMap на Leaflet.
 *
 * Точка храма — пульсирующий divIcon: видно издалека и не требует
 * растровых иконок маркера (Vite их не подхватывает без настройки).
 *
 * Тайлы приглушаются CSS-фильтром: светлая тёплая карта в палитре сайта.
 *
 * Контрол атрибуции создаётся свой: у Leaflet 1.9 в дефолтном prefix
 * есть лишний флаг, а нужен только текст об OpenStreetMap.
 */
const props = defineProps<{
  lat: number;
  lng: number;
  zoom: number;
}>();

const el = ref<HTMLDivElement | null>(null);
let map: L.Map | null = null;
let marker: L.Marker | null = null;

function createIcon(): L.DivIcon {
  return L.divIcon({
    className: "osm-marker",
    html: [
      '<span class="osm-marker__pulse"></span>',
      '<span class="osm-marker__pulse osm-marker__pulse--delay"></span>',
      '<span class="osm-marker__dot"></span>'
    ].join(""),
    iconSize: [26, 26],
    iconAnchor: [13, 13]
  });
}

function render() {
  if (!el.value) return;
  const center: L.LatLngExpression = [props.lat, props.lng];

  if (!map) {
    map = L.map(el.value, {
      scrollWheelZoom: false,
      attributionControl: false
    }).setView(center, props.zoom);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      className: "osm-tiles"
    }).addTo(map);
    L.control
      .attribution({ prefix: false })
      .addAttribution(
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      )
      .addTo(map);
    marker = L.marker(center, { icon: createIcon(), keyboard: false }).addTo(
      map
    );
  } else {
    map.setView(center, props.zoom);
    marker?.setLatLng(center);
  }

  // Контейнер мог измениться по ширине после отрисовки — пересчитываем.
  map.invalidateSize();
}

onMounted(render);

watch(
  () => [props.lat, props.lng, props.zoom],
  () => render()
);

onBeforeUnmount(() => {
  map?.remove();
  map = null;
  marker = null;
});
</script>

<template>
  <div ref="el" class="osm-map" />
</template>

<style scoped>
.osm-map {
  width: 100%;
  height: 480px;
  background: var(--bg-soft);
  z-index: 0;
}

/* Светлая тёплая карта в палитре сайта. */
.osm-map :deep(.osm-tiles) {
  filter: grayscale(0.55) brightness(1.08) contrast(0.85) sepia(0.22)
    saturate(1.15);
}

/* --- Пульсирующий маркер --- */

.osm-map :deep(.osm-marker) {
  position: relative;
}

.osm-map :deep(.osm-marker__dot) {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 16px;
  height: 16px;
  margin: -8px 0 0 -8px;
  border-radius: 50%;
  background: var(--brand-dark);
  border: 2px solid #fff;
  box-shadow:
    0 0 0 2px rgba(59, 86, 110, 0.35),
    0 2px 6px rgba(32, 30, 27, 0.3);
}

.osm-map :deep(.osm-marker__pulse) {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 16px;
  height: 16px;
  margin: -8px 0 0 -8px;
  border-radius: 50%;
  background: rgba(76, 110, 139, 0.5);
  animation: osm-marker-pulse 2.4s ease-out infinite;
}

.osm-map :deep(.osm-marker__pulse--delay) {
  animation-delay: 1.2s;
}

@keyframes osm-marker-pulse {
  0% {
    transform: scale(1);
    opacity: 0.75;
  }
  70% {
    opacity: 0;
  }
  100% {
    transform: scale(3.2);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .osm-map :deep(.osm-marker__pulse) {
    animation: none;
    opacity: 0.3;
  }
}

@media (max-width: 700px) {
  .osm-map {
    height: 340px;
  }
}
</style>
