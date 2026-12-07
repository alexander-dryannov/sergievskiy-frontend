import api from "@/services/api";
import type { Feast, FeastPayload, FeastSuggestion } from "@/types/feasts";

/** Стандартная страница DRF PageNumberPagination. */
export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

function buildFormData(
  payload: Partial<FeastPayload>,
  image?: File | null
): FormData {
  const form = new FormData();
  const strings = [
    "title",
    "kind",
    "importance",
    "lead",
    "body",
    "start_date",
    "end_date",
    "image_shape",
    "image_position",
    "page_image_position",
    "image_alt",
    "link_url",
    "link_label"
  ] as const;
  for (const key of strings) {
    const value = payload[key];
    if (value !== undefined) form.append(key, String(value));
  }
  if (payload.priority !== undefined) {
    form.append("priority", String(payload.priority));
  }
  if (payload.is_published !== undefined) {
    form.append("is_published", payload.is_published ? "true" : "false");
  }
  if (payload.remove_image) form.append("remove_image", "true");
  if (image) form.append("image", image);
  return form;
}

// --- Чтение: доступно всем ---

/** События, которые идут сегодня (для блока на главной). */
export async function fetchCurrentFeasts(): Promise<Feast[]> {
  const { data } = await api.get<Feast[]>("/feasts/current/");
  return data;
}

export async function fetchFeasts(page = 1): Promise<Paginated<Feast>> {
  const { data } = await api.get<Paginated<Feast>>("/feasts/", {
    params: { page }
  });
  return data;
}

export async function fetchFeast(id: number): Promise<Feast> {
  const { data } = await api.get<Feast>(`/feasts/${id}/`);
  return data;
}

/** Подсказки из уже существующих праздников: только для администраторов. */
export async function fetchFeastSuggestions(): Promise<FeastSuggestion[]> {
  const { data } = await api.get<FeastSuggestion[]>("/feasts/suggestions/");
  return data;
}

// --- Запись: только администраторы (403 для остальных на сервере) ---

export async function createFeast(
  payload: FeastPayload,
  image?: File | null
): Promise<Feast> {
  const form = buildFormData(payload, image);
  const { data } = await api.post<Feast>("/feasts/", form, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return data;
}

export async function updateFeast(
  id: number,
  patch: Partial<FeastPayload>,
  image?: File | null
): Promise<Feast> {
  const form = buildFormData(patch, image);
  const { data } = await api.patch<Feast>(`/feasts/${id}/`, form, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return data;
}

export async function deleteFeast(id: number): Promise<void> {
  await api.delete(`/feasts/${id}/`);
}
