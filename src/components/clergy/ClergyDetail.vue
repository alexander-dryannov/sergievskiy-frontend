<script setup lang="ts">
import { computed } from "vue";
import { formatDayMonth, monthGenitive, parseISODate } from "@/utils/date";
import type { ClergyMember } from "@/types/clergy";

const props = defineProps<{ member: ClergyMember }>();

/**
 * Дата «25 ноября 2026» из YYYY-MM-DD.
 * Разбираем вручную: new Date(iso) читает полночь по UTC и в западных
 * часовых поясах сдвигает день назад.
 */
function formatDateOnly(iso: string): string {
  if (!iso) return "";
  const { year, day } = parseISODate(iso);
  return `${day} ${monthGenitive(iso)} ${year}`;
}

/** День тезоименитства повторяется каждый год — выводим без года. */
const nameDayLabel = computed(() => {
  const iso = props.member.personal?.name_day ?? "";
  return iso ? formatDayMonth(iso) : "";
});
const birthDateLabel = computed(() =>
  formatDateOnly(props.member.personal?.birth_date ?? "")
);

// --- 3.1 Пустые поля не выводятся: блок скрыт вместе с заголовком ---

const hasPlace = computed(
  () =>
    Boolean(props.member.deanery) ||
    Boolean(props.member.current_position) ||
    Boolean(props.member.full_address)
);

const hasSecularEducation = computed(
  () =>
    Boolean(props.member.secular_education_level) ||
    props.member.secular_education.length > 0
);

const hasOrdinations = computed(
  () =>
    Boolean(props.member.deacon_ordination) ||
    Boolean(props.member.priest_ordination)
);

const hasPersonal = computed(
  () => Boolean(nameDayLabel.value) || Boolean(birthDateLabel.value)
);
</script>

