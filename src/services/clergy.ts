import api from "@/services/api";
import type { ClergyMember, ClergyMemberPayload } from "@/types/clergy";

/**
 * Все опубликованные священнослужители (админу — и черновики).
 *
 * Возвращает полные профили (включая биографию, образование, награды):
 * фронт получает весь список одним запросом и переключает карточки
 * мгновенно, без дополнительных запросов к API.
 */
export async function fetchClergy(): Promise<ClergyMember[]> {
  const { data } = await api.get<ClergyMember[]>("/clergy/members/");
  return data;
}

/**
 * Собирает multipart-форму: строки как есть, списки — JSON-строками
 * (серверный write-сериализатор принимает именно их), фото — файлом.
 */
function buildFormData(
  payload: Partial<ClergyMemberPayload>,
  photo?: File | null
): FormData {
  const form = new FormData();
  const strings = [
    "rank",
    "last_name",
    "first_name",
    "patronymic",
    "position",
    "deanery",
    "current_position",
    "temple",
    "city",
    "street",
    "house_number",
    "biography",
    "secular_education_level",
    "deacon_ordination_date",
    "deacon_ordination_bishop",
    "deacon_ordination_temple",
    "priest_ordination_date",
    "priest_ordination_bishop",
    "priest_ordination_temple",
    "name_day",
    "birth_date",
    "photo_shape"
  ] as const;
  for (const key of strings) {
    const value = payload[key];
    if (value !== undefined) form.append(key, String(value));
  }

  const lists = [
    "roles",
    "secular_education",
    "spiritual_education",
    "awards"
  ] as const;
  for (const key of lists) {
    const value = payload[key];
    if (value !== undefined) form.append(key, JSON.stringify(value));
  }

  if (payload.is_published !== undefined) {
    form.append("is_published", String(payload.is_published));
  }
  if (payload.sort_order !== undefined) {
    form.append("sort_order", String(payload.sort_order));
  }
  if (payload.remove_photo) form.append("remove_photo", "true");
  if (photo) form.append("photo", photo);
  return form;
}

/** Создание: доступно только администраторам (403 для остальных). */
export async function createClergy(
  payload: ClergyMemberPayload,
  photo?: File | null
): Promise<ClergyMember> {
  const form = buildFormData(payload, photo);
  const { data } = await api.post<ClergyMember>("/clergy/members/", form, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return data;
}

/** PATCH: частичный набор полей + новая фотография. */
export async function updateClergy(
  id: number,
  patch: Partial<ClergyMemberPayload>,
  photo?: File | null
): Promise<ClergyMember> {
  const form = buildFormData(patch, photo);
  const { data } = await api.patch<ClergyMember>(
    `/clergy/members/${id}/`,
    form,
    { headers: { "Content-Type": "multipart/form-data" } }
  );
  return data;
}

export async function deleteClergy(id: number): Promise<void> {
  await api.delete(`/clergy/members/${id}/`);
}
