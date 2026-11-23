<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useQuasar } from "quasar";
import ScheduleDay from "@/components/ScheduleDay.vue";
import WeekFormDialog from "@/components/schedule/WeekFormDialog.vue";
import DayEditDialog from "@/components/schedule/DayEditDialog.vue";
import { useAuthStore } from "@/stores/auth";
import {
  deleteWeek,
  extractErrorMessage,
  fetchServiceKinds,
  fetchWeek,
  fetchWeeks,
  restoreDay,
  restoreMissingDays,
  todayISO
} from "@/services/schedule";
import {
  addDays,
  dayNumber,
  fromISODate,
  monthGenitive,
  toISODate,
  WEEK_LENGTH_DAYS
} from "@/utils/date";
import type {
  ScheduleDay as ScheduleDayType,
  ServiceKindOption,
  WeekDetail,
  WeekListItem
} from "@/types/schedule";

const $q = useQuasar();
const auth = useAuthStore();

const weeks = ref<WeekListItem[]>([]);
const week = ref<WeekDetail | null>(null);
const loading = ref(true);
const loadingWeek = ref(false);
const error = ref("");

const editMode = ref(false);
const kinds = ref<ServiceKindOption[]>([]);

const weekDialog = ref(false);
const editingWeek = ref<WeekDetail | null>(null);
const presetStart = ref("");

const dayDialog = ref(false);
const editingDay = ref<ScheduleDayType | null>(null);

const canEdit = computed(() => auth.isAdmin);

// --- Отображение пустых дней ---

const HIDE_EMPTY_KEY = "schedule-hide-empty";

const hideEmpty = ref(localStorage.getItem(HIDE_EMPTY_KEY) === "1");

watch(hideEmpty, (value) => {
  localStorage.setItem(HIDE_EMPTY_KEY, value ? "1" : "0");
});

/** День без богослужений, но воскресенья и праздники оставляем видимыми. */
function isEmptyDay(day: ScheduleDayType): boolean {
  return day.services.length === 0 && !day.is_highlighted;
}

const hiddenEmptyCount = computed(() => {
  if (!week.value || !hideEmpty.value) return 0;
  return week.value.days.filter(isEmptyDay).length;
});

const visibleDays = computed(() => {
  if (!week.value) return [];
  return hideEmpty.value
    ? week.value.days.filter((day) => !isEmptyDay(day))
    : week.value.days;
});

const missingDates = computed(() => week.value?.missing_dates ?? []);

const sortedWeeks = computed(() =>
  [...weeks.value].sort((a, b) => a.start_date.localeCompare(b.start_date))
);

const currentIndex = computed(() => {
  if (!week.value) return -1;
  return sortedWeeks.value.findIndex((item) => item.id === week.value?.id);
});

const canPrev = computed(() => currentIndex.value > 0);
const canNext = computed(
  () =>
    currentIndex.value >= 0 &&
    currentIndex.value < sortedWeeks.value.length - 1
);

const todayWeekId = computed(() => {
  const today = todayISO();
  return (
    sortedWeeks.value.find(
      (item) => item.start_date <= today && today <= item.end_date
    )?.id ?? null
  );
});

const weekStatus = computed(() => {
  if (!week.value) return "";
  const today = todayISO();
  if (week.value.end_date < today) return "Прошедшая седмица";
  if (week.value.start_date > today) return "Будущая седмица";
  return "Текущая седмица";
});

/** Понедельник следующей свободной недели — для быстрого создания. */
const nextMonday = computed(() => {
  const last = sortedWeeks.value[sortedWeeks.value.length - 1];
  if (!last) return toISODate(new Date());
  return toISODate(addDays(fromISODate(last.start_date), WEEK_LENGTH_DAYS));
});

function syncWeekIntoList(detail: WeekDetail) {
  const index = weeks.value.findIndex((item) => item.id === detail.id);
  const listItem: WeekListItem = {
    id: detail.id,
    start_date: detail.start_date,
    end_date: detail.end_date,
    title: detail.title,
    date_range_display: detail.date_range_display,
    days_count: detail.days.length,
    is_published: detail.is_published
  };
  if (index >= 0) {
    weeks.value[index] = listItem;
  } else {
    weeks.value.push(listItem);
  }
}

