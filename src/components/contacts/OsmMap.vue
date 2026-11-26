<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";

/**
 * Карта OpenStreetMap на Leaflet.
 *
 * Точка храма рисуется circleMarker — так не нужны растровые иконки
 * маркера и их отдельная настройка под Vite.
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
let marker: L.CircleMarker | null = null;

function render() {
  if (!el.value) return;
  const center: L.LatLngExpression = [props.lat, props.lng];

  if (!map) {
    map = L.map(el.value, {
      scrollWheelZoom: false,
      attributionControl: false
    }).setView(center, props.zoom);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19
    }).addTo(map);
    L.control
      .attribution({ prefix: false })
      .addAttribution(
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      )
      .addTo(map);
    marker = L.circleMarker(center, {
      radius: 8,
      color: "#8a5a2b",
      weight: 2,
      fillColor: "#8a5a2b",
      fillOpacity: 0.9
    }).addTo(map);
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
  height: 360px;
  z-index: 0;
}
</style>
