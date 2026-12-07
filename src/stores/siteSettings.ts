import { defineStore } from "pinia";
import { ref } from "vue";
import { fetchSiteSettings, updateSiteSettings } from "@/services/siteSettings";
import type { SiteSettings, SiteSettingsPayload } from "@/types/siteSettings";

/** Значения по умолчанию, пока настройки не загружены. */
const FALLBACK: SiteSettings = {
  site_name: "Сергиевский храм",
  site_subtitle: "Приходской сайт",
  site_icon: "church",
  site_logo_url: "",
  hero_eyebrow: "Приходская жизнь",
  hero_title: "Сергиевский храм",
  hero_text:
    "Дом молитвы и общины. Здесь вы найдёте расписание богослужений, " +
    "новости прихода и возможность разделить служение с ближними.",
  hero_icon: "church",
  hero_image_url: "",
  hero_image_shape: "circle",
  hero_image_crop: { x: 0.5, y: 0.5, width: 1, height: 1 },
  hero_image_fit: "blend",
  hero_btn1_label: "Расписание богослужений",
  hero_btn1_icon: "event",
  hero_btn1_link: "/schedule",
  hero_btn2_label: "Новости прихода",
  hero_btn2_icon: "arrow_forward",
  hero_btn2_link: "/news",
  maintenance_mode: false
};

/**
 * Настройки сайта (singleton с бэкенда).
 *
 * Store держит значение в памяти: шапка и hero читают его реактивно,
 * админ-страница после сохранения обновляет весь интерфейс без перезагрузки.
 */
export const useSiteSettingsStore = defineStore("siteSettings", () => {
  const settings = ref<SiteSettings>({ ...FALLBACK });
  const loaded = ref(false);
  const loading = ref(false);

  async function load(force = false) {
    if (loaded.value && !force) return;
    loading.value = true;
    try {
      settings.value = await fetchSiteSettings();
      loaded.value = true;
    } catch {
      // Оставляем значения по умолчанию — сайт остаётся читаемым.
    } finally {
      loading.value = false;
    }
  }

  async function save(payload: SiteSettingsPayload): Promise<SiteSettings> {
    settings.value = await updateSiteSettings(payload);
    loaded.value = true;
    return settings.value;
  }

  return { settings, loaded, loading, load, save };
});
