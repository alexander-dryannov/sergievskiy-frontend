/**
 * Типы модуля «Галерея».
 *
 * Соответствуют сериализаторам backend/apps/gallery/serializers.py.
 */

export type GalleryItemKind = "image" | "video";

/** Состояние файла на сервере: от постановки в очередь до готовности. */
export type GalleryItemStatus = "pending" | "processing" | "ready" | "error";

export interface GalleryItem {
  id: number;
  album: number;
  kind: GalleryItemKind;
  kind_display: string;
  status: GalleryItemStatus;
  status_display: string;
  original_name: string;
  caption: string;
  ordering: number;

  width: number | null;
  height: number | null;
  /** Отношение сторон — нужно для адаптивной сетки плиток. */
  aspect_ratio: number | null;
  duration: number | null;
  rotation: number;

  thumbnail_url: string;
  image_url: string;
  poster_url: string;
  /** Плейлист HLS: воспроизводится чанками, без скачивания всего файла. */
  hls_url: string;
  video_url: string;
  preview_url: string;

  error_message: string;
  created_at: string;
  updated_at: string;
}

export interface AlbumListItem {
  id: number;
  title: string;
  slug: string;
  description: string;
  is_published: boolean;
  ordering: number;
  cover_url: string;
  cover_ratio: number | null;
  items_count: number;
  created_at: string;
  updated_at: string;
}

export interface AlbumDetail extends AlbumListItem {
  cover: number | null;
  items: GalleryItem[];
  created_by: number | null;
}

export interface AlbumPayload {
  title: string;
  description: string;
  cover: number | null;
  is_published: boolean;
  ordering: number;
}

export interface KindOption {
  value: GalleryItemKind;
  label: string;
}

export interface UploadLimits {
  max_upload_mb: number;
  image_extensions: string[];
  video_extensions: string[];
}

/** Срез состояния для опроса обработки (виджет загрузок). */
export interface ItemStatus {
  id: number;
  status: GalleryItemStatus;
  error_message: string;
}

/**
 * Локальная запись менеджера загрузок.
 *
 * id === null означает, что файл ещё не отправлен и идентификатора на сервере
 * нет — так виджет показывает предпросмотр до начала отправки.
 */
export type UploadState =
  /** Файл добавлен в очередь, ещё не отправляется. */
  | "queued"
  /** Отправка байт на сервер в процессе. */
  | "uploading"
  /** Байты доставлены, сервер ставит файл в очередь обработки. */
  | "processing"
  /** Обработка завершена, файл виден в галерее. */
  | "done"
  /** Ошибка отправки или обработки: очередь при этом продолжается. */
  | "error";

export interface UploadTask {
  /** Локальный идентификатор задачи (uuid), не серверный id файла. */
  uid: string;
  /** Серверный GalleryItem.id — известен после успешной отправки. */
  itemId: number | null;
  albumId: number;
  name: string;
  size: number;
  type: string;
  kind: GalleryItemKind;
  /** ObjectURL для предпросмотра до отправки. */
  previewUrl: string;
  /** Прогресс отправки 0..100 (по байтам через XHR). */
  progress: number;
  state: UploadState;
  error: string;
  rotation: number;
  caption: string;
}
