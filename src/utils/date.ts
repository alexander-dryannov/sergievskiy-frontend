const MONTHS_GENITIVE = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря"
];

interface DateParts {
  year: number;
  month: number;
  day: number;
}

/** Разбирает YYYY-MM-DD без сдвига часового пояса. */
export function parseISODate(iso: string): DateParts {
  const [year, month, day] = iso.split("-").map(Number);
  return { year: year ?? 0, month: month ?? 1, day: day ?? 1 };
}

export function dayNumber(iso: string): number {
  return parseISODate(iso).day;
}

export function monthGenitive(iso: string): string {
  const { month } = parseISODate(iso);
  return MONTHS_GENITIVE[month - 1] ?? "";
}

export function formatDayMonth(iso: string): string {
  return `${dayNumber(iso)} ${monthGenitive(iso)}`;
}

/** Локальная дата -> YYYY-MM-DD без сдвига часового пояса. */
export function toISODate(value: Date): string {
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${value.getFullYear()}-${month}-${day}`;
}

/** YYYY-MM-DD -> локальный Date (полдень, чтобы не ловить DST-сдвиг). */
export function fromISODate(iso: string): Date {
  const { year, month, day } = parseISODate(iso);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

/** Понедельник недели, в которую попадает дата. */
export function mondayOf(value: Date): Date {
  const result = new Date(value);
  // getDay(): 0 = воскресенье, поэтому приводим к «понедельник = 0».
  const offset = (result.getDay() + 6) % 7;
  result.setDate(result.getDate() - offset);
  return result;
}

export function addDays(value: Date, days: number): Date {
  const result = new Date(value);
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * Человекочитаемый диапазон седмицы: «16–22 ноября 2026»
 * или «28 декабря 2026 – 3 января 2027», если месяцы разные.
 */
export function formatRange(startISO: string, endISO: string): string {
  const start = parseISODate(startISO);
  const end = parseISODate(endISO);

  if (startISO === endISO) {
    return `${start.day} ${monthGenitive(startISO)} ${start.year}`;
  }
  if (start.month === end.month && start.year === end.year) {
    return `${start.day}–${end.day} ${monthGenitive(endISO)} ${end.year}`;
  }
  return `${start.day} ${monthGenitive(startISO)} ${start.year} – ${end.day} ${monthGenitive(endISO)} ${end.year}`;
}

export const WEEK_LENGTH_DAYS = 7;

// --- Новости: форматирование ISO datetime ---

/** «5 ноября 2026» из ISO-строки с временем (Django отдаёт UTC). */
export function formatDate(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  return date.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

/** «5 ноября 2026, 14:30» — дата и время публикации. */
export function formatDateTime(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  return date.toLocaleString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}
