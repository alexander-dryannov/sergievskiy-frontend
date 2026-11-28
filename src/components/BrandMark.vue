<script setup lang="ts">
import { computed } from "vue";
import { useSiteSettingsStore } from "@/stores/siteSettings";

const props = withDefaults(
  defineProps<{
    size?: number;
    subtitle?: boolean;
    vertical?: boolean;
    /** Локальный заголовок (перебивает настройки сайта). */
    inlineTitle?: string;
    /** Локальный подзаголовок (перебивает настройки сайта). */
    inlineSubtitle?: string;
  }>(),
  { size: 42, subtitle: true, vertical: false }
);

const site = useSiteSettingsStore();

const title = computed(() => props.inlineTitle || site.settings.site_name);
const subtitle = computed(() => {
  if (props.inlineSubtitle) return props.inlineSubtitle;
  return props.subtitle ? site.settings.site_subtitle : "";
});
const icon = computed(() => site.settings.site_icon || "church");
const logoUrl = computed(() => site.settings.site_logo_url);
</script>

<template>
  <div class="brand-mark" :class="{ 'brand-mark--vertical': vertical }">
    <div
      v-if="logoUrl"
      class="brand-mark__badge brand-mark__badge--image"
      :style="{ width: `${size}px`, height: `${size}px` }"
    >
      <img :src="logoUrl" alt="" />
    </div>
    <div
      v-else
      class="brand-mark__badge"
      :style="{ width: `${size}px`, height: `${size}px` }"
    >
      <q-icon :name="icon" :style="{ fontSize: `${size * 0.5}px` }" />
    </div>

    <div class="brand-mark__text">
      <div class="brand-mark__title">{{ title }}</div>
      <div v-if="subtitle" class="brand-mark__subtitle">{{ subtitle }}</div>
    </div>
  </div>
</template>

<style scoped>
.brand-mark {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.brand-mark--vertical {
  flex-direction: column;
  text-align: center;
  gap: 10px;
}

.brand-mark__badge {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  border-radius: var(--radius-pill);
  color: var(--gold-dark);
  background: linear-gradient(
    145deg,
    var(--gold-soft) 0%,
    var(--brand-soft) 100%
  );
  border: 1px solid rgba(194, 168, 120, 0.35);
  overflow: hidden;
}

.brand-mark__badge--image {
  color: transparent;
}

.brand-mark__badge--image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.brand-mark__text {
  flex: 1 1 auto;
  min-width: 0;
}

.brand-mark__title {
  font-family: var(--font-serif);
  font-size: 1.05rem;
  font-weight: 500;
  line-height: 1.2;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.brand-mark__subtitle {
  font-size: 0.7rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-faint);
}
</style>
