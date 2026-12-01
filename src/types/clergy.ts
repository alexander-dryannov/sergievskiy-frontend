/**
 * Типы модуля «Духовенство».
 *
 * Соответствуют сериализатору backend/apps/clergy/serializers.py.
 * Список и детальная панель получают один и тот же профиль,
 * поэтому переключение карточек не требует запросов к API.
 */

/** Запись учебного заведения: Год — Учебное заведение — Специальность. */
export interface EducationEntry {
  year: string;
  institution: string;
  specialty: string;
}

/** Награда: Год — Название. */
export interface AwardEntry {
  year: string;
  title: string;
}

/** Хиротония: дата, имя епископа, место (храм). */
export interface Ordination {
  date: string;
  bishop: string;
  temple: string;
}

/** Личные данные: тезоименитство и дата рождения (YYYY-MM-DD или ''). */
export interface PersonalInfo {
  name_day: string;
  birth_date: string;
}

/** Форма кадра фото: круг, квадрат или вертикальный прямоугольник. */
export type PhotoShape = "circle" | "square" | "portrait";

/** Полный профиль священнослужителя. */
export interface ClergyMember {
  id: number;
  rank: string;
  last_name: string;
  first_name: string;
  patronymic: string;
  position: string;
  /** Имя Отчество Фамилия. */
  full_name: string;
  /** Фамилия Имя — для карточки списка. */
  surname_name: string;
  photo_url: string;
  photo_avatar_url: string;
  photo_shape: PhotoShape;
  roles: string[];
  deanery: string;
  current_position: string;
  /** Части адреса — нужны форме правки. */
  temple: string;
  city: string;
  street: string;
  house_number: string;
  full_address: string;
  biography: string;
  secular_education_level: string;
  secular_education: EducationEntry[];
  spiritual_education: EducationEntry[];
  deacon_ordination: Ordination | null;
  priest_ordination: Ordination | null;
  personal: PersonalInfo;
  awards: AwardEntry[];
  /** Флаги для админ-ленты (безвредны для публики). */
  is_published: boolean;
  sort_order: number;
  photo_status: "pending" | "processing" | "ready" | "error";
}

/**
 *Payload формы создания/правки.
 *
 * Списки (roles, education, awards) уходят JSON-строками в multipart —
 * так их принимает backend/apps/clergy/serializers.py.
 */
export interface ClergyMemberPayload {
  rank: string;
  last_name: string;
  first_name: string;
  patronymic: string;
  position: string;
  /** Удалить текущее фото (multipart не передаёт null в FileField). */
  remove_photo?: boolean;
  /** Форма кадра фото. */
  photo_shape?: PhotoShape;
  roles?: string[];
  deanery: string;
  current_position: string;
  temple: string;
  city: string;
  street: string;
  house_number: string;
  biography: string;
  secular_education_level: string;
  secular_education?: EducationEntry[];
  spiritual_education?: EducationEntry[];
  deacon_ordination_date: string;
  deacon_ordination_bishop: string;
  deacon_ordination_temple: string;
  priest_ordination_date: string;
  priest_ordination_bishop: string;
  priest_ordination_temple: string;
  name_day: string;
  birth_date: string;
  awards?: AwardEntry[];
  is_published?: boolean;
  sort_order?: number;
}
