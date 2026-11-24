<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useQuasar } from "quasar";
import { useRouter } from "vue-router";
import {
  createNews,
  deleteComment,
  deleteNews,
  fetchBlockedComments,
  fetchNewsList,
  fetchNewsPost,
  publishComment,
  updateNews
} from "@/services/news";
import {
  clearBlockedUnread,
  notificationState,
  onNotification
} from "@/services/notifications";
import { formatDateTime } from "@/utils/date";
import { useAuthStore } from "@/stores/auth";
import type {
  BlockedComment,
  NewsListItem,
  NewsPostDetail,
  NewsPostPayload,
  WsEvent
} from "@/types/news";

const $q = useQuasar();
const router = useRouter();
const auth = useAuthStore();

// --- Список публикаций ---

const posts = ref<NewsListItem[]>([]);
const loadingList = ref(true);
const total = ref(0);
const page = ref(1);
const hasMore = computed(() => posts.value.length < total.value);

// --- Режим: список / редактор ---

const mode = ref<"list" | "edit">("list");
const editingId = ref<number | null>(null);
const editorLoading = ref(false);
const saving = ref(false);

interface EditorForm extends NewsPostPayload {
  /** Файл новой обложки, выбранный в форме. */
  coverFile: File | null;
  /** Удалить текущую обложку. */
  removeCover: boolean;
}

function emptyForm(): EditorForm {
  return {
    title: "",
    lead: "",
    body: "",
    is_published: false,
    is_pinned: false,
    allow_comments: true,
    coverFile: null,
    removeCover: false
  };
}

const form = ref<EditorForm>(emptyForm());
const coverPreview = ref<string>("");
const currentCoverUrl = ref<string>("");
const coverInput = ref<HTMLInputElement | null>(null);

// --- Модерация ---

const tab = ref<"posts" | "moderation">("posts");
const blocked = ref<BlockedComment[]>([]);
const loadingBlocked = ref(false);

// Ровно минимальный набор из ТЗ: жирный, курсив, списки, ссылки.
// QEditor принимает в toolbar строковые ключи встроенных команд
// (объект в массиве трактуется как имя слота и не рендерится),
// подписи подсказок берутся из языкового пакета Quasar (ru).
const editorToolbar: string[][] = [
  ["bold", "italic"],
  ["unordered", "ordered"],
  ["link"]
];

async function loadList(reset = true) {
  loadingList.value = true;
  try {
    const targetPage = reset ? 1 : page.value + 1;
    const data = await fetchNewsList(targetPage);
    posts.value = reset ? data.results : [...posts.value, ...data.results];
    total.value = data.count;
    page.value = targetPage;
  } catch (err) {
    $q.notify({
      type: "negative",
      message: "Не удалось загрузить публикации."
    });
  } finally {
    loadingList.value = false;
  }
}

// --- Редактор ---

function openCreate() {
  editingId.value = null;
  form.value = emptyForm();
  currentCoverUrl.value = "";
  revokePreview();
  mode.value = "edit";
}

async function openEdit(post: NewsListItem) {
  mode.value = "edit";
  editorLoading.value = true;
  editingId.value = post.id;
  try {
    const detail: NewsPostDetail = await fetchNewsPost(post.id);
    form.value = {
      title: detail.title,
      lead: detail.lead,
      body: detail.body,
      is_published: detail.is_published,
      is_pinned: detail.is_pinned,
      allow_comments: detail.allow_comments,
      coverFile: null,
      removeCover: false
    };
    currentCoverUrl.value = detail.cover_full_url || detail.cover_url;
    revokePreview();
  } catch (err) {
    $q.notify({
      type: "negative",
      message: "Не удалось загрузить новость для правки."
    });
    mode.value = "list";
  } finally {
    editorLoading.value = false;
  }
}

function revokePreview() {
  if (coverPreview.value) {
    URL.revokeObjectURL(coverPreview.value);
    coverPreview.value = "";
  }
}

function onCoverPicked(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    $q.notify({
      type: "warning",
      message: "Обложкой может быть только изображение."
    });
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    $q.notify({
      type: "warning",
      message: "Файл больше 10 МБ — выберите другой."
    });
    return;
  }
  revokePreview();
  form.value.coverFile = file;
  form.value.removeCover = false;
  coverPreview.value = URL.createObjectURL(file);
}

