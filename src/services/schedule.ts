import api from "@/services/api";
import type {
  DayPayload,
  ScheduleDay,
  ScheduleService,
  ServiceKindOption,
  ServicePayload,
  WeekDetail,
  WeekListItem,
  WeekPatch,
  WeekPayload
} from "@/types/schedule";

/**
 * Достаёт человекочитаемое сообщение из ответа DRF:
 * either {"detail": "..."} or {"field": ["ошибка", ...]}.
 */
export function extractErrorMessage(error: unknown): string {
  const response = (error as { response?: { data?: unknown } }).response;
  const data = response?.data;

  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.detail === "string") return record.detail;

    const first = Object.values(record)[0];
    if (Array.isArray(first) && typeof first[0] === "string") {
      return first[0];
    }
    if (typeof first === "string") return first;
  }
  return "Не удалось сохранить изменения.";
}

/** Все доступные седмицы (опубликованные для обычных пользователей). */
export async function fetchWeeks(): Promise<WeekListItem[]> {
  const { data } = await api.get<WeekListItem[]>("/schedule/weeks/");
  return data;
}

export async function fetchWeek(id: number): Promise<WeekDetail> {
  const { data } = await api.get<WeekDetail>(`/schedule/weeks/${id}/`);
  return data;
}

/** Один день со списком богослужений — обновляем после правок услуг. */
export async function fetchDay(id: number): Promise<ScheduleDay> {
  const { data } = await api.get<ScheduleDay>(`/schedule/days/${id}/`);
  return data;
}

/** Текущая седмица или null, если расписание на неё не опубликовано. */
export async function fetchCurrentWeek(): Promise<WeekDetail | null> {
  try {
    const { data } = await api.get<WeekDetail>("/schedule/weeks/current/");
    return data;
  } catch (error) {
    const status = (error as { response?: { status?: number } }).response
      ?.status;
    if (status === 404) return null;
    throw error;
  }
}

/** Седмица, содержащая дату (YYYY-MM-DD), или null. */
export async function fetchWeekByDate(
  date: string
): Promise<WeekDetail | null> {
  try {
    const { data } = await api.get<WeekDetail>("/schedule/weeks/by-date/", {
      params: { date }
    });
    return data;
  } catch (error) {
    const status = (error as { response?: { status?: number } }).response
      ?.status;
    if (status === 404) return null;
    throw error;
  }
}

/** Локальная дата в формате YYYY-MM-DD (без сдвига часового пояса). */
export function todayISO(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

// --- Запись: доступно только администраторам ---

export async function fetchServiceKinds(): Promise<ServiceKindOption[]> {
  const { data } = await api.get<ServiceKindOption[]>(
    "/schedule/services/kinds/"
  );
  return data;
}

export async function createWeek(payload: WeekPayload): Promise<WeekDetail> {
  const { data } = await api.post<WeekDetail>("/schedule/weeks/", payload);
  return data;
}

export async function updateWeek(
  id: number,
  patch: WeekPatch
): Promise<WeekDetail> {
  const { data } = await api.patch<WeekDetail>(`/schedule/weeks/${id}/`, patch);
  return data;
}

export async function deleteWeek(id: number): Promise<void> {
  await api.delete(`/schedule/weeks/${id}/`);
}

export async function updateDay(
  id: number,
  payload: DayPayload
): Promise<ScheduleDay> {
  const { data } = await api.patch<ScheduleDay>(`/schedule/days/${id}/`, {
    id,
    ...payload
  });
  return data;
}

export async function createService(
  payload: ServicePayload
): Promise<ScheduleService> {
  const { data } = await api.post<ScheduleService>(
    "/schedule/services/",
    payload
  );
  return data;
}

export async function updateService(
  id: number,
  payload: Omit<ServicePayload, "day">
): Promise<ScheduleService> {
  const { data } = await api.patch<ScheduleService>(
    `/schedule/services/${id}/`,
    payload
  );
  return data;
}

export async function deleteService(id: number): Promise<void> {
  await api.delete(`/schedule/services/${id}/`);
}

/** Удалить день целиком (вместе с богослужениями). */
export async function deleteDay(id: number): Promise<void> {
  await api.delete(`/schedule/days/${id}/`);
}

/** Вернуть удалённый день седмицы по дате. */
export async function restoreDay(
  weekId: number,
  date: string
): Promise<ScheduleDay> {
  const { data } = await api.post<ScheduleDay>(
    `/schedule/weeks/${weekId}/restore-day/`,
    { date }
  );
  return data;
}

/** Вернуть все удалённые дни седмицы. */
export async function restoreMissingDays(weekId: number): Promise<WeekDetail> {
  const { data } = await api.post<WeekDetail>(
    `/schedule/weeks/${weekId}/restore-days/`
  );
  return data;
}
