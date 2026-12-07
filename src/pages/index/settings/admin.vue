<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useQuasar } from "quasar";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { useSiteSettingsStore } from "@/stores/siteSettings";
import type {
  SiteSettings,
  HeroImageShape,
  HeroImageFit
} from "@/types/siteSettings";
import HeroImageCropper from "@/components/settings/HeroImageCropper.vue";

const $q = useQuasar();
const router = useRouter();
const auth = useAuthStore();
const site = useSiteSettingsStore();

const loading = ref(true);
const saving = ref(false);

// --- Шапка ---
const siteName = ref("");
const siteSubtitle = ref("");
const siteIcon = ref("");
const removeSiteLogo = ref(false);
const siteLogoFile = ref<File | null>(null);
const siteLogoPreview = ref("");
const siteLogoInput = ref<HTMLInputElement | null>(null);

// --- Hero ---
const heroEyebrow = ref("");
const heroTitle = ref("");
const heroText = ref("");
const heroIcon = ref("");
const removeHeroImage = ref(false);
const heroImageFile = ref<File | null>(null);
const heroImagePreview = ref("");
const heroImageInput = ref<HTMLInputElement | null>(null);
const heroImageShape = ref<HeroImageShape>("circle");
const heroImageCrop = ref({ x: 0.5, y: 0.5, width: 1, height: 1 });
const heroImageFit = ref<HeroImageFit>("blend");

const shapeOptions: { label: string; value: HeroImageShape }[] = [
  { label: "Круг", value: "circle" },
  { label: "Овал", value: "oval" },
  { label: "Овал верт.", value: "oval-vertical" },
  { label: "Квадрат", value: "square" },
  { label: "Прямоугольник", value: "rectangle" },
  { label: "Вертикальный", value: "vertical" }
];

const fitOptions: { label: string; value: HeroImageFit }[] = [
  { label: "Вписать в дизайн", value: "blend" },
  { label: "Как есть", value: "plain" }
];

// --- Кнопки ---
const btn1Label = ref("");
const btn1Icon = ref("");
const btn1Link = ref("");
const btn2Label = ref("");
const btn2Icon = ref("");
const btn2Link = ref("");

// --- Режим «ведутся работы» ---
const maintenanceMode = ref(false);

const iconOptions = [
  { label: "Храм", value: "church" },
  { label: "Книга", value: "menu_book" },
  { label: "Дом", value: "home" },
  { label: "Люди", value: "groups" },
  { label: "Солнце", value: "wb_sunny" },
  { label: "Руки", value: "favorite" }
];

function firstError(error: unknown): string {
  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.detail === "string") return record.detail;
    const first = Object.values(record)[0];
    if (Array.isArray(first) && typeof first[0] === "string") return first[0];
    if (typeof first === "string") return first;
  }
  return "Не удалось сохранить изменения.";
}

function fillForm(data: SiteSettings) {
  siteName.value = data.site_name;
  siteSubtitle.value = data.site_subtitle;
  siteIcon.value = data.site_icon || "church";
  siteLogoPreview.value = data.site_logo_url;

  heroEyebrow.value = data.hero_eyebrow;
  heroTitle.value = data.hero_title;
  heroText.value = data.hero_text;
  heroIcon.value = data.hero_icon || "church";
  heroImagePreview.value = data.hero_image_url;
  heroImageShape.value = data.hero_image_shape || "circle";
  heroImageFit.value = data.hero_image_fit || "blend";
  const crop = data.hero_image_crop;
  heroImageCrop.value =
    crop && typeof crop.width === "number"
      ? crop
      : { x: 0.5, y: 0.5, width: 1, height: 1 };

  btn1Label.value = data.hero_btn1_label;
  btn1Icon.value = data.hero_btn1_icon;
  btn1Link.value = data.hero_btn1_link;
  btn2Label.value = data.hero_btn2_label;
  btn2Icon.value = data.hero_btn2_icon;
  btn2Link.value = data.hero_btn2_link;

  maintenanceMode.value = !!data.maintenance_mode;
}

function revokePreview() {
  if (siteLogoPreview.value && siteLogoPreview.value.startsWith("blob:")) {
    URL.revokeObjectURL(siteLogoPreview.value);
  }
  if (heroImagePreview.value && heroImagePreview.value.startsWith("blob:")) {
    URL.revokeObjectURL(heroImagePreview.value);
  }
}

async function load() {
  loading.value = true;
  try {
    await site.load();
    fillForm(site.settings);
  } catch {
    $q.notify({ type: "negative", message: "Не удалось загрузить настройки." });
  } finally {
    loading.value = false;
  }
}

