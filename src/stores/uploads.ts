import { computed, ref } from "vue";
import { defineStore } from "pinia";
import { fetchItemStatuses, uploadFile } from "@/services/gallery";
import type { UploadState, UploadTask } from "@/types/gallery";

/** Сколько файлов отправляем одновременно. */
const CONCURRENT_LIMIT = 3;

/** Как часто опрашиваем сервер о состоянии обработки. */
const POLL_INTERVAL_MS = 2000;

/**
 * Менеджер загрузок галереи.
 *
 * Состояние живёт в Pinia, а не в компоненте: переход между страницами не
 * прерывает отправку, а свёрнутый виджет можно показать в любом месте сайта.
 */
export const useUploadsStore = defineStore("uploads", () => {
  const tasks = ref<UploadTask[]>([]);
  const expanded = ref(false);
  /** Идет ли сейчас хотя бы одна отправка или обработка на сервере. */
  const isBusy = ref(false);

  let limiterCount = 0;
  const waiters: Array<() => void> = [];
  let pollTimer: ReturnType<typeof setTimeout> | null = null;

  const activeCount = computed(
    () =>
      tasks.value.filter(
        task => task.state === "uploading" || task.state === "processing"
      ).length
  );

  const queuedCount = computed(
    () => tasks.value.filter(task => task.state === "queued").length
  );

  const errorCount = computed(
    () => tasks.value.filter(task => task.state === "error").length
  );

  const doneCount = computed(
    () => tasks.value.filter(task => task.state === "done").length
  );

  /** Общий прогресс по всем файлам — для свёрнутого вида виджета. */
  const overallProgress = computed(() => {
    if (!tasks.value.length) return 0;
    const total = tasks.value.reduce((sum, task) => {
      const weight = task.size || 1;
      const done =
        task.state === "done"
          ? 100
          : task.state === "processing"
            ? 95
            : task.state === "error"
              ? task.progress
              : task.progress;
      return sum + (done / 100) * weight;
    }, 0);
    const bytes = tasks.value.reduce((sum, task) => sum + (task.size || 1), 0);
    return Math.min(100, Math.round((total / bytes) * 100));
  });

  const hasFinished = computed(() => tasks.value.length > 0 && !isBusy.value);

  function uid(): string {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  /** Освобождает слот параллельной отправки и будит очередь. */
  function releaseSlot() {
    limiterCount -= 1;
    const next = waiters.shift();
    if (next) next();
  }

  /** Ждёт освобождения слота, если одновременных загрузок уже достаточно. */
  function acquireSlot(): Promise<void> {
    if (limiterCount < CONCURRENT_LIMIT) {
      limiterCount += 1;
      return Promise.resolve();
    }
    return new Promise<void>(resolve => {
      waiters.push(() => {
        limiterCount += 1;
        resolve();
      });
    });
  }

  function setState(task: UploadTask, state: UploadState, error = "") {
    const target = tasks.value.find(item => item.uid === task.uid);
    if (!target) return;
    target.state = state;
    target.error = error;
  }

  function setProgress(task: UploadTask, progress: number) {
    const target = tasks.value.find(item => item.uid === task.uid);
    if (target) target.progress = progress;
  }

  function revokePreview(task: UploadTask) {
    if (task.previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(task.previewUrl);
    }
  }

  // --- Опрос сервера о завершении обработки ---

  /**
   * Файл доставлен на сервер, но ещё конвертируется. Считаем его готовым
   * только когда status стал ready — иначе сетка покажет пустую плитку.
   */
  function schedulePoll() {
    if (pollTimer) return;
    pollTimer = setTimeout(async () => {
      pollTimer = null;

      const pending = tasks.value.filter(
        task => task.state === "processing" && task.itemId !== null
      );
      if (!pending.length) {
        syncBusy();
        return;
      }

      const statuses = await fetchItemStatuses(
        pending.map(task => task.itemId as number)
      );

      for (const status of statuses) {
        const task = pending.find(item => item.itemId === status.id);
        if (!task) continue;

        if (status.status === "ready") {
          setState(task, "done", "");
          setProgress(task, 100);
        } else if (status.status === "error") {
          setState(
            task,
            "error",
            status.error_message || "Сервер не смог обработать файл."
          );
        }
        // pending/processing — ждём дальше.
      }

      syncBusy();
      schedulePoll();
    }, POLL_INTERVAL_MS);
  }

  /** Пересчитывает флаг занятости и останавливает опрос, когда всё кончилось. */
  function syncBusy() {
    const busy = tasks.value.some(
      task =>
        task.state === "queued" ||
        task.state === "uploading" ||
        task.state === "processing"
    );
    isBusy.value = busy;

    if (!busy && pollTimer) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
  }

  // --- Отправка одного файла ---

  async function runTask(task: UploadTask, file: File) {
    await acquireSlot();

    // Пока файл ждал слота, его могли отменить или очистить список.
    const stillExists = tasks.value.some(
      item => item.uid === task.uid && item.state === "queued"
    );
    if (!stillExists) {
      releaseSlot();
      syncBusy();
      return;
    }

    setState(task, "uploading");

    try {
      const created = await uploadFile(task.albumId, file, {
        caption: task.caption,
        rotation: task.rotation,
        onProgress: percent => setProgress(task, Math.min(percent, 95))
      });

      const target = tasks.value.find(item => item.uid === task.uid);
      if (target) target.itemId = created.id;

      if (created.status === "ready") {
        setState(task, "done", "");
        setProgress(task, 100);
      } else if (created.status === "error") {
        setState(task, "error", created.error_message || "Файл не обработан.");
      } else {
        // Отправка завершена, впереди конвертация на сервере.
        setState(task, "processing");
        setProgress(task, 96);
      }
    } catch (error) {
      // Ошибка одного файла не должна останавливать остальные.
      const message =
        error instanceof Error ? error.message : "Не удалось загрузить файл.";
      setState(task, "error", message);
    } finally {
      releaseSlot();
      syncBusy();
      schedulePoll();
    }
  }

  /**
   * Файлы держим вне реактивного состояния: объект File нужен для повторной
   * отправки, а отслеживать его поля Vue не требуется.
   */
  const filesByUid = new Map<string, File>();

  // --- Публичный API ---

  /**
   * Добавляет файлы в очередь и сразу начинает отправку.
   *
   * Возвращает список задач, чтобы страница могла показать предпросмотр
   * до того, как файлы уйдут на сервер.
   */
  function enqueue(
    albumId: number,
    files: Array<File | { file: File; rotation?: number; caption?: string }>,
    meta?: { rotation?: number; caption?: string }
  ): UploadTask[] {
    const created: UploadTask[] = [];

    for (const entry of files) {
      const file = entry instanceof File ? entry : entry.file;
      const rotation =
        entry instanceof File ? (meta?.rotation ?? 0) : (entry.rotation ?? 0);
      const caption =
        entry instanceof File ? (meta?.caption ?? "") : (entry.caption ?? "");

      const task: UploadTask = {
        uid: uid(),
        itemId: null,
        albumId,
        name: file.name,
        size: file.size,
        type: file.type,
        kind: file.type.startsWith("video/") ? "video" : "image",
        previewUrl: URL.createObjectURL(file),
        progress: 0,
        state: "queued",
        error: "",
        rotation,
        caption
      };
      filesByUid.set(task.uid, file);
      tasks.value.push(task);
      created.push(task);
    }

    isBusy.value = true;
    created.forEach(task => {
      void runTask(task, filesByUid.get(task.uid) as File);
    });
    syncBusy();

    return created;
  }

  /** Повторная отправка файла, который завершился ошибкой. */
  function retry(task: UploadTask) {
    const target = tasks.value.find(item => item.uid === task.uid);
    const file = filesByUid.get(task.uid);
    if (!target || !file) return;

    target.state = "queued";
    target.error = "";
    target.progress = 0;
    target.itemId = null;
    isBusy.value = true;

    void runTask(target, file);
    syncBusy();
  }

  /** Отмена ещё не отправленного файла. */
  function cancel(task: UploadTask) {
    const index = tasks.value.findIndex(item => item.uid === task.uid);
    if (index < 0) return;

    const removed = tasks.value[index];
    if (!removed) return;
    tasks.value.splice(index, 1);
    revokePreview(removed);
    filesByUid.delete(removed.uid);
    syncBusy();
  }

  /** Убирает из виджета завершённые и ошибочные записи. */
  function clearFinished() {
    const keep: UploadTask[] = [];
    for (const task of tasks.value) {
      if (task.state === "done" || task.state === "error") {
        revokePreview(task);
        filesByUid.delete(task.uid);
      } else {
        keep.push(task);
      }
    }
    tasks.value = keep;
    syncBusy();
  }

  function clearAll() {
    tasks.value.forEach(task => {
      revokePreview(task);
      filesByUid.delete(task.uid);
    });
    tasks.value = [];
    if (pollTimer) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
    isBusy.value = false;
  }

  /** Применяет серверный статус файла, полученный из запроса альбома. */
  function markItemReady(itemId: number) {
    const task = tasks.value.find(item => item.itemId === itemId);
    if (task && task.state !== "done") {
      setState(task, "done", "");
      setProgress(task, 100);
      syncBusy();
    }
  }

  return {
    tasks,
    expanded,
    isBusy,
    activeCount,
    queuedCount,
    errorCount,
    doneCount,
    overallProgress,
    hasFinished,
    enqueue,
    retry,
    cancel,
    clearFinished,
    clearAll,
    markItemReady,
    CONCURRENT_LIMIT
  };
});
