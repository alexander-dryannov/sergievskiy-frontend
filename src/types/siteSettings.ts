/**
 * Типы модуля «Настройки сайта».
 *
 * Соответствуют сериализатору backend/apps/core/serializers.py.
 * Раздел — singleton: одна запись с текстами шапки и hero-блока.
 */

export type HeroImageShape =
  | "circle"
  | "oval"
  | "oval-vertical"
  | "square"
  | "rectangle"
  | "vertical";

/**
 * Оформление hero-изображения.
 *
 * blend — вписано в дизайн: паспарту, вуаль по краям, приглушённый цвет.
 * plain — исходная картинка в тонкой рамке.
 */
export type HeroImageFit = "blend" | "plain";

/**
 * Кадрирование hero-изображения.
 *
 * x, y — положение кадра внутри «запаса» перетаскивания (0.5 — центр),
 * width — размер кадра, обратный зуму: width = 1 / zoom (1 — по границам).
 */
export interface HeroImageCrop {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SiteSettings {
  /** Шапка сайта */
  site_name: string;
  site_subtitle: string;
  site_icon: string;
  site_logo_url: string;
  /** Hero-блок на главной */
  hero_eyebrow: string;
  hero_title: string;
  hero_text: string;
  hero_icon: string;
  hero_image_url: string;
  hero_image_shape: HeroImageShape;
  hero_image_crop: HeroImageCrop;
  hero_image_fit: HeroImageFit;
  /** Кнопки hero */
  hero_btn1_label: string;
  hero_btn1_icon: string;
  hero_btn1_link: string;
  hero_btn2_label: string;
  hero_btn2_icon: string;
  hero_btn2_link: string;
  /** Флаг «На сайте ведутся работы». */
  maintenance_mode: boolean;
}

/** Payload правки: файлы — File, тексты — строки. */
export interface SiteSettingsPayload {
  site_name?: string;
  site_subtitle?: string;
  site_icon?: string;
  site_logo?: File | null;
  remove_site_logo?: boolean;
  hero_eyebrow?: string;
  hero_title?: string;
  hero_text?: string;
  hero_icon?: string;
  hero_image?: File | null;
  remove_hero_image?: boolean;
  hero_image_shape?: HeroImageShape;
  hero_image_crop?: HeroImageCrop;
  hero_image_fit?: HeroImageFit;
  hero_btn1_label?: string;
  hero_btn1_icon?: string;
  hero_btn1_link?: string;
  hero_btn2_label?: string;
  hero_btn2_icon?: string;
  hero_btn2_link?: string;
  maintenance_mode?: boolean;
}
