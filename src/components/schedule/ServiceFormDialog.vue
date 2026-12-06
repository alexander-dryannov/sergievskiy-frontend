<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useQuasar } from "quasar";
import {
  createService,
  extractErrorMessage,
  updateService
} from "@/services/schedule";
import type { ScheduleService, ServiceKindOption } from "@/types/schedule";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    /** День, в который добавляем богослужение. */
    dayId: number;
    /** Богослужение для правки; null — создание. */
    service?: ScheduleService | null;
    kinds: ServiceKindOption[];
  }>(),
  { service: null }
);

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  saved: [service: ScheduleService];
}>();

const $q = useQuasar();

/** Частые начала служб — чтобы не выставлять время по кружку. */
const QUICK_TIMES = ["06:30", "08:00", "09:00", "10:00", "17:00", "18:00"];

const time = ref("09:00");
const timeError = ref("");
const kind = ref("liturgy");
const title = ref("");
const note = ref("");
const isFeast = ref(false);
const saving = ref(false);
const error = ref("");

const isEdit = computed(() => props.service !== null);

const kindOptions = computed(() =>
  props.kinds.length ? props.kinds : [{ value: "liturgy", label: "Литургия" }]
);

const kindLabel = computed(
  () => kindOptions.value.find(item => item.value === kind.value)?.label ?? ""
);

function reset() {
  time.value = props.service?.time ?? "09:00";
  kind.value = props.service?.kind ?? "liturgy";
  title.value = props.service?.title ?? "";
  note.value = props.service?.note ?? "";
  isFeast.value = props.service?.is_feast ?? false;
  timeError.value = "";
  error.value = "";
}

watch(
  () => props.modelValue,
  open => {
    if (open) reset();
  }
);

function close() {
  emit("update:modelValue", false);
}

function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

async function onSubmit() {
  if (!isValidTime(time.value)) {
    timeError.value = "Укажите время в формате ЧЧ:ММ.";
    return;
  }
  timeError.value = "";

  saving.value = true;
  error.value = "";
  try {
    const payload = {
      time: time.value,
      kind: kind.value,
      title: title.value.trim(),
      note: note.value.trim(),
      is_feast: isFeast.value
    };
    const saved = isEdit.value
      ? await updateService(props.service?.id as number, payload)
      : await createService({ ...payload, day: props.dayId });

    $q.notify({ type: "positive", message: "Богослужение сохранено" });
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
    <div class="app-dialog" style="width: 440px; max-width: 94vw">
      <div class="app-dialog__head">
        <div class="app-dialog__title">
          {{ isEdit ? "Правка богослужения" : "Новое богослужение" }}
        </div>
      </div>

      <div class="app-dialog__body column q-gutter-md">
        <q-input
          v-model="time"
          label="Время начала"
          outlined
          dense
          mask="##:##"
          fill-mask
          maxlength="5"
          :error="Boolean(timeError)"
          :error-message="timeError"
        >
          <template #append>
            <q-icon name="schedule" class="cursor-pointer">
              <q-popup-proxy
                cover
                transition-show="scale"
                transition-hide="scale"
              >
                <q-time v-model="time" format24h class="time-picker" />
              </q-popup-proxy>
            </q-icon>
          </template>
        </q-input>

        <div class="quick-times">
          <button
            v-for="quick in QUICK_TIMES"
            :key="quick"
            type="button"
            class="quick-time"
            :class="{ 'quick-time--active': time === quick }"
            @click="time = quick"
          >
            {{ quick }}
          </button>
        </div>

        <q-select
          v-model="kind"
          :options="kindOptions"
          :option-label="'label'"
          :option-value="'value'"
          label="Вид богослужения"
          outlined
          dense
          emit-value
          map-options
        />

        <q-input
          v-model="title"
          label="Уточнение"
          outlined
          dense
          hint="Необязательно: например, «с водосвятным молебном»"
        />

        <q-input
          v-model="note"
          label="Примечание"
          type="textarea"
          outlined
          dense
          autogrow
        />

        <div class="feast-row" :class="{ 'feast-row--on': isFeast }">
          <div class="feast-row__text">
            <div class="feast-row__title">Праздничное богослужение</div>
            <div class="feast-row__hint">
              Выделит это богослужение красным. Например, вечерня накануне
              праздника относится к следующему дню.
            </div>
          </div>
          <q-toggle v-model="isFeast" color="negative" keep-color />
        </div>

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
          :label="isEdit ? 'Сохранить' : 'Добавить'"
          :loading="saving"
          @click="onSubmit"
        />
      </div>
    </div>
  </q-dialog>
</template>

<style scoped>
.time-picker {
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text);
}

.feast-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 14px;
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

.quick-times {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.quick-time {
  padding: 4px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  color: var(--text-muted);
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.quick-time:hover {
  border-color: var(--brand);
  color: var(--brand-dark);
}

.quick-time--active {
  background: var(--brand-soft);
  border-color: var(--brand);
  color: var(--brand-dark);
  font-weight: 600;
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