async function onSiteLogoPicked(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    $q.notify({ type: "warning", message: "Нужно выбрать изображение." });
    return;
  }
  URL.revokeObjectURL(siteLogoPreview.value);
  siteLogoFile.value = file;
  removeSiteLogo.value = false;
  siteLogoPreview.value = URL.createObjectURL(file);
}

async function onHeroImagePicked(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    $q.notify({ type: "warning", message: "Нужно выбрать изображение." });
    return;
  }
  URL.revokeObjectURL(heroImagePreview.value);
  heroImageFile.value = file;
  removeHeroImage.value = false;
  heroImagePreview.value = URL.createObjectURL(file);
}

function clearSiteLogo() {
  if (siteLogoPreview.value.startsWith("blob:")) {
    URL.revokeObjectURL(siteLogoPreview.value);
  }
  siteLogoPreview.value = "";
  siteLogoFile.value = null;
  removeSiteLogo.value = site.settings.site_logo_url !== "";
}

function clearHeroImage() {
  if (heroImagePreview.value.startsWith("blob:")) {
    URL.revokeObjectURL(heroImagePreview.value);
  }
  heroImagePreview.value = "";
  heroImageFile.value = null;
  removeHeroImage.value = site.settings.hero_image_url !== "";
}

async function save() {
  saving.value = true;
  try {
    await site.save({
      site_name: siteName.value.trim(),
      site_subtitle: siteSubtitle.value.trim(),
      site_icon: siteIcon.value,
      site_logo: siteLogoFile.value,
      remove_site_logo: removeSiteLogo.value,
      hero_eyebrow: heroEyebrow.value.trim(),
      hero_title: heroTitle.value.trim(),
      hero_text: heroText.value.trim(),
      hero_icon: heroIcon.value,
      hero_image: heroImageFile.value,
      remove_hero_image: removeHeroImage.value,
      hero_image_shape: heroImageShape.value,
      hero_image_crop: heroImageCrop.value,
      hero_image_fit: heroImageFit.value,
      hero_btn1_label: btn1Label.value.trim(),
      hero_btn1_icon: btn1Icon.value,
      hero_btn1_link: btn1Link.value.trim(),
      hero_btn2_label: btn2Label.value.trim(),
      hero_btn2_icon: btn2Icon.value,
      hero_btn2_link: btn2Link.value.trim(),
      maintenance_mode: maintenanceMode.value
    });
    // Обновляем форму ответом сервера: новые URL файлов, снятые флаги.
    siteLogoFile.value = null;
    removeSiteLogo.value = false;
    heroImageFile.value = null;
    removeHeroImage.value = false;
    fillForm(site.settings);
    // Синхронизируем флаг режима: гард роутера читает его из localStorage.
    if (site.settings.maintenance_mode) {
      localStorage.setItem("maintenance_mode", "1");
    } else {
      localStorage.removeItem("maintenance_mode");
    }
    $q.notify({
      type: site.settings.maintenance_mode ? "warning" : "positive",
      message: site.settings.maintenance_mode
        ? "Режим работ включён: пользователи разлогинены"
        : "Изменения сохранены"
    });
  } catch (error) {
    $q.notify({ type: "negative", message: firstError(error) });
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  if (!auth.isAdmin) {
    await router.replace({ path: "/" });
    return;
  }
  await load();
});

onBeforeUnmount(revokePreview);
</script>