function removeCover() {
  revokePreview();
  form.value.coverFile = null;
  form.value.removeCover = currentCoverUrl.value !== "";
  currentCoverUrl.value = "";
}

function cancelEdit() {
  revokePreview();
  mode.value = "list";
  editingId.value = null;
}

async function save(publish: boolean) {
  const title = form.value.title.trim();
  if (!title) {
    $q.notify({ type: "warning", message: "Укажите заголовок новости." });
    return;
  }

  saving.value = true;
  try {
    const payload: NewsPostPayload = {
      title,
      lead: form.value.lead.trim(),
      body: form.value.body,
      is_published: publish,
      is_pinned: form.value.is_pinned,
      allow_comments: form.value.allow_comments
    };

    // Файл передаётся отдельно: remove_cover — флаг удаления обложки.
    const patch = { ...payload, remove_cover: form.value.removeCover };

    if (editingId.value === null) {
      await createNews(payload, form.value.coverFile);
    } else {
      await updateNews(editingId.value, patch, form.value.coverFile);
    }

    $q.notify({
      type: "positive",
      message: publish ? "Новость опубликована" : "Черновик сохранён"
    });
    await loadList(true);
    cancelEdit();
  } catch (err) {
    const detail = (err as { response?: { data?: Record<string, string[]> } })
      .response?.data;
    const first = detail ? Object.values(detail)[0] : undefined;
    $q.notify({
      type: "negative",
      message:
        (Array.isArray(first) ? first[0] : undefined) ??
        "Не удалось сохранить новость."
    });
  } finally {
    saving.value = false;
  }
}

function toggleField(
  patch: Partial<NewsPostPayload>,
  post: NewsListItem,
  label: string
) {
  void (async () => {
    try {
      await updateNews(post.id, patch);
      Object.assign(post, patch);
    } catch (err) {
      $q.notify({
        type: "negative",
        message: `Не удалось обновить: ${label}.`
      });
    }
  })();
}

function confirmDelete(post: NewsListItem) {
  $q.dialog({
    title: "Удалить новость?",
    message: `«${post.title}» и все её комментарии будут удалены безвозвратно.`,
    cancel: { flat: true, label: "Отмена", noCaps: true },
    ok: { flat: true, label: "Удалить", color: "negative", noCaps: true }
  }).onOk(async () => {
    try {
      await deleteNews(post.id);
      posts.value = posts.value.filter(item => item.id !== post.id);
      $q.notify({ type: "positive", message: "Новость удалена" });
    } catch (err) {
      $q.notify({ type: "negative", message: "Не удалось удалить новость." });
    }
  });
}

// --- Модерация ---

async function loadBlocked() {
  loadingBlocked.value = true;
  try {
    blocked.value = await fetchBlockedComments();
  } catch (err) {
    $q.notify({ type: "negative", message: "Не удалось загрузить модерацию." });
  } finally {
    loadingBlocked.value = false;
  }
}

async function allowComment(comment: BlockedComment) {
  try {
    await publishComment(comment.id);
    blocked.value = blocked.value.filter(item => item.id !== comment.id);
    $q.notify({ type: "positive", message: "Комментарий опубликован" });
  } catch (err) {
    $q.notify({
      type: "negative",
      message: "Не удалось опубликовать комментарий."
    });
  }
}

function confirmDeleteComment(comment: BlockedComment) {
  $q.dialog({
    title: "Удалить комментарий?",
    message: "Комментарий будет удалён вместе со всеми ответами на него.",
    cancel: { flat: true, label: "Отмена", noCaps: true },
    ok: { flat: true, label: "Удалить", color: "negative", noCaps: true }
  }).onOk(async () => {
    try {
      await deleteComment(comment.id);
      blocked.value = blocked.value.filter(item => item.id !== comment.id);
      $q.notify({ type: "positive", message: "Комментарий удалён" });
    } catch (err) {
      $q.notify({
        type: "negative",
        message: "Не удалось удалить комментарий."
      });
    }
  });
}

