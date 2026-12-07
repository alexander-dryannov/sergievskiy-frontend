/**
 * Типы модуля «Праздники».
 *
 * Соответствуют сериализаторам backend/apps/feasts/serializers.py.
 */

export type FeastKind = "feast" | "saint" | "memorial";
export type FeastImportance = "normal" | "great" | "patronal";
export type FeastImageShape = "horizontal" | "vertical";
export type FeastImagePosition = "left" | "right" | "top";
export type FeastImageStatus = "pending" | "processing" | "ready" | "error";

export interface Feast {
  id: number;
  title: string;
  kind: FeastKind;
  kind_display: string;
  importance: FeastImportance;
  importance_display: string;
  priority: number;
  lead: string;
  body: string;
  start_date: string;
  end_date: string;
  date_range_display: string;
  duration_days: number;
  is_active: boolean;
  image_url: string;
  image_shape: FeastImageShape;
  /** Положение картинки в блоке на главной. */
  image_position: FeastImagePosition;
  /** Положение картинки на странице праздника. */
  page_image_position: FeastImagePosition;
  image_alt: string;
  image_status: FeastImageStatus;
  link_url: string;
  link_label: string;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface FeastPayload {
  title: string;
  kind: FeastKind;
  importance: FeastImportance;
  priority: number;
  lead: string;
  body: string;
  start_date: string;
  end_date: string;
  image_shape: FeastImageShape;
  image_position: FeastImagePosition;
  page_image_position: FeastImagePosition;
  image_alt: string;
  link_url: string;
  link_label: string;
  is_published: boolean;
  /** Удалить текущую картинку (multipart не передаёт null в FileField). */
  remove_image?: boolean;
}

/** Подсказка из уже существующих праздников для повторного использования. */
export interface FeastSuggestion {
  title: string;
  kind: FeastKind;
  kind_display: string;
  importance: FeastImportance;
  importance_display: string;
  lead: string;
  body: string;
  last_start_date: string;
  last_end_date: string;
  duration_days: number;
  suggested_start_date: string;
  suggested_end_date: string;
  /** Окно ±15 дней: дата праздника может сдвигаться (например, Пасха). */
  window_start: string;
  window_end: string;
}
