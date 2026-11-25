<script setup lang="ts">
import { computed, watch } from "vue";
import { useQuasar } from "quasar";
import { useUploadsStore } from "@/stores/uploads";
import { formatBytes } from "@/services/gallery";
import type { UploadTask } from "@/types/gallery";

const $q = useQuasar();
const uploads = useUploadsStore();

const visible = computed(() => uploads.tasks.length > 0);

// Уведомление о завершении очереди: пользователь может быть на другой странице.
watch(
  () => uploads.isBusy,
  (busy, wasBusy) => {
    if (!wasBusy || busy) return;
    const failed = uploads.errorCount;
    const done = uploads.doneCount;
    if (!failed && !done) return;
    $q.notify({
      type: failed ? "negative" : "positive",
      icon: failed ? "error_outline" : "task_alt",
      message: failed
        ? `Загрузка завершена. Ошибок: ${failed}${done ? `, готово: ${done}` : ""}`
        : `Загрузка завершена: ${done} ${done === 1 ? "файл" : "файлов"}`,
      timeout: 4000
    });
  }
);

const headline = computed(() => {
  if (uploads.isBusy) {
    const active = uploads.activeCount + uploads.queuedCount;
    return `Загружается ${uploads.tasks.length} файл(ов)`;
  }
  if (uploads.errorCount) {
    return `Готово, ошибок: ${uploads.errorCount}`;
  }
  return `Все файлы загружены (${uploads.doneCount})`;
});

const stateLabel: Record<UploadTask["state"], string> = {
  queued: "в очереди",
  uploading: "отправка",
  processing: "обработка на сервере",
  done: "готово",
  error: "ошибка"
};

function stateColor(task: UploadTask): string {
  if (task.state === "error") return "negative";
  if (task.state === "done") return "positive";
  return "primary";
}

/** Повтор и отмена доступны только для ещё не отправленных и ошибочных. */
function canRetry(task: UploadTask): boolean {
  return task.state === "error" && task.itemId === null;
}

function onRetry(task: UploadTask) {
  if (!task.itemId) {
    uploads.retry(task);
    return;
  }
  // Файл уже на сервере — значит, ошибка при обработке: просим переработать.
  $q.notify({
    type: "info",
    message: `${task.name}: файл на сервере, обработкой занимается очередь. Откройте альбом — статус обновится сам.`
  });
}
</script>

<template>
  <transition name="widget">
    <div
      v-if="visible"
      class="upload-widget"
      :class="{ 'upload-widget--busy': uploads.isBusy }"
    >
      <!-- Свёрнутый вид: количество файлов и общий индикатор -->
      <div class="widget-bar">
        <div class="widget-bar__row">
          <button
            type="button"
            class="widget-toggle"
            :aria-expanded="uploads.expanded"
            @click="uploads.expanded = !uploads.expanded"
          >
            <q-icon
              :name="
                uploads.isBusy
                  ? 'sync'
                  : uploads.errorCount
                    ? 'warning'
                    : 'task_alt'
              "
              :class="{ spin: uploads.isBusy }"
              size="18px"
            />
            <span class="widget-text">
              <span class="widget-headline">{{ headline }}</span>
              <span class="widget-progress-num"
                >{{ uploads.overallProgress }}%</span
              >
            </span>
            <q-icon
              :name="uploads.expanded ? 'expand_more' : 'expand_less'"
              size="18px"
            />
          </button>

          <!-- Когда очередь отработала, плашку можно закрыть целиком. -->
          <button
            v-if="!uploads.isBusy"
            type="button"
            class="widget-close"
            aria-label="Закрыть список загрузок"
            title="Закрыть"
            @click="uploads.clearAll()"
          >
            <q-icon name="close" size="16px" />
          </button>
        </div>

        <q-linear-progress
          :value="uploads.overallProgress / 100"
          :color="uploads.errorCount ? 'negative' : 'primary'"
          :indeterminate="uploads.isBusy && uploads.overallProgress === 0"
          rounded
          size="4px"
        />
      </div>

      <!-- Развёрнутый вид: список файлов с индивидуальным прогрессом -->
      <div v-if="uploads.expanded" class="widget-list">
        <div v-for="task in uploads.tasks" :key="task.uid" class="widget-file">
          <div class="widget-file__head">
            <q-icon
              :name="task.kind === 'video' ? 'movie' : 'image'"
              size="14px"
              class="widget-file__kind"
            />
            <span class="widget-file__name" :title="task.name">{{
              task.name
            }}</span>
            <span class="widget-file__size">{{ formatBytes(task.size) }}</span>
          </div>

          <q-linear-progress
            :value="task.progress / 100"
            :color="stateColor(task)"
            rounded
            size="3px"
            class="widget-file__bar"
          />

          <div class="widget-file__foot">
            <span
              :class="`widget-file__state widget-file__state--${task.state}`"
            >
              {{ stateLabel[task.state] }}
            </span>
            <span
              v-if="task.error"
              class="widget-file__error"
              :title="task.error"
            >
              {{ task.error }}
            </span>

            <q-btn
              v-if="canRetry(task)"
              flat
              dense
              size="sm"
              no-caps
              icon="refresh"
              label="Повторить"
              @click="onRetry(task)"
            />
            <q-btn
              v-else-if="task.state === 'queued'"
              flat
              dense
              round
              size="sm"
              icon="close"
              aria-label="Отменить"
              @click="uploads.cancel(task)"
            />
          </div>
        </div>

        <div class="widget-actions">
          <span class="faint text-caption">
            Одновременно: {{ uploads.CONCURRENT_LIMIT }}
          </span>
          <q-btn
            v-if="!uploads.isBusy"
            flat
            dense
            no-caps
            size="sm"
            icon="clear_all"
            label="Скрыть завершённые"
            @click="uploads.clearFinished()"
          />
        </div>
      </div>
    </div>
  </transition>