// --- WebSocket-уведомления ---

let unsubscribe: (() => void) | null = null;

function onWsEvent(event: WsEvent) {
  if (event.event !== "comment.blocked") return;
  const payload = event.payload as {
    post_title?: string;
    author_name?: string;
  };
  $q.notify({
    type: "warning",
    message: `Фильтр заблокировал комментарий${payload.author_name ? ` от ${payload.author_name}` : ""} — «${payload.post_title ?? "новость"}»`,
    actions: [
      {
        label: "Модерация",
        color: "white",
        handler: () => {
          tab.value = "moderation";
        }
      }
    ]
  });
  if (tab.value === "moderation") void loadBlocked();
}

watch(tab, value => {
  if (value === "moderation") {
    clearBlockedUnread();
    void loadBlocked();
  }
});

onMounted(async () => {
  if (!auth.isAdmin) {
    await router.replace({ path: "/news" });
    return;
  }
  unsubscribe = onNotification(onWsEvent);
  await Promise.all([loadList(true), loadBlocked()]);
});

onBeforeUnmount(() => {
  unsubscribe?.();
  revokePreview();
});
</script>

<template>
  <q-page class="news-admin">
    <div class="page-inner">
      <!-- ===== СПИСОК И МОДЕРАЦИЯ ===== -->
      <template v-if="mode === 'list'">
        <div class="page-head">
          <div>
            <div class="eyebrow">Управление</div>
            <h1 class="page-title">Новости — администрирование</h1>
          </div>
          <q-btn
            v-if="tab === 'posts'"
            unelevated
            no-caps
            color="primary"
            icon="add"
            label="Новая новость"
            @click="openCreate"
          />
        </div>

        <q-tabs
          v-model="tab"
          class="admin-tabs q-mb-lg"
          active-color="primary"
          indicator-color="primary"
          narrow-indicator
        >
          <q-tab name="posts" icon="article" label="Публикации" no-caps />
          <q-tab name="moderation" icon="fact_check" label="Модерация" no-caps>
            <q-badge
              v-if="blocked.length || notificationState.blockedUnread"
              color="negative"
              class="tab-badge"
            >
              {{ blocked.length || notificationState.blockedUnread }}
            </q-badge>
          </q-tab>
        </q-tabs>

        <!-- Публикации -->
        <template v-if="tab === 'posts'">
          <div
            v-if="loadingList && !posts.length"
            class="flex flex-center q-pa-xl"
          >
            <q-spinner color="primary" size="2.6em" />
          </div>

          <div v-else-if="!posts.length" class="state-card">
            <q-icon name="article" size="32px" class="state-card__icon" />
            <div class="state-card__text">
              Новостей ещё нет. Создайте первую — она появится в ленте после
              публикации.
            </div>
            <q-btn
              unelevated
              no-caps
              color="primary"
              icon="add"
              label="Создать новость"
              @click="openCreate"
            />
          </div>

          <div v-else class="admin-list">
            <div v-for="post in posts" :key="post.id" class="admin-row">
              <div class="admin-row__cover">
                <img
                  v-if="post.cover_url"
                  :src="post.cover_url"
                  :alt="post.title"
                />
                <q-icon v-else name="image_not_supported" size="24px" />
              </div>

              <div class="admin-row__body">
                <div class="admin-row__title">
                  {{ post.title }}
                  <span v-if="!post.is_published" class="draft-mark"
                    >черновик</span
                  >
                  <span v-if="post.is_pinned" class="pin-mark">
                    <q-icon name="push_pin" size="12px" />
                    закреплено
                  </span>
                  <span
                    v-if="
                      post.cover_status === 'processing' ||
                      post.cover_status === 'pending'
                    "
                    class="processing-mark"
                  >
                    <q-spinner size="12px" />
                    обложка обрабатывается
                  </span>
                  <span
                    v-else-if="post.cover_status === 'error'"
                    class="error-mark"
                  >
                    ошибка обложки
                  </span>
                </div>
                <div class="admin-row__meta">
                  {{ formatDateTime(post.published_at ?? post.created_at) }} ·
                  комментариев: {{ post.comments_count }} ·
                  {{
                    post.allow_comments
                      ? "комментарии разрешены"
                      : "комментарии выключены"
                  }}
                </div>
              </div>

              <div class="admin-row__actions">
                <q-btn
                  flat
                  dense
                  no-caps
                  icon="edit"
                  label="Править"
                  color="primary"
                  @click="openEdit(post)"
                />
                <q-btn
                  flat
                  dense
                  no-caps
                  :icon="post.is_published ? 'visibility_off' : 'publish'"
                  :label="post.is_published ? 'В черновик' : 'Опубликовать'"
                  @click="
                    toggleField(
                      { is_published: !post.is_published },
                      post,
                      'статус публикации'
                    )
                  "
                />
                <q-btn
                  flat
                  dense
                  round
                  :icon="post.is_pinned ? 'push_pin' : 'pin_drop'"
                  :color="post.is_pinned ? 'primary' : undefined"
                  :title="
                    post.is_pinned ? 'Открепить' : 'Закрепить вверху ленты'
                  "
                  @click="
                    toggleField(
                      { is_pinned: !post.is_pinned },
                      post,
                      'закрепление'
                    )
                  "
                />
                <q-btn
                  flat
                  dense
                  round
                  :icon="post.allow_comments ? 'comment' : 'comments_disabled'"
                  :color="post.allow_comments ? undefined : 'grey'"
                  :title="
                    post.allow_comments
                      ? 'Выключить комментарии'
                      : 'Разрешить комментарии'
                  "
                  @click="
                    toggleField(
                      { allow_comments: !post.allow_comments },
                      post,
                      'комментарии'
                    )
                  "
                />
                <q-btn
                  flat
                  dense
                  round
                  icon="delete_outline"
                  aria-label="Удалить"
                  class="admin-row__danger"
                  @click="confirmDelete(post)"
                />
              </div>
            </div>

            <div v-if="hasMore" class="load-more">
              <q-btn
                outline
                no-caps
                color="primary"
                label="Показать ещё"
                :loading="loadingList"
                @click="loadList(false)"
              />
            </div>
          </div>
        </template>

        <!-- Модерация -->
        <template v-else>
          <div class="moderation-hint">
            <q-icon name="shield" size="18px" />
            <span>
              Комментарии с нецензурной лексикой скрываются автоматически и
              появляются здесь. Решение за вами: опубликовать или удалить.
            </span>
          </div>

          <div v-if="loadingBlocked" class="flex flex-center q-pa-xl">
            <q-spinner color="primary" size="2.6em" />
          </div>

          <div v-else-if="!blocked.length" class="state-card">
            <q-icon name="verified" size="32px" class="state-card__icon" />
            <div class="state-card__text">
              Заблокированных комментариев нет — лента чистая.
            </div>
          </div>

          <div v-else class="admin-list">
            <div
              v-for="comment in blocked"
              :key="comment.id"
              class="moderation-card"
            >
              <div class="moderation-card__head">
                <span class="moderation-card__author">
                  {{ comment.author.first_name }} {{ comment.author.last_name }}
                </span>
                <span class="moderation-card__date">
                  {{ formatDateTime(comment.created_at) }}
                </span>
              </div>
              <div class="moderation-card__post">
                <q-icon name="article" size="14px" />
                <router-link
                  :to="`/news/${comment.post}`"
                  class="moderation-card__post-link"
                >
                  {{ comment.post_title }}
                </router-link>
              </div>
              <div class="moderation-card__text">{{ comment.text }}</div>
              <div class="moderation-card__actions">
                <q-btn
                  unelevated
                  dense
                  no-caps
                  color="primary"
                  icon="check"
                  label="Опубликовать"
                  @click="allowComment(comment)"
                />
                <q-btn
                  flat
                  dense
                  no-caps
                  color="negative"
                  icon="delete_outline"
                  label="Удалить"
                  @click="confirmDeleteComment(comment)"
                />
              </div>
            </div>
          </div>
        </template>
      </template>

      <!-- ===== РЕДАКТОР ===== -->
      <template v-else>
        <div class="page-head">
          <div>
            <div class="eyebrow">
              {{
                editingId === null ? "Новая публикация" : "Правка публикации"
              }}
            </div>
            <h1 class="page-title">{{ form.title || "Без заголовка" }}</h1>
          </div>
        </div>

        <div v-if="editorLoading" class="flex flex-center q-pa-xl">
          <q-spinner color="primary" size="2.6em" />
        </div>

        <div v-else class="editor-card">
          <div class="editor-card__field">
            <q-input
              v-model="form.title"
              label="Заголовок"
              outlined
              dense
              maxlength="250"
            />
          </div>

          <div class="editor-card__field">
            <q-input
              v-model="form.lead"
              label="Аннотация (2–3 строки для ленты)"
              type="textarea"
              autogrow
              outlined
              dense
            />
          </div>

          <!-- Обложка: 16:9, обработка в фоне -->
          <div class="editor-card__field">
            <div class="field-label">Обложка (16:9)</div>
            <div class="cover-picker">
              <div class="cover-preview">
                <img
                  v-if="coverPreview"
                  :src="coverPreview"
                  alt="Новая обложка"
                />
                <img
                  v-else-if="currentCoverUrl && !form.removeCover"
                  :src="currentCoverUrl"
                  alt="Текущая обложка"
                />
                <div v-else class="cover-preview__empty">
                  <q-icon name="landscape" size="26px" />
                  <span>Картинка не выбрана</span>
                </div>
                <span
                  v-if="coverPreview || currentCoverUrl"
                  class="cover-crop-hint"
                >
                  будет обрезана по центру
                </span>
              </div>
              <div class="cover-actions">
                <q-btn
                  outline
                  no-caps
                  color="primary"
                  icon="image"
                  label="Выбрать файл"
                  @click="coverInput?.click()"
                />
                <q-btn
                  v-if="currentCoverUrl && !form.removeCover"
                  flat
                  no-caps
                  icon="delete_outline"
                  label="Убрать обложку"
                  color="negative"
                  @click="removeCover"
                />
                <input
                  ref="coverInput"
                  type="file"
                  accept="image/*"
                  style="display: none"
                  @change="onCoverPicked"
                />
                <div class="cover-note">
                  JPG/PNG/WebP до 10 МБ. Сервер сожмёт и конвертирует в WebP с
                  кропом 16:9 автоматически.
                </div>
              </div>
            </div>
          </div>

          <!-- Текст: минималистичный WYSIWYG (QEditor) -->
          <div class="editor-card__field">
            <div class="field-label">Текст новости</div>
            <div class="editor-shell">
              <q-editor
                v-model="form.body"
                :toolbar="editorToolbar"
                flat
                min-height="18rem"
                placeholder="Основное содержание новости..."
              />
            </div>
          </div>

          <!-- Флаги -->
          <div class="editor-card__field switch-grid">
            <div class="switch-row">
              <div>
                <div class="switch-row__title">Закрепить вверху</div>
                <div class="switch-row__hint">Публикация будет над лентой</div>
              </div>
              <q-toggle v-model="form.is_pinned" color="primary" />
            </div>
            <div class="switch-row">
              <div>
                <div class="switch-row__title">Разрешить комментарии</div>
                <div class="switch-row__hint"
                  >Прихожане смогут писать и отвечать</div
                >
              </div>
              <q-toggle v-model="form.allow_comments" color="primary" />
            </div>
          </div>

          <!-- Действия -->
          <div class="editor-actions">
            <q-btn flat no-caps label="Отмена" @click="cancelEdit" />
            <q-space />
            <q-btn
              outline
              no-caps
              color="primary"
              label="Черновик"
              icon="edit_note"
              :loading="saving"
              @click="save(false)"
            />
            <q-btn
              unelevated
              no-caps
              color="primary"
              label="Опубликовать"
              icon="publish"
              :loading="saving"
              @click="save(true)"
            />
          </div>
        </div>
      </template>
    </div>
  </q-page>
