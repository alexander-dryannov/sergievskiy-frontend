<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number;
    subtitle?: boolean;
    vertical?: boolean;
  }>(),
  { size: 42, subtitle: true, vertical: false }
);
</script>

<template>
  <div
    class="brand-mark"
    :class="{ 'brand-mark--vertical': vertical }"
  >
    <div
      class="brand-mark__badge"
      :style="{ width: `${size}px`, height: `${size}px` }"
    >
      <q-icon name="church" :style="{ fontSize: `${size * 0.5}px` }" />
    </div>

    <div class="brand-mark__text">
      <div class="brand-mark__title">Сергиевский храм</div>
      <div v-if="subtitle" class="brand-mark__subtitle">Приходской сайт</div>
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
}

.brand-mark__text {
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
