<script setup lang="ts">
import type { ClergyMember } from "@/types/clergy";

defineProps<{ member: ClergyMember; active: boolean }>();

defineEmits<{ select: [] }>();
</script>

<template>
  <button
    type="button"
    class="clergy-card"
    :class="{ 'clergy-card--active': active }"
    :aria-pressed="active"
    @click="$emit('select')"
  >
    <!-- Аватар: подгружаем лёгкую миниатюру, а не полное фото -->
    <span
      class="clergy-card__avatar"
      :class="`clergy-card__avatar--${member.photo_shape || 'circle'}`"
    >
      <img
        v-if="member.photo_avatar_url"
        :src="member.photo_avatar_url"
        :alt="member.surname_name"
        loading="lazy"
        decoding="async"
      />
      <q-icon v-else name="person" size="26px" />
    </span>

    <span class="clergy-card__text">
      <span class="clergy-card__rank">{{ member.rank }}</span>
      <span class="clergy-card__name">{{ member.surname_name }}</span>
      <span class="clergy-card__position">{{ member.position }}</span>
    </span>
  </button>
</template>

<style scoped>
.clergy-card {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 14px;
  text-align: left;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow-sm);
  font: inherit;
  color: var(--text);
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease,
    box-shadow 0.16s ease;
}

.clergy-card:hover {
  border-color: var(--border-strong);
  background: var(--surface-soft);
}

/* Активная карточка: выделение рамкой и фоном */
.clergy-card--active {
  border-color: var(--brand);
  background: var(--brand-soft);
  box-shadow: var(--shadow);
}

.clergy-card--active .clergy-card__rank,
.clergy-card--active .clergy-card__position {
  color: var(--brand-dark);
}

.clergy-card__avatar {
  flex: none;
  width: 52px;
  height: 52px;
  border-radius: var(--radius-pill);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, var(--brand-soft), var(--sage-soft));
  color: var(--brand-dark);
  border: 1px solid var(--border);
}

.clergy-card__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* Форма аватара повторяет выбранный кадр фото */
.clergy-card__avatar--square,
.clergy-card__avatar--portrait {
  border-radius: var(--radius);
}

.clergy-card__avatar--portrait {
  width: 40px;
}

.clergy-card__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.clergy-card__rank {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-weight: 600;
  color: var(--gold-dark);
}

.clergy-card__name {
  font-family: var(--font-serif);
  font-size: 1rem;
  line-height: 1.3;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.clergy-card__position {
  font-size: 0.78rem;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