</template>

<style scoped>
.upload-widget {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 6500;
  width: 320px;
  max-width: calc(100vw - 36px);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: 0 12px 32px rgba(72, 60, 42, 0.18);
  overflow: hidden;
}

.widget-bar__row {
  display: flex;
  align-items: center;
}

.widget-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  padding: 10px 12px;
  border: none;
  background: none;
  color: var(--text);
  font: inherit;
  cursor: pointer;
  text-align: left;
}

.widget-close {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 26px;
  height: 26px;
  margin-right: 8px;
  border: none;
  border-radius: var(--radius-pill);
  background: none;
  color: var(--text-faint);
  cursor: pointer;
}

.widget-close:hover {
  background: var(--surface-soft);
  color: var(--text);
}

.widget-toggle:hover {
  background: var(--surface-soft);
}

.widget-text {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.widget-headline {
  font-size: 0.85rem;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.widget-progress-num {
  font-size: 0.78rem;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.spin {
  animation: rotate 1.1s linear infinite;
}

@keyframes rotate {
  to {
    transform: rotate(360deg);
  }
}

.widget-list {
  max-height: 46vh;
  overflow-y: auto;
  border-top: 1px solid var(--border);
  padding: 8px 12px 10px;
}

.widget-file {
  padding: 8px 0;
  border-bottom: 1px dashed var(--border);
}

.widget-file:last-of-type {
  border-bottom: none;
}

.widget-file__head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
}

.widget-file__kind {
  color: var(--text-faint);
  flex: none;
}

.widget-file__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text);
}

.widget-file__size {
  flex: none;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.widget-file__bar {
  margin: 5px 0;
}

.widget-file__foot {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.72rem;
}

.widget-file__state {
  flex: none;
  color: var(--text-muted);
}

.widget-file__state--error {
  color: var(--negative);
}

.widget-file__state--done {
  color: var(--positive, #4c8b5f);
}

.widget-file__error {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--negative);
}

.widget-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
}

.widget-enter-active,
.widget-leave-active {
  transition:
    transform 0.18s ease,
    opacity 0.18s ease;
}

.widget-enter-from,
.widget-leave-to {
  transform: translateY(12px);
  opacity: 0;
}

@media (max-width: 600px) {
  .upload-widget {
    right: 10px;
    bottom: 10px;
    width: calc(100vw - 20px);
  }
}
</style>
