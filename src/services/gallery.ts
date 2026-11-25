import api from "@/services/api";
import type {
  AlbumDetail,
  AlbumListItem,
  AlbumPayload,
  GalleryItem,
  ItemStatus,
  KindOption,
  UploadLimits
} from "@/types/gallery";

// --- Чтение: доступно всем ---

export async function fetchAlbums(): Promise<AlbumListItem[]> {
  const { data } = await api.get<AlbumListItem[]>("/gallery/albums/");
  return data;
}

export async function fetchAlbum(id: number): Promise<AlbumDetail> {
  const { data } = await api.get<AlbumDetail>(`/gallery/albums/${id}/`);
  return data;
}

export async function fetchGalleryItem(id: number): Promise<GalleryItem> {
  const { data } = await api.get<GalleryItem>(`/gallery/items/${id}/`);
  return data;
}

export async function fetchKinds(): Promise<KindOption[]> {
  const { data } = await api.get<KindOption[]>("/gallery/albums/kinds/");
  return data;
}

export async function fetchLimits(): Promise<UploadLimits> {
  const { data } = await api.get<UploadLimits>("/gallery/albums/limits/");
  return data;
}

/**
 * Опрос состояний обработки пачкой.
 *
 * Возвращает пустой список при сетевой ошибке: виджет не должен падать,
 * следующий цикл опроса попробует снова.
 */
export async function fetchItemStatuses(ids: number[]): Promise<ItemStatus[]> {
  if (!ids.length) return [];
  try {
    const { data } = await api.get<ItemStatus[]>("/gallery/items/status/", {
      params: { ids: ids.join(",") }
    });
    return data;
  } catch {
    return [];
  }
}

// --- Запись: только администраторы (403 для остальных на сервере) ---

export async function createAlbum(payload: AlbumPayload): Promise<AlbumDetail> {
  const { data } = await api.post<AlbumDetail>("/gallery/albums/", payload);
  return data;
}

export async function updateAlbum(
  id: number,
  patch: Partial<AlbumPayload>
): Promise<AlbumDetail> {
  const { data } = await api.patch<AlbumDetail>(
    `/gallery/albums/${id}/`,
    patch
  );
  return data;
}

export async function deleteAlbum(id: number): Promise<void> {
  await api.delete(`/gallery/albums/${id}/`);
}

export async function updateGalleryItem(
  id: number,
  patch: { caption?: string; ordering?: number; rotation?: number }
): Promise<GalleryItem> {
  const { data } = await api.patch<GalleryItem>(`/gallery/items/${id}/`, patch);
  return data;
}

export async function deleteGalleryItem(id: number): Promise<void> {
  await api.delete(`/gallery/items/${id}/`);
}

/** Упорядочивание файлов альбома перетаскиванием в админке. */
export async function reorderAlbum(
  albumId: number,
  ids: number[]
): Promise<AlbumDetail> {
  const { data } = await api.post<AlbumDetail>(
    `/gallery/albums/${albumId}/reorder/`,
    { ids }
  );
  return data;
}

/** Повторная постановка в очередь необработанных или ошибочных файлов. */
export async function reprocessAlbum(albumId: number): Promise<number[]> {
  const { data } = await api.post<{ queued: number[] }>(
    `/gallery/albums/${albumId}/reprocess/`
  );
  return data.queued;
}

/**
 * Отправка одного файла в альбом с прогрессом.
 *
 * Используется XHR, а не axios: axios на浏览器-сборке отдаёт прогресс только
 * после получения ответа, а нам нужны промежуточные значения при загрузке
 * больших видео.
 */
export function uploadFile(
  albumId: number,
  file: File,
  options: {
    caption?: string;
    rotation?: number;
    onProgress?: (percent: number) => void;
    signal?: AbortSignal;
  } = {}
): Promise<GalleryItem> {
  const form = new FormData();
  form.append("album", String(albumId));
  form.append("file", file, file.name);
  if (options.caption) form.append("caption", options.caption);
  if (options.rotation) form.append("rotation", String(options.rotation));

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/gallery/albums/" + albumId + "/upload/");

    const token = localStorage.getItem("access_token");
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.upload.onprogress = event => {
      if (event.lengthComputable && options.onProgress) {
        options.onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as GalleryItem);
        } catch {
          reject(new Error("Сервер вернул некорректный ответ."));
        }
        return;
      }
      let message = `Не удалось загрузить файл (${xhr.status}).`;
      try {
        const data = JSON.parse(xhr.responseText) as Record<string, unknown>;
        const detail = data.detail;
        if (typeof detail === "string") message = detail;
        else {
          const first = Object.values(data)[0];
          if (Array.isArray(first) && typeof first[0] === "string") {
            message = first[0];
          }
        }
      } catch {
        // Текст ответа не JSON — оставляем сообщение по умолчанию.
      }
      reject(new Error(message));
    };

    xhr.onerror = () => reject(new Error("Соединение с сервером потеряно."));
    xhr.ontimeout = () => reject(new Error("Загрузка прервана по таймауту."));

    if (options.signal) {
      if (options.signal.aborted) {
        reject(new Error("Загрузка отменена."));
        return;
      }
      options.signal.addEventListener("abort", () => {
        xhr.abort();
        reject(new Error("Загрузка отменена."));
      });
    }

    xhr.send(form);
  });
}

export function detectKind(
  file: File,
  limits?: UploadLimits
): "image" | "video" {
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("image/")) return "image";

  const suffix = file.name.includes(".")
    ? file.name.split(".").pop()!.toLowerCase()
    : "";

  if (limits) {
    if (limits.image_extensions.includes(suffix)) return "image";
    if (limits.video_extensions.includes(suffix)) return "video";
  }
  return "image";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  const units = ["КБ", "МБ", "ГБ"];
  let value = bytes / 1024;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[index]}`;
}

export function formatDuration(seconds: number | null): string {
  if (!seconds || seconds < 0) return "";
  const total = Math.round(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}