async function selectWeek(id: number) {
  loadingWeek.value = true;
  try {
    week.value = await fetchWeek(id);
  } catch {
    error.value = "Не удалось загрузить расписание этой седмицы.";
  } finally {
    loadingWeek.value = false;
  }
}

async function goPrev() {
  const item = sortedWeeks.value[currentIndex.value - 1];
  if (item) await selectWeek(item.id);
}

async function goNext() {
  const item = sortedWeeks.value[currentIndex.value + 1];
  if (item) await selectWeek(item.id);
}

async function goToday() {
  if (todayWeekId.value) await selectWeek(todayWeekId.value);
}

async function load() {
  loading.value = true;
  error.value = "";
  try {
    weeks.value = await fetchWeeks();

    if (!sortedWeeks.value.length) {
      week.value = null;
      return;
    }

    const today = todayISO();
    const target =
      sortedWeeks.value.find(
        (item) => item.start_date <= today && today <= item.end_date
      ) ??
      sortedWeeks.value.find((item) => item.start_date > today) ??
      sortedWeeks.value[sortedWeeks.value.length - 1];

    if (target) await selectWeek(target.id);
  } catch {
    error.value = "Не удалось загрузить расписание. Проверьте соединение.";
  } finally {
    loading.value = false;
  }
}

async function loadKinds() {
  if (kinds.value.length) return;
  try {
    kinds.value = await fetchServiceKinds();
  } catch {
    kinds.value = [];
  }
}

// --- Действия администратора ---

function openCreateWeek() {
  editingWeek.value = null;
  presetStart.value = nextMonday.value;
  weekDialog.value = true;
}

function openEditWeek() {
  if (!week.value) return;
  editingWeek.value = week.value;
  presetStart.value = week.value.start_date;
  weekDialog.value = true;
}

async function onWeekSaved(saved: WeekDetail) {
  syncWeekIntoList(saved);
  week.value = saved;
  editingWeek.value = null;
}

async function openWeekFromDuplicate(id: number) {
  weekDialog.value = false;
  await selectWeek(id);
}

function confirmDeleteWeek() {
  const target = week.value;
  if (!target) return;

  $q.dialog({
    title: "Удалить седмицу?",
    message: `${target.title || target.date_range_display}. Вместе с ней удалятся все дни и богослужения.`,
    cancel: { flat: true, label: "Отмена", noCaps: true },
    ok: { flat: true, label: "Удалить", color: "negative", noCaps: true }
  }).onOk(async () => {
    try {
      await deleteWeek(target.id);
      weeks.value = weeks.value.filter((item) => item.id !== target.id);
      week.value = null;
      $q.notify({ type: "positive", message: "Седмица удалена" });
      if (sortedWeeks.value.length) {
        const neighbour =
          sortedWeeks.value[currentIndex.value] ??
          sortedWeeks.value[sortedWeeks.value.length - 1];
        if (neighbour) await selectWeek(neighbour.id);
      }
    } catch (err) {
      $q.notify({ type: "negative", message: extractErrorMessage(err) });
    }
  });
}

function openDay(day: ScheduleDayType) {
  if (!canEdit.value) return;
  editingDay.value = day;
  dayDialog.value = true;
}

async function onDaySaved(saved: ScheduleDayType) {
  if (!week.value) return;
  const index = week.value.days.findIndex((item) => item.id === saved.id);
  if (index >= 0) {
    week.value.days[index] = saved;
  }
}

async function onDayDeleted(deleted: ScheduleDayType) {
  if (!week.value) return;
  week.value.days = week.value.days.filter((item) => item.id !== deleted.id);
  if (!week.value.missing_dates.includes(deleted.date)) {
    week.value.missing_dates = [...week.value.missing_dates, deleted.date].sort();
  }
  syncWeekIntoList(week.value);
}

