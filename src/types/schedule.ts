export interface ScheduleService {
  id: number;
  day: number;
  time: string;
  kind: string;
  kind_display: string;
  title: string;
  note: string;
  is_feast: boolean;
}

export interface ScheduleDay {
  id: number;
  date: string;
  weekday: number;
  weekday_display: string;
  dedication: string;
  is_feast: boolean;
  is_sunday: boolean;
  is_highlighted: boolean;
  note: string;
  services: ScheduleService[];
}

export interface WeekListItem {
  id: number;
  start_date: string;
  end_date: string;
  title: string;
  date_range_display: string;
  days_count: number;
  is_published: boolean;
}

export interface WeekDetail extends WeekListItem {
  note: string;
  days: ScheduleDay[];
  /** Даты седмицы, дни которых удалены — можно вернуть. */
  missing_dates: string[];
  created_at: string;
  updated_at: string;
}

export interface ServiceKindOption {
  value: string;
  label: string;
}

export interface WeekPayload {
  start_date: string;
  title?: string;
  note?: string;
  is_published?: boolean;
}

export type WeekPatch = Partial<WeekPayload>;

export interface DayPayload {
  dedication: string;
  is_feast: boolean;
  note: string;
}

export interface ServicePayload {
  day: number;
  time: string;
  kind: string;
  title?: string;
  note?: string;
  is_feast?: boolean;
}

/** Ошибка валидации DRF: поле -> список сообщений. */
export type ValidationErrors = Record<string, string[]>;