<template>
  <article class="clergy-detail">
    <!-- Шапка: базовые поля (фото, сан, ФИО, должность) --- обязательны -->
    <header class="clergy-detail__head">
      <div
        class="clergy-detail__photo"
        :class="`clergy-detail__photo--${member.photo_shape || 'circle'}`"
      >
        <img
          v-if="member.photo_url"
          :src="member.photo_url"
          :alt="member.full_name"
          loading="lazy"
          decoding="async"
        />
        <q-icon v-else name="person" size="56px" />
      </div>

      <div class="clergy-detail__title">
        <div class="eyebrow">{{ member.rank }}</div>
        <h2 class="clergy-detail__name">{{ member.full_name }}</h2>
        <div class="clergy-detail__position">{{ member.position }}</div>
      </div>
    </header>

    <!-- Роли и должности -->
    <section v-if="member.roles.length" class="detail-block">
      <h3 class="detail-block__title">Роли и должности</h3>
      <ul class="role-list">
        <li v-for="(role, index) in member.roles" :key="index">{{ role }}</li>
      </ul>
    </section>

    <!-- Благочиние и текущее место -->
    <section v-if="hasPlace" class="detail-block">
      <h3 class="detail-block__title">Благочиние и текущее место</h3>
      <dl class="kv-list">
        <template v-if="member.deanery">
          <dt>Благочинный округ</dt>
          <dd>{{ member.deanery }}</dd>
        </template>
        <template v-if="member.current_position">
          <dt>Текущая должность</dt>
          <dd>{{ member.current_position }}</dd>
        </template>
        <template v-if="member.full_address">
          <dt>Адрес</dt>
          <dd>{{ member.full_address }}</dd>
        </template>
      </dl>
    </section>

    <!-- Биография -->
    <section v-if="member.biography" class="detail-block">
      <h3 class="detail-block__title">Биография</h3>
      <div class="prose">{{ member.biography }}</div>
    </section>

    <!-- Светское образование -->
    <section v-if="hasSecularEducation" class="detail-block">
      <h3 class="detail-block__title">Светское образование</h3>
      <p v-if="member.secular_education_level" class="education-level">
        {{ member.secular_education_level }}
      </p>
      <ol v-if="member.secular_education.length" class="education-list">
        <li v-for="(entry, index) in member.secular_education" :key="index">
          <span v-if="entry.year" class="education-list__year">{{
            entry.year
          }}</span>
          <span class="education-list__text">
            {{ entry.institution }}
            <template v-if="entry.specialty"> — {{ entry.specialty }}</template>
          </span>
        </li>
      </ol>
    </section>

    <!-- Духовное образование -->
    <section v-if="member.spiritual_education.length" class="detail-block">
      <h3 class="detail-block__title">Духовное образование</h3>
      <ol class="education-list">
        <li v-for="(entry, index) in member.spiritual_education" :key="index">
          <span v-if="entry.year" class="education-list__year">{{
            entry.year
          }}</span>
          <span class="education-list__text">
            {{ entry.institution }}
            <template v-if="entry.specialty"> — {{ entry.specialty }}</template>
          </span>
        </li>
      </ol>
    </section>

    <!-- Хиротонии -->
    <section v-if="hasOrdinations" class="detail-block">
      <h3 class="detail-block__title">Хиротонии</h3>
      <div class="ordination-grid">
        <div v-if="member.deacon_ordination" class="ordination">
          <div class="ordination__kind">Диаконская</div>
          <div v-if="member.deacon_ordination.date" class="ordination__row">
            <span class="ordination__label">Дата</span>
            <span>{{ formatDateOnly(member.deacon_ordination.date) }}</span>
          </div>
          <div v-if="member.deacon_ordination.bishop" class="ordination__row">
            <span class="ordination__label">Епископ</span>
            <span>{{ member.deacon_ordination.bishop }}</span>
          </div>
          <div v-if="member.deacon_ordination.temple" class="ordination__row">
            <span class="ordination__label">Место</span>
            <span>{{ member.deacon_ordination.temple }}</span>
          </div>
        </div>

        <div v-if="member.priest_ordination" class="ordination">
          <div class="ordination__kind">Иерейская</div>
          <div v-if="member.priest_ordination.date" class="ordination__row">
            <span class="ordination__label">Дата</span>
            <span>{{ formatDateOnly(member.priest_ordination.date) }}</span>
          </div>
          <div v-if="member.priest_ordination.bishop" class="ordination__row">
            <span class="ordination__label">Епископ</span>
            <span>{{ member.priest_ordination.bishop }}</span>
          </div>
          <div v-if="member.priest_ordination.temple" class="ordination__row">
            <span class="ordination__label">Место</span>
            <span>{{ member.priest_ordination.temple }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Личные данные -->
    <section v-if="hasPersonal" class="detail-block">
      <h3 class="detail-block__title">Личные данные</h3>
      <dl class="kv-list">
        <template v-if="nameDayLabel">
          <dt>День тезоименитства</dt>
          <dd>{{ nameDayLabel }}</dd>
        </template>
        <template v-if="birthDateLabel">
          <dt>Дата рождения</dt>
          <dd>{{ birthDateLabel }}</dd>
        </template>
      </dl>
    </section>

    <!-- Награды -->
    <section v-if="member.awards.length" class="detail-block">
      <h3 class="detail-block__title">Награды</h3>
      <ul class="award-list">
        <li v-for="(award, index) in member.awards" :key="index">
          <span v-if="award.year" class="award-list__year">{{
            award.year
          }}</span>
          <span>{{ award.title }}</span>
        </li>
      </ul>
    </section>
  </article>
</template>

<style scoped>
.clergy-detail {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

/* --- Шапка --- */

.clergy-detail__head {
  display: flex;
  align-items: center;
  gap: 20px;
}

.clergy-detail__photo {
  flex: none;
  width: 120px;
  height: 120px;
  border-radius: var(--radius-pill);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, var(--brand-soft), var(--sage-soft));
  color: var(--brand-dark);
  border: 2px solid var(--border);
  box-shadow: var(--shadow-sm);
}

.clergy-detail__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.clergy-detail__photo--square {
  border-radius: var(--radius);
}

.clergy-detail__photo--portrait {
  width: 90px;
  height: 120px;
  border-radius: var(--radius);
}

.clergy-detail__name {
  margin: 4px 0 2px;
  font-size: clamp(1.3rem, 2.4vw, 1.7rem);
  line-height: 1.25;
}

.clergy-detail__position {
  font-size: 0.95rem;
  color: var(--text-muted);
}

/* --- Блоки --- */

.detail-block {
  padding-top: 18px;
  border-top: 1px solid var(--border);
}

.detail-block__title {
  margin: 0 0 10px;
  font-size: 1.05rem;
  color: var(--text);
  letter-spacing: 0;
}

/* --- Списки «ключ — значение» --- */

.kv-list {
  margin: 0;
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 6px 18px;
  font-size: 0.92rem;
}

.kv-list dt {
  color: var(--text-muted);
}

.kv-list dd {
  margin: 0;
  color: var(--text);
}

/* --- Роли --- */

.role-list {
  margin: 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.92rem;
  line-height: 1.55;
  color: var(--text);
}

.role-list li::marker {
  color: var(--gold-dark);
}

/* --- Биография --- */

.prose {
  font-size: 0.95rem;
  line-height: 1.7;
  color: var(--text);
  white-space: pre-line;
}

/* --- Образование --- */

.education-level {
  margin: 0 0 10px;
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--gold-dark);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.education-list {
  margin: 0;
  padding-left: 22px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 0.92rem;
  line-height: 1.55;
}

.education-list li::marker {
  color: var(--gold-dark);
}

.education-list__year {
  display: inline-block;
  min-width: 64px;
  margin-right: 8px;
  font-weight: 600;
  color: var(--brand-dark);
}

.education-list__text {
  color: var(--text);
}

/* --- Хиротонии --- */

.ordination-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 14px;
}

.ordination {
  padding: 14px 16px;
  background: var(--surface-soft);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.ordination__kind {
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  font-weight: 600;
  color: var(--gold-dark);
  margin-bottom: 8px;
}

.ordination__row {
  display: flex;
  gap: 10px;
  font-size: 0.88rem;
  line-height: 1.5;
  padding: 2px 0;
}

.ordination__label {
  flex: none;
  width: 76px;
  color: var(--text-muted);
}

/* --- Награды --- */

.award-list {
  margin: 0;
  padding-left: 20px;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 0.92rem;
  line-height: 1.55;
}

.award-list li {
  display: flex;
  gap: 10px;
  align-items: baseline;
}

.award-list li::before {
  content: "";
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: var(--radius-pill);
  background: var(--gold);
  transform: translateY(-1px);
}

.award-list__year {
  flex: none;
  min-width: 44px;
  font-weight: 600;
  color: var(--brand-dark);
}

@media (max-width: 600px) {
  .clergy-detail__head {
    gap: 14px;
  }

  .clergy-detail__photo {
    width: 88px;
    height: 88px;
  }

  .clergy-detail__photo--portrait {
    width: 66px;
    height: 88px;
  }

  .kv-list {
    grid-template-columns: 1fr;
    gap: 2px;
  }

  .kv-list dd {
    margin-bottom: 8px;
  }
}
</style>
