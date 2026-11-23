<script setup lang="ts">
import { useRouter } from "vue-router";

withDefaults(
  defineProps<{
    icon: string;
    title: string;
    text: string;
  }>(),
  {}
);

const router = useRouter();
</script>

<template>
  <q-page class="page">
    <div class="page__inner">
      <div class="placeholder">
        <div class="placeholder__icon">
          <q-icon :name="icon" size="40px" />
        </div>

        <div class="eyebrow q-mb-xs">Раздел в разработке</div>
        <h1 class="placeholder__title">{{ title }}</h1>
        <p class="placeholder__text">{{ text }}</p>

        <div class="placeholder__actions">
          <q-btn
            unelevated
            no-caps
            color="primary"
            label="На главную"
            icon="home"
            @click="router.push('/')"
          />
          <q-btn
            flat
            no-caps
            label="Новости"
            icon-right="arrow_forward"
            @click="router.push('/news')"
          />
        </div>
      </div>
    </div>
  </q-page>
</template>

<style scoped>
.page {
  padding: 28px 20px 48px;
}

.page__inner {
  max-width: 720px;
  margin: 0 auto;
}

.placeholder {
  padding: 48px 40px;
  text-align: center;
  border-radius: var(--radius-xl);
  border: 1px solid var(--border);
  background:
    radial-gradient(
      110% 130% at 50% 0%,
      rgba(194, 168, 120, 0.16) 0%,
      rgba(194, 168, 120, 0) 60%
    ),
    linear-gradient(135deg, var(--surface) 0%, var(--surface-soft) 100%);
  box-shadow: var(--shadow-sm);
}

.placeholder__icon {
  display: inline-grid;
  place-items: center;
  width: 84px;
  height: 84px;
  margin-bottom: 20px;
  border-radius: var(--radius-pill);
  background: linear-gradient(145deg, var(--gold-soft), var(--brand-soft));
  color: var(--brand);
}

.placeholder__title {
  font-size: clamp(1.6rem, 3vw, 2.1rem);
  margin: 6px 0 12px;
}

.placeholder__text {
  max-width: 460px;
  margin: 0 auto;
  color: var(--text-muted);
  line-height: 1.65;
}

.placeholder__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 26px;
}

@media (max-width: 600px) {
  .page {
    padding: 18px 14px 40px;
  }

  .placeholder {
    padding: 32px 22px;
  }
}
</style>