async function onRestoreDay(date: string) {
  if (!week.value) return;
  const weekId = week.value.id;
  try {
    await restoreDay(weekId, date);
    week.value = await fetchWeek(weekId);
    syncWeekIntoList(week.value);
    $q.notify({ type: "positive", message: "День возвращён в расписание" });
  } catch (err) {
    $q.notify({ type: "negative", message: extractErrorMessage(err) });
  }
}

async function onRestoreAllDays() {
  if (!week.value) return;
  const weekId = week.value.id;
  try {
    week.value = await restoreMissingDays(weekId);
    syncWeekIntoList(week.value);
    $q.notify({ type: "positive", message: "Все дни возвращены" });
  } catch (err) {
    $q.notify({ type: "negative", message: extractErrorMessage(err) });
  }
}

watch(canEdit, (allowed) => {
  if (!allowed) editMode.value = false;
});

watch(editMode, (active) => {
  if (active) void loadKinds();
});

onMounted(load);
</script>

<template>
  <q-page class="page">
    <div class="page__inner">
      <div class="page-head">
        <div>
          <div class="eyebrow q-mb-xs">Богослужения</div>
          <h1 class="page-title">Расписание</h1>
        </div>

        <div class="page-head__side">
          <div class="legend">
            <span class="legend__dot"></span>
            <span>воскресенье и праздники</span>
          </div>

          <button
            type="button"
            class="edit-chip"
            :class="{ 'edit-chip--active': hideEmpty }"
            :aria-pressed="hideEmpty"
            @click="hideEmpty = !hideEmpty"
          >
            <q-icon
              :name="hideEmpty ? 'visibility_off' : 'visibility'"
              size="16px"
            />
            {{ hideEmpty ? "Пустые скрыты" : "Скрыть пустые" }}
          </button>

          <button
            v-if="canEdit"
            type="button"
            class="edit-chip"
            :class="{ 'edit-chip--active': editMode }"
            @click="editMode = !editMode"
          >
            <q-icon :name="editMode ? 'check' : 'edit'" size="16px" />
            {{ editMode ? "Готово" : "Редактировать" }}
          </button>
        </div>
      </div>

      <!-- Загрузка -->
      <div v-if="loading" class="flex flex-center q-pa-xl">
        <q-spinner color="primary" size="2.6em" />
      </div>

      <!-- Ошибка -->
      <div v-else-if="error" class="state-card">
        <q-icon name="error_outline" size="32px" class="state-card__icon" />
        <div class="state-card__text">{{ error }}</div>
        <q-btn
          flat
          no-caps
          color="primary"
          label="Повторить"
          icon="refresh"
          @click="load"
        />
      </div>

      <!-- Пусто -->
      <div v-else-if="!weeks.length && !canEdit" class="state-card">
        <q-icon name="event_busy" size="32px" class="state-card__icon" />
        <div class="state-card__text">
          Расписание пока не опубликовано. Загляните позже.
        </div>
      </div>

      <!-- Пусто, но админ может создать -->
      <div v-else-if="!weeks.length" class="state-card">
        <q-icon name="event_available" size="32px" class="state-card__icon" />
        <div class="state-card__text">
          Расписание ещё не заведено. Создайте первую седмицу — дни добавятся
          автоматически.
        </div>
        <q-btn
          unelevated
          no-caps
          color="primary"
          icon="add"
          label="Создать седмицу"
          @click="openCreateWeek"
        />
      </div>

      <template v-else-if="week">
        <!-- Навигация по седмицам -->
        <div class="week-bar">
          <q-btn
            round
            flat
            icon="chevron_left"
            aria-label="Предыдущая седмица"
            :disable="!canPrev"
            @click="goPrev"
          />

          <div class="week-bar__center">
            <div class="week-bar__status">
              {{ weekStatus }}
              <span v-if="!week.is_published" class="draft-mark">
                черновик
              </span>
            </div>
            <div class="week-bar__title">
              {{ week.title || "Седмица" }}
            </div>
            <div class="week-bar__range">{{ week.date_range_display }}</div>
          </div>

          <q-btn
            round
            flat
            icon="chevron_right"
            aria-label="Следующая седмица"
            :disable="!canNext"
            @click="goNext"
          />
        </div>

        <div class="week-actions">
          <q-btn
            flat
            dense
            no-caps
            icon="today"
            label="Текущая седмица"
            :disable="!todayWeekId || todayWeekId === week.id"
            @click="goToday"
          />

          <!-- Инструменты администратора -->
          <div v-if="canEdit && editMode" class="week-tools">
            <q-btn
              flat
              dense
              no-caps
              icon="add"
              label="Седмица"
              @click="openCreateWeek"
            />
            <q-btn
              flat
              dense
              no-caps
              icon="tune"
              label="Параметры"
              @click="openEditWeek"
            />
            <q-btn
              flat
              dense
              no-caps
              icon="delete_outline"
              label="Удалить"
              class="week-tools__danger"
              @click="confirmDeleteWeek"
            />
          </div>

          <span v-else class="faint text-caption">
            Седмиц в расписании: {{ weeks.length }}
          </span>
        </div>

        <!-- Дни -->
        <div v-if="loadingWeek" class="flex flex-center q-pa-xl">
          <q-spinner color="primary" size="2.2em" />
        </div>

        <div v-else class="days">
          <ScheduleDay
            v-for="day in visibleDays"
            :key="day.id"
            :day="day"
            :editable="canEdit && editMode"
            @edit="openDay"
          />

          <div v-if="!visibleDays.length" class="state-card state-card--inline">
            <q-icon name="event_busy" size="28px" class="state-card__icon" />
            <div class="state-card__text">
              В этой седмице нет дней с богослужениями.
            </div>
          </div>
        </div>

        <div
          v-if="hideEmpty && hiddenEmptyCount"
          class="hidden-hint"
        >
          <q-icon name="visibility_off" size="16px" />
          <span>
            Скрыто пустых дней: {{ hiddenEmptyCount }}.
            <button type="button" class="link-btn" @click="hideEmpty = false">
              Показать
            </button>
          </span>
        </div>

        <!-- Удалённые дни -->
        <div v-if="canEdit && editMode && missingDates.length" class="missing-block">
          <div class="missing-block__head">
            <div>
              <div class="missing-block__title">Удалённые дни</div>
              <div class="missing-block__hint">
                Верните день, если удалили его по ошибке
              </div>
            </div>
            <q-btn
              flat
              dense
              no-caps
              color="primary"
              icon="restore"
              label="Вернуть все"
              @click="onRestoreAllDays"
            />
          </div>

          <div class="missing-list">
            <button
              v-for="date in missingDates"
              :key="date"
              type="button"
              class="missing-chip"
              @click="onRestoreDay(date)"
            >
              <q-icon name="add_circle_outline" size="16px" />
              <span>{{ dayNumber(date) }} {{ monthGenitive(date) }}</span>
            </button>
          </div>
        </div>

        <div v-if="week.note" class="week-note">
          <q-icon name="info" size="18px" />
          <span>{{ week.note }}</span>
        </div>

        <div v-if="canEdit && editMode" class="edit-hint">
          <q-icon name="lightbulb" size="18px" />
          <span>
            Нажмите на день, чтобы отметить праздник, указать память святых и
            добавить богослужения.
          </span>
        </div>
      </template>

      <!-- Кнопка создания, если седмицы есть -->
      <div v-if="canEdit && editMode && weeks.length" class="create-bar">
        <q-btn
          unelevated
          no-caps
          color="primary"
          icon="add"
          label="Новая седмица"
          @click="openCreateWeek"
        />
      </div>
    </div>

    <WeekFormDialog
      v-model="weekDialog"
      :week="editingWeek"
      :preset-start="presetStart"
      @saved="onWeekSaved"
      @open="openWeekFromDuplicate"
    />

    <DayEditDialog
      v-model="dayDialog"
      :day="editingDay"
      :kinds="kinds"
      @saved="onDaySaved"
      @deleted="onDayDeleted"
    />
  </q-page>