<template>
  <q-page class="settings-admin">
    <div class="page-inner">
      <div class="page-head">
        <div>
          <div class="eyebrow">Управление</div>
          <h1 class="page-title">Настройки сайта</h1>
        </div>
      </div>

      <div v-if="loading" class="flex flex-center q-pa-xl">
        <q-spinner color="primary" size="2.6em" />
      </div>

      <div v-else class="editor-stack">
        <!-- Шапка -->
        <section class="editor-card">
          <div class="editor-card__head">Шапка сайта</div>
          <div class="fields">
            <q-input
              v-model="siteName"
              label="Название храма *"
              outlined
              dense
              maxlength="150"
              hint="Отображается в шапке."
            />
            <q-input
              v-model="siteSubtitle"
              label="Подзаголовок"
              outlined
              dense
              maxlength="150"
            />
          </div>

          <div class="editor-card__head editor-card__head--sub"
            >Иконка шапки</div
          >
          <div class="fields">
            <q-select
              v-model="siteIcon"
              :options="iconOptions"
              label="Иконка"
              outlined
              dense
              emit-value
              map-options
              options-dense
            />
          </div>

          <div class="editor-card__head editor-card__head--sub"> Логотип </div>
          <div class="photo-picker">
            <div class="photo-preview">
              <img
                v-if="siteLogoPreview && siteLogoPreview !== ''"
                :src="siteLogoPreview"
                alt="Логотип"
              />
              <div v-else class="photo-preview__empty">
                <q-icon name="upload_file" size="28px" />
                <span>Нет логотипа</span>
              </div>
            </div>
            <div class="photo-actions">
              <q-btn
                outline
                no-caps
                color="primary"
                icon="image"
                label="Выбрать файл"
                @click="siteLogoInput?.click()"
              />
              <q-btn
                v-if="siteLogoPreview"
                flat
                no-caps
                color="negative"
                icon="delete_outline"
                label="Убрать логотип"
                @click="clearSiteLogo"
              />
              <input
                ref="siteLogoInput"
                type="file"
                accept="image/*"
                style="display: none"
                @change="onSiteLogoPicked"
              />
              <div class="photo-note"> JPG / PNG / WebP / SVG до 10 МБ. </div>
            </div>
          </div>
        </section>

        <!-- Hero-блок -->
        <section class="editor-card">
          <div class="editor-card__head">Центральный блок на главной</div>
          <div class="fields">
            <q-input
              v-model="heroEyebrow"
              label="Подзаголовок"
              outlined
              dense
              maxlength="100"
              hint="Текст над заголовком (например: Приходская жизнь)"
            />
            <q-input
              v-model="heroTitle"
              label="Заголовок *"
              outlined
              dense
              maxlength="200"
            />
            <q-input
              v-model="heroText"
              label="Текст"
              type="textarea"
              autogrow
              outlined
              dense
              hint="Краткое описание прихода"
            />
          </div>

          <div class="editor-card__head editor-card__head--sub">
            Иконка в центральном блоке
          </div>
          <div class="fields">
            <q-select
              v-model="heroIcon"
              :options="iconOptions"
              label="Иконка"
              outlined
              dense
              emit-value
              map-options
              options-dense
            />
          </div>

          <div class="editor-card__head editor-card__head--sub">
            Изображение центрального блока
          </div>
          <div class="photo-picker">
            <HeroImageCropper
              :src="heroImagePreview"
              :shape="heroImageShape"
              :crop="heroImageCrop"
              @update:crop="heroImageCrop = $event"
            />
            <div class="photo-actions">
              <q-btn
                outline
                no-caps
                color="primary"
                icon="image"
                label="Выбрать файл"
                @click="heroImageInput?.click()"
              />
              <q-btn
                v-if="heroImagePreview"
                flat
                no-caps
                color="negative"
                icon="delete_outline"
                label="Убрать изображение"
                @click="clearHeroImage"
              />
              <input
                ref="heroImageInput"
                type="file"
                accept="image/*"
                style="display: none"
                @change="onHeroImagePicked"
              />
              <div class="photo-note">
                JPG / PNG / WebP до 10 МБ. Заменит иконку в центральном блоке.
              </div>
            </div>
          </div>

          <div class="editor-card__head editor-card__head--sub">Форма</div>
          <div class="shape-picker">
            <button
              v-for="option in shapeOptions"
              :key="option.value"
              type="button"
              class="shape-option"
              :class="{
                'shape-option--active': heroImageShape === option.value
              }"
              @click="heroImageShape = option.value"
            >
              <span
                class="shape-option__thumb"
                :class="`shape-option__thumb--${option.value}`"
              ></span>
              <span class="shape-option__label">{{ option.label }}</span>
            </button>
          </div>

          <div class="editor-card__head editor-card__head--sub">
            Вписывание в дизайн
          </div>
          <div class="shape-picker">
            <button
              v-for="option in fitOptions"
              :key="option.value"
              type="button"
              class="shape-option"
              :class="{
                'shape-option--active': heroImageFit === option.value
              }"
              @click="heroImageFit = option.value"
            >
              <span
                class="fit-option__thumb"
                :class="`fit-option__thumb--${option.value}`"
              ></span>
              <span class="shape-option__label">{{ option.label }}</span>
            </button>
          </div>
          <div class="photo-note">
            «Вписать в дизайн» добавляет снимку тёплое паспарту и лёгкую вуаль
            по краям. «Как есть» оставляет исходную картинку в тонкой рамке.
          </div>
        </section>

        <!-- Кнопки -->
        <section class="editor-card">
          <div class="editor-card__head">Кнопки центрального блока</div>

          <div class="editor-card__head editor-card__head--sub"
            >Первая кнопка</div
          >
          <div class="fields">
            <q-input
              v-model="btn1Label"
              label="Название"
              outlined
              dense
              maxlength="100"
            />
            <q-input
              v-model="btn1Icon"
              label="Иконка (Material)"
              outlined
              dense
              maxlength="50"
            />
            <q-input
              v-model="btn1Link"
              label="Ссылка"
              outlined
              dense
              maxlength="255"
            />
          </div>

          <div class="editor-card__head editor-card__head--sub"
            >Вторая кнопка</div
          >
          <div class="fields">
            <q-input
              v-model="btn2Label"
              label="Название"
              outlined
              dense
              maxlength="100"
            />
            <q-input
              v-model="btn2Icon"
              label="Иконка (Material)"
              outlined
              dense
              maxlength="50"
            />
            <q-input
              v-model="btn2Link"
              label="Ссылка"
              outlined
              dense
              maxlength="255"
            />
          </div>
        </section>

        <!-- Режим «ведутся работы» -->
        <section class="editor-card editor-card--warning">
          <div class="editor-card__head">Ограничение доступа</div>
          <div class="fields">
            <q-toggle
              v-model="maintenanceMode"
              label="Ведутся работы на сайте"
              color="negative"
              tag="label"
            />
            <div class="warning-note">
              Все незалогиненные пользователи и прихожане будут перенаправлены
              на страницу «Технические работы». Администраторы сохраняют доступ.
              Токены всех пользователей будут аннулированы.
            </div>
          </div>
        </section>

        <div class="editor-actions">
          <q-space />
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="save"
            label="Сохранить"
            :loading="saving"
            @click="save"
          />
        </div>
      </div>
    </div>
  </q-page>
