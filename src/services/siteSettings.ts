import api from "@/services/api";
import type { SiteSettings, SiteSettingsPayload } from "@/types/siteSettings";

/** Настройки сайта (единственная запись). */
export async function fetchSiteSettings(): Promise<SiteSettings> {
  const { data } = await api.get<SiteSettings>("/settings/");
  return data;
}

/**
 * Собирает multipart-форму: тексты как есть, файлы — файлами,
 * удаление изображений — отдельными флагами (как в «Духовенстве»).
 */
function buildFormData(payload: SiteSettingsPayload): FormData {
  const form = new FormData();
  const strings = [
    "site_name",
    "site_subtitle",
    "site_icon",
    "hero_eyebrow",
    "hero_title",
    "hero_text",
    "hero_icon",
    "hero_btn1_label",
    "hero_btn1_icon",
    "hero_btn1_link",
    "hero_btn2_label",
    "hero_btn2_icon",
    "hero_btn2_link"
  ] as const;
  for (const key of strings) {
    const value = payload[key];
    if (value !== undefined) form.append(key, value);
  }
  if (payload.site_logo) form.append("site_logo", payload.site_logo);
  if (payload.remove_site_logo) form.append("remove_site_logo", "true");
  if (payload.hero_image) form.append("hero_image", payload.hero_image);
  if (payload.remove_hero_image) form.append("remove_hero_image", "true");
  if (payload.hero_image_shape) {
    form.append("hero_image_shape", payload.hero_image_shape);
  }
  if (payload.hero_image_fit) {
    form.append("hero_image_fit", payload.hero_image_fit);
  }
  if (payload.hero_image_crop) {
    form.append("hero_image_crop", JSON.stringify(payload.hero_image_crop));
  }
  // Флаг «ведутся работы» — бинарный, в multipart приходит строкой.
  if (payload.maintenance_mode !== undefined) {
    form.append(
      "maintenance_mode",
      payload.maintenance_mode ? "true" : "false"
    );
  }
  return form;
}

/** Правка настроек: доступна только администраторам. */
export async function updateSiteSettings(
  payload: SiteSettingsPayload
): Promise<SiteSettings> {
  const { data } = await api.patch<SiteSettings>(
    "/settings/",
    buildFormData(payload),
    {
      headers: { "Content-Type": "multipart/form-data" }
    }
  );
  return data;
}