</template>

<style scoped>
.page {
  padding: 28px 20px 48px;
}

.page__inner {
  max-width: 880px;
  margin: 0 auto;
}

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}

.page-head__side {
  display: flex;
  align-items: center;
  gap: 16px;
  padding-bottom: 2px;
}

.page-title {
  font-size: clamp(1.7rem, 3vw, 2.2rem);
  margin: 0;
}

.legend {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.78rem;
  color: var(--text-muted);
}

.legend__dot {
  width: 10px;
  height: 10px;
  border-radius: var(--radius-pill);
  background: var(--negative);
  flex: none;
}

/* --- Навигация --- */

.week-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 18px;
  background: linear-gradient(
    135deg,
    var(--surface) 0%,
    var(--surface-soft) 100%
  );
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.week-bar__center {
  flex: 1;
  text-align: center;
  min-width: 0;
}

.week-bar__status {
  font-size: 0.68rem;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--gold-dark);
  font-weight: 600;
}

.draft-mark {
  display: inline-block;
  margin-left: 8px;
  padding: 1px 8px;
  border-radius: var(--radius-pill);
  background: var(--bg-soft);
  color: var(--text-faint);
  font-size: 0.62rem;
  letter-spacing: 0.06em;
}

.week-bar__title {
  font-family: var(--font-serif);
  font-size: 1.15rem;
  color: var(--text);
  margin-top: 2px;
}

