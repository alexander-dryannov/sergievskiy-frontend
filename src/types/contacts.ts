/**
 * Типы модуля «Контакты».
 *
 * Соответствуют сериализатору backend/apps/contacts/serializers.py.
 * Раздел — singleton: одна запись контактов храма.
 */

/** Телефон: чей номер и сам номер. */
export interface ContactPhone {
  kind: string;
  number: string;
}

/** Email: чей адрес и сам адрес. */
export interface ContactEmail {
  kind: string;
  email: string;
}

/** Способ отображения карты. */
export type MapProvider = "" | "yandex" | "osm";

/** Контактная информация храма. */
export interface ContactInfo {
  address: string;
  /** Способ показа карты: пусто — без карты. */
  map_provider: MapProvider;
  /** iframe-код Яндекс.Карты (для map_provider === "yandex"). */
  yandex_map_iframe: string;
  /** Координаты для OpenStreetMap (для map_provider === "osm"). */
  map_lat: number | null;
  map_lng: number | null;
  /** Масштаб карты OpenStreetMap. */
  map_zoom: number;
  phones: ContactPhone[];
  emails: ContactEmail[];
}

/** Payload правки (телефоны и email уходят JSON-строками). */
export interface ContactInfoPayload {
  address: string;
  map_provider?: MapProvider;
  yandex_map_iframe?: string;
  map_lat?: number | null;
  map_lng?: number | null;
  map_zoom?: number;
  phones?: ContactPhone[];
  emails?: ContactEmail[];
}