</template>

<style scoped>
.news-admin {
  padding: 28px 20px 48px;
}

.page-inner {
  max-width: 1000px;
  margin: 0 auto;
}

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;
}

.page-title {
  font-size: clamp(1.6rem, 2.6vw, 2rem);
  margin: 0;
}

.admin-tabs {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.tab-badge {
  position: absolute;
  top: 6px;
  right: 4px;
}

/* --- Список публикаций --- */

.admin-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.admin-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.admin-row__cover {
  flex: none;
  width: 84px;
  aspect-ratio: 16 / 9;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--surface-soft);
  color: var(--text-faint);
}

.admin-row__cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.admin-row__body {
  flex: 1;
  min-width: 0;
}

.admin-row__title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-weight: 600;
  color: var(--text);
}

.admin-row__meta {
  font-size: 0.78rem;
  color: var(--text-muted);
  margin-top: 2px;
}

.admin-row__actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.admin-row__danger {
  color: var(--negative);
}

.draft-mark {
  padding: 1px 8px;
  border-radius: var(--radius-pill);
  background: var(--bg-soft);
  color: var(--text-faint);
  font-size: 0.68rem;
  letter-spacing: 0.04em;
}

.pin-mark {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 8px;
  border-radius: var(--radius-pill);
  background: var(--gold-soft);
  color: var(--gold-dark);
  font-size: 0.68rem;
  letter-spacing: 0.04em;
}

