<script setup lang="ts">
import { useRouter } from "vue-router";

const router = useRouter();
</script>

<template>
  <q-page class="notfound flex flex-center">
    <div class="notfound__inner">
      <div class="notfound__icon">
        <q-icon name="church" size="56px" />
      </div>

      <div class="notfound__code">404</div>
      <h1 class="notfound__title">Страница не найдена</h1>
      <p class="notfound__text">
        Возможно, ссылка устарела или в адресе опечатка.
      </p>

      <q-btn
        unelevated
        no-caps
        color="primary"
        label="На главную"
        icon="home"
        class="q-mt-md"
        @click="router.push('/')"
      />
    </div>
  </q-page>
</template>

<style scoped>
.notfound {
  min-height: 70vh;
  padding: 32px 20px;
}

.notfound__inner {
  max-width: 460px;
  text-align: center;
}

.notfound__icon {
  display: inline-grid;
  place-items: center;
  width: 96px;
  height: 96px;
  border-radius: var(--radius-pill);
  background: linear-gradient(145deg, var(--gold-soft), var(--brand-soft));
  color: var(--brand);
  margin-bottom: 20px;
}

.notfound__code {
  font-family: var(--font-serif);
  font-size: 0.9rem;
  letter-spacing: 0.24em;
  color: var(--gold-dark);
}

.notfound__title {
  font-size: 1.7rem;
  margin: 8px 0 10px;
}

.notfound__text {
  margin: 0;
  color: var(--text-muted);
  line-height: 1.6;
}
</style>
