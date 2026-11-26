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
    yandex_map_iframe: payload.yandex_map_iframe,
    ...(payload.phones !== undefined
      ? { phones: JSON.stringify(payload.phones) }
      : {}),
    ...(payload.emails !== undefined
      ? { emails: JSON.stringify(payload.emails) }
      : {})
  });
  return data;
}
