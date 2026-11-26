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

/** Контактная информация храма. */
export interface ContactInfo {
  address: string;
  /** iframe-код Яндекс.Карты. */
  yandex_map_iframe: string;
  phones: ContactPhone[];
  emails: ContactEmail[];
}

/** Payload правки (телефоны и email уходят JSON-строками). */
export interface ContactInfoPayload {
  address: string;
  yandex_map_iframe: string;
  phones?: ContactPhone[];
  emails?: ContactEmail[];
}
