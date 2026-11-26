import api from "@/services/api";
import type { ContactInfo, ContactInfoPayload } from "@/types/contacts";

/** Контакты храма (единственная запись). */
export async function fetchContacts(): Promise<ContactInfo> {
  const { data } = await api.get<ContactInfo>("/contacts/info/");
  return data;
}

/** Правка контактов: доступно только администраторам. */
export async function updateContacts(
  payload: ContactInfoPayload
): Promise<ContactInfo> {
  const { data } = await api.patch<ContactInfo>("/contacts/info/", {
    address: payload.address,
    ...(payload.map_provider !== undefined
      ? { map_provider: payload.map_provider }
      : {}),
    ...(payload.yandex_map_iframe !== undefined
      ? { yandex_map_iframe: payload.yandex_map_iframe }
      : {}),
    ...(payload.map_lat !== undefined ? { map_lat: payload.map_lat } : {}),
    ...(payload.map_lng !== undefined ? { map_lng: payload.map_lng } : {}),
    ...(payload.map_zoom !== undefined ? { map_zoom: payload.map_zoom } : {}),
    ...(payload.phones !== undefined
      ? { phones: JSON.stringify(payload.phones) }
      : {}),
    ...(payload.emails !== undefined
      ? { emails: JSON.stringify(payload.emails) }
      : {})
  });
  return data;
}
