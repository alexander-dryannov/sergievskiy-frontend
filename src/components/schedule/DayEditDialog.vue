<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useQuasar } from "quasar";
import ServiceFormDialog from "@/components/schedule/ServiceFormDialog.vue";
import {
  deleteDay,
  deleteService,
  extractErrorMessage,
  fetchDay,
  updateDay
} from "@/services/schedule";
import { formatDayMonth } from "@/utils/date";
import type {
  ScheduleDay,
  ScheduleService,
  ServiceKindOption
} from "@/types/schedule";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    day?: ScheduleDay | null;
    kinds: ServiceKindOption[];
  }>(),
  { day: null }
);

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  saved: [day: ScheduleDay];
  deleted: [day: ScheduleDay];
}>();

const $q = useQuasar();

const dedication = ref("");
const isFeast = ref(false);
const note = ref("");
const saving = ref(false);
const error = ref("");

const local = ref<ScheduleDay | null>(null);

/** Снимок сохранённых значений — с ним сравниваем, чтобы не ложно считать форму изменённой. */
const baseline = ref({ dedication: "", isFeast: false, note: "" });

const serviceDialog = ref(false);
const editingService = ref<ScheduleService | null>(null);

const current = computed(() => props.day ?? null);
const isSunday = computed(() => current.value?.is_sunday ?? false);

const dirty = computed(
  () =>
    dedication.value !== baseline.value.dedication ||
    isFeast.value !== baseline.value.isFeast ||
    note.value !== baseline.value.note
);

function rememberBaseline() {
  baseline.value = {
    dedication: dedication.value,
    isFeast: isFeast.value,
    note: note.value
  };
}

function sync() {
  const source = current.value;
  dedication.value = source?.dedication ?? "";
  isFeast.value = source?.is_feast ?? false;
  note.value = source?.note ?? "";
  local.value = source;
  error.value = "";
  rememberBaseline();
}

watch(
  () => [props.modelValue, props.day?.id] as const,
  ([open]) => {
    if (open) sync();
  }
);

function close() {
  emit("update:modelValue", false);
}

function askDiscard() {
  if (!dirty.value) {
    close();
    return;
  }
  $q.dialog({
    title: "Есть несохранённые правки",
    message: "Закрыть без сохранения?",
    cancel: { flat: true, label: "Остаться", noCaps: true },
    ok: { flat: true, label: "Закрыть", color: "negative", noCaps: true },
    persistent: false
  }).onOk(close);
}

async function onSave() {
  const source = current.value;
  if (!source) return;

  saving.value = true;
  error.value = "";
  try {
    const saved = await updateDay(source.id, {
      dedication: dedication.value.trim(),
      is_feast: isFeast.value,
      note: note.value.trim()
    });
    // Приводим поля к тому, что вернул бэкенд, и фиксируем базовое состояние:
    // иначе после сохранения форма всё ещё считается изменённой.
    dedication.value = saved.dedication ?? "";
    isFeast.value = saved.is_feast ?? false;
    note.value = saved.note ?? "";
    local.value = saved;
    rememberBaseline();
    $q.notify({ type: "positive", message: "День сохранён" });
    emit("saved", saved);
  } catch (err) {
    error.value = extractErrorMessage(err);
  } finally {
    saving.value = false;
  }
}

/** Услуги сохраняются сразу — перечитываем день, чтобы список был точным. */
async function refreshDay(id: number) {
  try {
    const fresh = await fetchDay(id);
    local.value = fresh;
    emit("saved", fresh);
  } catch (err) {
    $q.notify({ type: "negative", message: extractErrorMessage(err) });
  }
}

function openNewService() {
  editingService.value = null;
  serviceDialog.value = true;
}

function openEditService(service: ScheduleService) {
  editingService.value = service;
  serviceDialog.value = true;
}

async function onServiceSaved(service: ScheduleService) {
  // Порядок в списке задаёт бэкенд (по времени), поэтому просто перечитываем.
  await refreshDay(service.day);
}

function confirmDelete(service: ScheduleService) {
  const label = `${service.time} ${service.kind_display}`.trim();
  $q.dialog({
    title: "Удалить богослужение?",
    message: label,
    cancel: { flat: true, label: "Отмена", noCaps: true },
    ok: { flat: true, label: "Удалить", color: "negative", noCaps: true }
  }).onOk(async () => {
    const dayId = service.day;
    try {
      await deleteService(service.id);
      $q.notify({ type: "positive", message: "Богослужение удалено" });
      if (dayId) await refreshDay(dayId);
    } catch (err) {
      $q.notify({ type: "negative", message: extractErrorMessage(err) });
    }
  });
}

function confirmDeleteDay() {
  const source = current.value;
  if (!source) return;

  $q.dialog({
    title: "Удалить день из расписания?",
    message:
      `${source.weekday_display}, ${formatDayMonth(source.date)}. ` +
      "День исчезнет из седмицы вместе с богослужениями. Вернуть его можно будет в блоке «Удалённые дни».",
    cancel: { flat: true, label: "Отмена", noCaps: true },
    ok: { flat: true, label: "Удалить день", color: "negative", noCaps: true }
  }).onOk(async () => {
    try {
      await deleteDay(source.id);
      $q.notify({ type: "positive", message: "День удалён из расписания" });
      emit("deleted", source);
      close();
    } catch (err) {
      $q.notify({ type: "negative", message: extractErrorMessage(err) });
    }
  });
}
</script>

