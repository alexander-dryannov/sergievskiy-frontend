<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useQuasar } from "quasar";
import {
  createWeek,
  extractErrorMessage,
  fetchWeekByDate,
  updateWeek
} from "@/services/schedule";
import type { WeekDetail } from "@/types/schedule";
import {
  addDays,
  formatRange,
  fromISODate,
  mondayOf,
  toISODate,
  WEEK_LENGTH_DAYS
} from "@/utils/date";

const props = withDefaults(
  defineProps<{
    /** Открыт ли диалог (v-model). */
    modelValue: boolean;
    /** Седмица для правки; null — создание новой. */
    week?: WeekDetail | null;
    /** Дата понедельника по умолчанию при создании. */
    presetStart?: string;
  }>(),
  { week: null, presetStart: "" }
);

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  saved: [week: WeekDetail];
  /** Найден дубликат — предложили открыть существующую седмицу. */
  open: [id: number];
}>();

const $q = useQuasar();

// q-date по умолчанию работает со строкой и маской, а не с Date —
// иначе заголовок календаря остаётся пустым.
const picked = ref("");
const title = ref("");
const note = ref("");
const isPublished = ref(true);
const saving = ref(false);
const error = ref("");

/** Существующая седмица на выбранную неделю (для подсказки о дубликате). */
const existing = ref<WeekDetail | null>(null);
const checking = ref(false);

const isEdit = computed(() => props.week !== null);

const startISO = computed(() =>
  picked.value ? toISODate(mondayOf(fromISODate(picked.value))) : ""
);
const endISO = computed(() =>
  startISO.value
    ? toISODate(addDays(fromISODate(startISO.value), WEEK_LENGTH_DAYS - 1))
    : ""
);
const rangeLabel = computed(() =>
  startISO.value && endISO.value
    ? formatRange(startISO.value, endISO.value)
    : "Выберите любую дату недели"
);

const isDuplicate = computed(
  () => existing.value !== null && existing.value.id !== props.week?.id
);

function reset() {
  const source = props.week?.start_date || props.presetStart;
  picked.value = source || toISODate(mondayOf(new Date()));
  title.value = props.week?.title ?? "";
  note.value = props.week?.note ?? "";
  isPublished.value = props.week?.is_published ?? true;
  error.value = "";
  existing.value = null;
}

async function checkExisting() {
  if (isEdit.value) return;
  checking.value = true;
  try {
    existing.value = await fetchWeekByDate(startISO.value);
  } catch {
    existing.value = null;
  } finally {
    checking.value = false;
  }
}

watch(
  () => props.modelValue,
  open => {
    if (open) {
      reset();
      void checkExisting();
    }
  }
);

watch(startISO, () => void checkExisting());

function close() {
  emit("update:modelValue", false);
}

async function onSubmit() {
  saving.value = true;
  error.value = "";
  try {
    const payload = {
      title: title.value.trim(),
      note: note.value.trim(),
      is_published: isPublished.value
    };
    const saved = isEdit.value
      ? await updateWeek(props.week?.id as number, {
          ...payload,
          start_date: startISO.value
        })
      : await createWeek({ ...payload, start_date: startISO.value });

    $q.notify({
      type: "positive",
      message: isEdit.value
        ? "Седмица обновлена"
        : "Седмица создана, дни заполнены"
    });
    emit("saved", saved);
    close();
  } catch (err) {
    error.value = extractErrorMessage(err);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <q-dialog :model-value="modelValue" @update:model-value="close">
    <div class="app-dialog" style="width: 460px; max-width: 94vw">
      <div class="app-dialog__head">
        <div class="app-dialog__title">
          {{ isEdit ? "Параметры седмицы" : "Новая седмица" }}
        </div>
        <div class="app-dialog__subtitle">
          {{ rangeLabel }}
          <template v-if="!isEdit"> · дни создадутся автоматически</template>
        </div>
      </div>

      <div class="app-dialog__body column q-gutter-md">
        <q-date
          v-model="picked"
          mask="YYYY-MM-DD"
          :first-day-of-week="1"
          flat
          class="week-picker self-center"
        />

        <div v-if="isDuplicate && existing" class="dup-hint">
          <q-icon name="warning_amber" size="18px" />
          <div class="dup-hint__text">
            На эту неделю уже есть седмица — «{{
              existing.title || existing.date_range_display
            }}».
          </div>
          <q-btn
            flat
            dense
            no-caps
            color="primary"
            label="Открыть"
            @click="existing && emit('open', existing.id)"
          />
        </div>

        <q-input
          v-model="title"
          label="Название седмицы"
          outlined
          dense
          hint="Например: Седмица 25-я по Пятидесятнице"
          lazy-rules
        />

        <q-input
          v-model="note"
          label="Примечание к седмице"
          type="textarea"
          outlined
          dense
          autogrow
        />

        <q-toggle
          v-model="isPublished"
          label="Опубликована — видна всем"
          color="primary"
        />

        <div v-if="error" class="form-error">
          <q-icon name="error_outline" size="18px" />
          <span>{{ error }}</span>
        </div>
      </div>

      <div class="app-dialog__foot">
        <q-btn flat no-caps label="Отмена" @click="close" />
        <q-btn
          unelevated
          no-caps
          color="primary"
          :label="isEdit ? 'Сохранить' : 'Создать седмицу'"
          :loading="saving"
          :disable="isDuplicate"
          @click="onSubmit"
        />
      </div>
    </div>
  </q-dialog>
</template>

<style scoped>
.week-picker {
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface-soft);
  font-family: var(--font-sans);
}

.dup-hint {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  background: var(--gold-soft);
  color: var(--text-muted);
  font-size: 0.85rem;
}

.dup-hint__text {
  flex: 1;
  min-width: 0;
  line-height: 1.45;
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