</template>

<style scoped>
.settings-admin {
  padding: 28px 20px 48px;
}

.page-inner {
  max-width: 1000px;
  margin: 0 auto;
}

.page-head {
  margin-bottom: 20px;
}

.page-title {
  font-size: clamp(1.5rem, 2.4vw, 1.9rem);
  margin: 0;
}

.editor-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.editor-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  padding: 18px 20px 20px;
}

.editor-card__head {
  font-family: var(--font-serif);
  font-size: 1.08rem;
  color: var(--text);
  margin-bottom: 12px;
}

.editor-card__head--sub {
  font-family: var(--font-sans);
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-faint);
  margin: 18px 0 10px;
}

.editor-card--warning {
  border-color: var(--negative, #c14b4b);
}

.warning-note {
  font-size: 0.8rem;
  line-height: 1.55;
  color: var(--text-muted);
}

/* --- Группы полей --- */

.fields {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* --- Фото --- */

.photo-picker {
  display: flex;
  gap: 18px;
  flex-wrap: wrap;
}

.photo-preview {
  flex: none;
  width: 120px;
  height: 120px;
  border-radius: var(--radius);
  overflow: hidden;
  border: 1px solid var(--border);
  background: var(--bg-soft);
}

.photo-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.photo-preview__empty {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: var(--text-faint);
  font-size: 0.7rem;
}

.photo-actions {
  flex: 1;
  min-width: 220px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.photo-note {
  font-size: 0.76rem;
  color: var(--text-faint);
  line-height: 1.5;
}

/* --- Форма изображения --- */

.shape-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.shape-option {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text-muted);
  font-size: 0.78rem;
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease,
    color 0.16s ease;
}

.shape-option:hover {
  border-color: var(--brand);
  color: var(--brand-dark);
}

.shape-option--active {
  border-color: var(--brand);
  background: var(--brand-soft);
  color: var(--brand-dark);
  font-weight: 600;
}

.shape-option__thumb {
  display: block;
  border: 2px solid currentColor;
  opacity: 0.85;
}

.shape-option__thumb--circle {
  width: 26px;
  height: 26px;
  border-radius: 50%;
}

.shape-option__thumb--oval {
  width: 34px;
  height: 22px;
  border-radius: 50%;
}

.shape-option__thumb--oval-vertical {
  width: 22px;
  height: 34px;
  border-radius: 50%;
}

.shape-option__thumb--square {
  width: 28px;
  height: 28px;
  border-radius: 3px;
}

.shape-option__thumb--rectangle {
  width: 34px;
  height: 24px;
  border-radius: 4px;
}

.shape-option__thumb--vertical {
  width: 22px;
  height: 32px;
  border-radius: 4px;
}

.shape-option__label {
  line-height: 1;
}

/* --- Вписывание изображения --- */

.fit-option__thumb {
  display: block;
  width: 34px;
  height: 24px;
  border-radius: 4px;
  background: linear-gradient(135deg, #c2a878, #4c6e8b);
}

.fit-option__thumb--blend {
  box-shadow:
    0 0 0 3px var(--surface-soft),
    0 0 0 4px rgba(194, 168, 120, 0.45);
  filter: saturate(0.92) contrast(0.97);
}

.fit-option__thumb--plain {
  border: 1px solid var(--border-strong);
}

.editor-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 4px;
}

@media (max-width: 700px) {
  .settings-admin {
    padding: 18px 14px 40px;
  }
}
</style>