<template>
  <q-dialog :model-value="modelValue" @update:model-value="askDiscard">
    <div class="app-dialog" style="width: 560px; max-width: 94vw">
      <div class="app-dialog__head">
        <div class="head-row">
          <div>
            <div class="app-dialog__title">
              {{ current?.weekday_display ?? "День" }}
            </div>
            <div class="app-dialog__subtitle">
              {{ current ? formatDayMonth(current.date) : "" }}
              <template v-if="current?.dedication">
                · {{ current.dedication }}
              </template>
            </div>
          </div>

          <q-btn
            flat
            dense
            round
            icon="close"
            aria-label="Закрыть"
            @click="askDiscard"
          />
        </div>
      </div>

      <div class="app-dialog__body column q-gutter-md">
        <!-- Быстрый флаг праздника -->
        <div class="feast-row" :class="{ 'feast-row--on': isFeast }">
          <div class="feast-row__text">
            <div class="feast-row__title">Праздничный день</div>
            <div class="feast-row__hint">
              {{
                isSunday
                  ? "Воскресенье выделяется красным автоматически"
                  : "День подсветится красным в расписании"
              }}
            </div>
          </div>
          <q-toggle v-model="isFeast" color="negative" keep-color />
        </div>

        <q-input
          v-model="dedication"
          label="Кому служба / память"
          outlined
          dense
          hint="Например: Неделя 25-я по Пятидесятнице"
        />

        <q-input
          v-model="note"
          label="Примечание дня"
          type="textarea"
          outlined
          dense
          autogrow
        />

        <!-- Богослужения -->
        <div class="services-block">
          <div class="services-block__head">
            <span class="services-block__title">Богослужения</span>
            <q-btn
              flat
              dense
              no-caps
              color="primary"
              icon="add"
              label="Добавить"
              class="services-block__add"
              @click="openNewService"
            />
          </div>

          <div v-if="!local?.services.length" class="services-empty">
            Богослужений нет — день пустой.
          </div>

          <div v-else class="services-list">
            <div
              v-for="service in local?.services"
              :key="service.id"
              class="service-row"
              :class="{ 'service-row--feast': service.is_feast }"
            >
              <span class="service-row__time">{{ service.time }}</span>
              <div class="service-row__body">
                <div class="service-row__kind">{{ service.kind_display }}</div>
                <div v-if="service.title" class="service-row__title">
                  {{ service.title }}
                </div>
              </div>
              <q-btn
                flat
                dense
                round
                size="sm"
                icon="edit"
                aria-label="Изменить"
                @click="openEditService(service)"
              />
              <q-btn
                flat
                dense
                round
                size="sm"
                icon="delete_outline"
                aria-label="Удалить"
                class="service-row__remove"
                @click="confirmDelete(service)"
              />
            </div>
          </div>
        </div>

        <div v-if="error" class="form-error">
          <q-icon name="error_outline" size="18px" />
          <span>{{ error }}</span>
        </div>
      </div>

      <div class="app-dialog__foot">
        <q-btn
          flat
          no-caps
          icon="delete_outline"
          label="Удалить день"
          class="day-delete"
          @click="confirmDeleteDay"
        />
        <q-space />
        <q-btn flat no-caps label="Закрыть" @click="askDiscard" />
        <q-btn
          unelevated
          no-caps
          color="primary"
          label="Сохранить день"
          :loading="saving"
          :disable="!dirty"
          @click="onSave"
        />
      </div>
    </div>

    <ServiceFormDialog
      v-if="current"
      v-model="serviceDialog"
      :day-id="current.id"
      :service="editingService"
      :kinds="kinds"
      @saved="onServiceSaved"
    />
  </q-dialog>
</template>

<style scoped>
.head-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

/* --- Флаг праздника --- */

.feast-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface-soft);
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease;
}

.feast-row--on {
  background: rgba(180, 103, 106, 0.08);
  border-color: rgba(180, 103, 106, 0.3);
}

.feast-row__text {
  flex: 1;
  min-width: 0;
}

.feast-row__title {
  font-weight: 500;
  color: var(--text);
}

.feast-row__hint {
  font-size: 0.78rem;
  color: var(--text-muted);
  margin-top: 2px;
}

/* --- Услуги --- */

.services-block {
  border-top: 1px solid var(--border);
  padding-top: 16px;
}

.services-block__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.services-block__title {
  font-weight: 600;
  color: var(--text);
}

.services-empty {
  padding: 14px 16px;
  font-size: 0.85rem;
  color: var(--text-faint);
  background: var(--surface-soft);
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius-sm);
}

.services-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.service-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
}

.service-row__time {
  flex: none;
  width: 52px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--brand-dark);
}

.service-row__body {
  flex: 1;
  min-width: 0;
}

.service-row__kind {
  color: var(--text);
  line-height: 1.35;
}

.service-row__title {
  font-size: 0.8rem;
  color: var(--text-muted);
}

.service-row__remove {
  color: var(--text-faint);
}

.service-row__remove:hover {
  color: var(--negative);
}

.service-row--feast {
  border-color: rgba(180, 103, 106, 0.3);
  background: rgba(180, 103, 106, 0.04);
}

.service-row--feast .service-row__time,
.service-row--feast .service-row__kind {
  color: var(--negative);
}

.foot-hint {
  font-size: 0.8rem;
  color: var(--gold-dark);
}

.day-delete {
  color: var(--negative);
}

.form-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 0.85rem;
  line-height: 1.5;
  color: var(--negative);
}
</style>
