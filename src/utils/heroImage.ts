import type { HeroImageCrop, HeroImageShape } from "@/types/siteSettings";

/**
 * Геометрия форм hero-изображения.
 *
 * Одна и та же таблица используется в админке (превью) и на главной,
 * чтобы кадрирование совпадало пиксель в пиксель.
 */
export interface HeroShapeGeometry {
  width: number;
  height: number;
  radius: string;
}

export const HERO_SHAPES: Record<HeroImageShape, HeroShapeGeometry> = {
  circle: { width: 190, height: 190, radius: "50%" },
  oval: { width: 200, height: 150, radius: "50%" },
  "oval-vertical": { width: 150, height: 200, radius: "50%" },
  square: { width: 180, height: 180, radius: "18px" },
  rectangle: { width: 200, height: 150, radius: "18px" },
  vertical: { width: 150, height: 200, radius: "18px" }
};

/** Кадр по умолчанию: без зума, по центру. */
export const DEFAULT_CROP: HeroImageCrop = {
  x: 0.5,
  y: 0.5,
  width: 1,
  height: 1
};

/** Минимальный зум: изображение ровно по границам блока. */
export const MIN_ZOOM = 1;
/** Максимальный зум: 400%. */
export const MAX_ZOOM = 4;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Приводит произвольный кроп с сервера к валидному виду. */
export function normalizeCrop(
  crop: HeroImageCrop | null | undefined
): HeroImageCrop {
  if (!crop || typeof crop.width !== "number") return { ...DEFAULT_CROP };
  return {
    x: typeof crop.x === "number" ? crop.x : 0.5,
    y: typeof crop.y === "number" ? crop.y : 0.5,
    width: crop.width,
    height: typeof crop.height === "number" ? crop.height : 1
  };
}

/**
 * Зум хранится как размер кадра: width = 1 / zoom.
 * Так старые записи (width = 1) означают «без увеличения».
 */
export function cropZoom(crop: HeroImageCrop | null | undefined): number {
  const normalized = normalizeCrop(crop);
  return clamp(1 / Math.max(normalized.width, 0.05), MIN_ZOOM, MAX_ZOOM);
}

export interface CropFrame {
  /** Размер картинки в % от размеров контейнера (уже с учётом cover и зума). */
  width: string;
  height: string;
  /** CSS transform: центрирование + сдвиг кадра. */
  transform: string;
  /** Есть ли запас для перетаскивания по осям. */
  canPanX: boolean;
  canPanY: boolean;
  /** Предел сдвига в долях ширины/высоты контейнера. */
  maxPanX: number;
  maxPanY: number;
}

/**
 * Считает геометрию кадра.
 *
 * object-fit: cover вписывает картинку по большей стороне; чтобы
 * панорамирование работало, размеры картинки задаются явно в процентах
 * от контейнера, а сдвиг выражается в процентах от самой картинки.
 * x/y — положение внутри запаса: 0.5 — центр, 0 и 1 — края.
 */
export function cropFrame(
  crop: HeroImageCrop | null | undefined,
  imageAspect: number,
  containerAspect: number
): CropFrame {
  const normalized = normalizeCrop(crop);
  const zoom = cropZoom(normalized);
  const aspect = imageAspect > 0 ? imageAspect : containerAspect;

  // Во сколько раз cover-вписанная картинка больше контейнера по каждой оси.
  const extraWidth = Math.max(1, aspect / containerAspect);
  const extraHeight = Math.max(1, containerAspect / aspect);

  const imgWidthRatio = zoom * extraWidth;
  const imgHeightRatio = zoom * extraHeight;

  // Сдвиг картинки противоположен положению кадра: чтобы показать низ
  // (y = 1), картинку нужно поднять вверх.
  const panXPct = (0.5 - normalized.x) * (1 - 1 / imgWidthRatio) * 100;
  const panYPct = (0.5 - normalized.y) * (1 - 1 / imgHeightRatio) * 100;

  return {
    width: `${imgWidthRatio * 100}%`,
    height: `${imgHeightRatio * 100}%`,
    transform: `translate(-50%, -50%) translate(${panXPct}%, ${panYPct}%)`,
    canPanX: imgWidthRatio > 1.001,
    canPanY: imgHeightRatio > 1.001,
    maxPanX: (imgWidthRatio - 1) / 2,
    maxPanY: (imgHeightRatio - 1) / 2
  };
}