.processing-mark {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.7rem;
  color: var(--text-faint);
}

.error-mark {
  font-size: 0.7rem;
  color: var(--negative);
}

.load-more {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}

/* --- Модерация --- */

.moderation-hint {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 18px;
  padding: 12px 16px;
  font-size: 0.84rem;
  line-height: 1.5;
  color: var(--brand-dark);
  background: var(--brand-soft);
  border-radius: var(--radius);
}

.moderation-card {
  padding: 16px 18px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.moderation-card__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.moderation-card__author {
  font-weight: 600;
  color: var(--text);
}

.moderation-card__date {
  font-size: 0.75rem;
  color: var(--text-faint);
}

.moderation-card__post {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 0.78rem;
  color: var(--text-muted);
  margin-top: 2px;
}

.moderation-card__post-link {
  color: var(--brand);
}

.moderation-card__text {
  margin-top: 10px;
  padding: 10px 14px;
  background: var(--negative-soft);
  border-radius: var(--radius-sm);
  font-size: 0.9rem;
  line-height: 1.5;
  color: var(--text);
  white-space: pre-wrap;
  word-break: break-word;
}

.moderation-card__actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

/* --- Редактор --- */

.editor-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  padding: 22px 22px 18px;
}

.editor-card__field + .editor-card__field {
  margin-top: 18px;
}