.week-bar__range {
  font-size: 0.82rem;
  color: var(--text-muted);
  margin-top: 2px;
}

.week-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 10px 4px 16px;
  flex-wrap: wrap;
}

.week-tools {
  display: flex;
  align-items: center;
  gap: 2px;
}

.week-tools__danger {
  color: var(--negative);
}

/* --- Дни --- */

.days {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.week-note {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-top: 16px;
  padding: 14px 18px;
  font-size: 0.88rem;
  line-height: 1.55;
  color: var(--text-muted);
  background: var(--gold-soft);
  border-radius: var(--radius);
}

.edit-hint {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-top: 12px;
  padding: 12px 18px;
  font-size: 0.84rem;
  line-height: 1.5;
  color: var(--brand-dark);
  background: var(--brand-soft);
  border-radius: var(--radius);
}

.create-bar {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}

/* --- Подсказка о скрытых днях --- */

.hidden-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 10px 16px;
  font-size: 0.82rem;
  color: var(--text-muted);
  background: var(--surface-soft);
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius);
}

.link-btn {
  padding: 0;
  border: none;
  background: none;
  color: var(--brand);
  font: inherit;
  font-weight: 500;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.link-btn:hover {
  color: var(--brand-dark);
}

/* --- Удалённые дни --- */

.missing-block {
  margin-top: 16px;
  padding: 16px 18px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.missing-block__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.missing-block__title {
  font-weight: 600;
  color: var(--text);
}

.missing-block__hint {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin-top: 2px;
}

.missing-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.missing-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  color: var(--text-muted);
  font: inherit;
  font-size: 0.84rem;
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    color 0.16s ease,
    background-color 0.16s ease;
}

.missing-chip:hover {
  border-color: var(--brand);
  color: var(--brand-dark);
  background: var(--brand-soft);
}

/* --- Состояния --- */

.state-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 44px 24px;
  text-align: center;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.state-card--inline {
  flex-direction: row;
  align-items: center;
  gap: 10px;
  padding: 18px 22px;
  text-align: left;
}

.state-card--inline .state-card__text {
  max-width: none;
}

.state-card__icon {
  color: var(--text-faint);
}

.state-card__text {
  max-width: 420px;
  color: var(--text-muted);
  line-height: 1.6;
}

@media (max-width: 600px) {
  .page {
    padding: 18px 14px 40px;
  }

  .page-head {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }

  .page-head__side {
    width: 100%;
    justify-content: space-between;
  }

  .week-bar {
    padding: 12px 8px;
  }

  .week-bar__title {
    font-size: 1rem;
  }

  .week-tools {
    width: 100%;
    justify-content: space-between;
  }

  .missing-block__head {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
}
</style>
