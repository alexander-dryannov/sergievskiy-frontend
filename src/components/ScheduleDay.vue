<script setup lang="ts">
import { computed } from "vue";
import type { ScheduleDay } from "@/types/schedule";
import { dayNumber, monthGenitive } from "@/utils/date";
import { todayISO } from "@/services/schedule";

const props = withDefaults(
  defineProps<{ day: ScheduleDay; editable?: boolean }>(),
  { editable: false }
);

const emit = defineEmits<{ edit: [day: ScheduleDay] }>();

const isToday = computed(() => props.day.date === todayISO());

const badgeLabel = computed(() => {
  if (props.day.is_feast) return "Праздник";
  if (props.day.is_sunday) return "Воскресенье";
  return "";
});

function onActivate() {
  if (props.editable) emit("edit", props.day);
}
</script>

<template>
  <div
    class="day"
    :class="{
      'day--highlight': day.is_highlighted,
      'day--editable': editable
    }"
    :tabindex="editable ? 0 : undefined"
    :role="editable ? 'button' : undefined"
    @click="onActivate"
    @keydown.enter="onActivate"
    @keydown.space.prevent="onActivate"
  >
    <div class="day__date">
      <div class="day__number">{{ dayNumber(day.date) }}</div>
      <div class="day__month">{{ monthGenitive(day.date) }}</div>
      <div class="day__weekday">{{ day.weekday_display }}</div>
    </div>

    <div class="day__body">
      <div class="day__head">
        <div class="day__dedication">
          {{ day.dedication || "Богослужебный день" }}
        </div>

        <div class="day__badges">
          <span v-if="isToday" class="badge badge--today">Сегодня</span>
          <span v-if="badgeLabel" class="badge badge--feast">
            {{ badgeLabel }}
          </span>
          <q-icon
            v-if="editable"
            name="edit"
            size="16px"
            class="day__edit-mark"
          />
        </div>
      </div>

      <div v-if="day.services.length" class="day__services">
        <div
          v-for="service in day.services"
          :key="service.id"
          class="service"
          :class="{ 'service--feast': service.is_feast }"
        >
          <span class="service__time">{{ service.time }}</span>
          <span class="service__kind">{{ service.kind_display }}</span>
          <span v-if="service.title" class="service__title">
            {{ service.title }}
          </span>
        </div>
      </div>

      <div v-else class="day__empty">Богослужений нет</div>

      <div v-if="day.note" class="day__note">{{ day.note }}</div>
    </div>
  </div>
</template>

<style scoped>
.day {
  display: grid;
  grid-template-columns: 112px 1fr;
  gap: 20px;
  padding: 18px 22px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.day--highlight {
  background: linear-gradient(
    100deg,
    rgba(180, 103, 106, 0.07) 0%,
    var(--surface) 42%
  );
  border-color: rgba(180, 103, 106, 0.28);
  box-shadow:
    inset 3px 0 0 var(--negative),
    var(--shadow-sm);
}

.day--editable {
  cursor: pointer;
}

.day--editable:hover {
  border-color: var(--brand);
  box-shadow: var(--shadow);
}

.day--editable:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 2px;
}

.day--highlight.day--editable:hover {
  border-color: var(--negative);
}

.day__edit-mark {
  color: var(--text-faint);
} /* --- Дата --- */

.day__date {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding-right: 18px;
  border-right: 1px solid var(--border);
}

.day__number {
  font-family: var(--font-serif);
  font-size: 1.9rem;
  line-height: 1;
  color: var(--text);
}

.day__month {
  font-size: 0.78rem;
  color: var(--text-muted);
  margin-top: 2px;
}

.day__weekday {
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-faint);
  margin-top: 8px;
}

.day--highlight .day__number,
.day--highlight .day__weekday {
  color: var(--negative);
}

/* --- Содержание --- */

.day__body {
  min-width: 0;
}

.day__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.day__dedication {
  font-weight: 500;
  line-height: 1.45;
  color: var(--text);
}

.day__badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  flex: none;
}

.badge {
  display: inline-block;
  padding: 2px 10px;
  border-radius: var(--radius-pill);
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.badge--today {
  background: var(--brand-soft);
  color: var(--brand-dark);
}

.badge--feast {
  background: rgba(180, 103, 106, 0.12);
  color: var(--negative);
}

/* --- Богослужения --- */

.day__services {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.service {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 10px;
}

.service__time {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: var(--brand-dark);
  min-width: 48px;
}

.service__kind {
  color: var(--text);
}

.service--feast .service__time,
.service--feast .service__kind,
.service--feast .service__title {
  color: var(--negative);
}

/* В выделенном дне все службы красные — для обратной совместимости. */
.day--highlight .service__time,
.day--highlight .service__kind,
.day--highlight .service__title {
  color: var(--negative);
}

.service__title {
  font-size: 0.85rem;
  color: var(--text-muted);
}

.day__empty {
  margin-top: 10px;
  font-size: 0.86rem;
  color: var(--text-faint);
}

.day__note {
  margin-top: 10px;
  font-size: 0.85rem;
  line-height: 1.5;
  color: var(--text-muted);
}

/* --- Мобильная версия --- */

@media (max-width: 560px) {
  .day {
    grid-template-columns: 1fr;
    gap: 12px;
    padding: 16px 18px;
  }

  .day__date {
    flex-direction: row;
    align-items: baseline;
    gap: 8px;
    padding-right: 0;
    padding-bottom: 10px;
    border-right: none;
    border-bottom: 1px solid var(--border);
  }

  .day__number {
    font-size: 1.4rem;
  }

  .day__month,
  .day__weekday {
    margin-top: 0;
  }

  .day__head {
    flex-direction: column;
    gap: 8px;
  }
}
</style>