.field-label {
  font-size: 0.78rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-faint);
  margin-bottom: 8px;
}

.cover-picker {
  display: flex;
  gap: 18px;
  flex-wrap: wrap;
}

.cover-preview {
  position: relative;
  flex: none;
  width: min(320px, 100%);
  aspect-ratio: 16 / 9;
  border-radius: var(--radius);
  overflow: hidden;
  border: 1px solid var(--border);
  background: var(--bg-soft);
}

.cover-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.cover-preview__empty {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--text-faint);
  font-size: 0.78rem;
}

.cover-crop-hint {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 4px 10px;
  font-size: 0.7rem;
  color: #fff;
  background: rgba(20, 18, 15, 0.55);
}

.cover-actions {
  flex: 1;
  min-width: 220px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.cover-note {
  font-size: 0.76rem;
  color: var(--text-faint);
  line-height: 1.5;
}

.editor-shell {
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--surface);
}

.switch-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 10px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface-soft);
}

.switch-row__title {
  font-weight: 500;
}

.switch-row__hint {
  font-size: 0.78rem;
  color: var(--text-muted);
  margin-top: 2px;
}

.editor-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--border);
}

/* --- Состояния --- */

.state-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 44px 24px;
  text-align: center;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.state-card__icon {
  color: var(--text-faint);
}

.state-card__text {
  max-width: 420px;
  color: var(--text-muted);
  line-height: 1.6;
}

@media (max-width: 700px) {
  .page-head {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .admin-row {
    flex-wrap: wrap;
  }

  .admin-row__actions {
    width: 100%;
    justify-content: flex-start;
  }
}
</style>
