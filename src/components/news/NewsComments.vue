<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useQuasar } from "quasar";
import CommentNode from "@/components/news/CommentNode.vue";
import { createComment } from "@/services/news";
import { pluralize } from "@/utils/text";
import { useAuthStore } from "@/stores/auth";
import type { NewsComment } from "@/types/news";

const props = defineProps<{
  postId: number;
  allowComments: boolean;
  comments: NewsComment[];
}>();

const emit = defineEmits<{
  (e: "created", comment: NewsComment): void;
}>();

const $q = useQuasar();
const router = useRouter();
const auth = useAuthStore();

const draft = ref("");
const submitting = ref(false);

const canWrite = computed(() => auth.isAuthenticated && props.allowComments);

/**
 * Древовидная индексация плоского списка: parent id -> ответы.
 * Корневые комментарии — те, у кого parent === null.
 */
const childrenMap = computed(() => {
  const map = new Map<number, NewsComment[]>();
  for (const comment of props.comments) {
    if (comment.parent === null) continue;
    const siblings = map.get(comment.parent);
    if (siblings) siblings.push(comment);
    else map.set(comment.parent, [comment]);
  }
  return map;
});

const rootComments = computed(() =>
  props.comments.filter(comment => comment.parent === null)
);

const commentsCount = computed(() => props.comments.length);

async function submit(text: string, parent: number | null): Promise<boolean> {
  try {
    const created = await createComment(props.postId, text, parent);
    emit("created", created);
    if (created.is_blocked) {
      $q.notify({
        type: "warning",
        message:
          "Комментарий отправлен, но не опубликован: фильтр обнаружил нецензурную лексику."
      });
      return true;
    }
    $q.notify({
      type: "positive",
      message: parent ? "Ответ добавлен" : "Комментарий добавлен"
    });
    return true;
  } catch (err) {
    const detail = (
      err as { response?: { data?: { detail?: string; text?: string[] } } }
    ).response?.data;
    $q.notify({
      type: "negative",
      message:
        detail?.detail ??
        detail?.text?.[0] ??
        "Не удалось отправить комментарий."
    });
    return false;
  }
}

async function submitNew() {
  const text = draft.value.trim();
  if (!text) return;
  submitting.value = true;
  const ok = await submit(text, null);
  submitting.value = false;
  if (ok) draft.value = "";
}

function onReply(parentId: number, text: string) {
  void submit(text, parentId);
}

watch(
  () => props.postId,
  () => {
    draft.value = "";
  }
);
</script>

<template>
  <section class="news-comments">
    <div class="news-comments__head">
<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useQuasar } from "quasar";
import CommentNode from "@/components/news/CommentNode.vue";
import { createComment } from "@/services/news";
import { pluralize } from "@/utils/text";
import { useAuthStore } from "@/stores/auth";
import type { NewsComment } from "@/types/news";

const props = defineProps<{
  postId: number;
  allowComments: boolean;
  comments: NewsComment[];
}>();

const emit = defineEmits<{
  (e: "created", comment: NewsComment): void;
}>();

const $q = useQuasar();
const router = useRouter();
const auth = useAuthStore();

const draft = ref("");
const submitting = ref(false);

const canWrite = computed(() => auth.isAuthenticated && props.allowComments);

/**
 * Древовидная индексация плоского списка: parent id -> ответы.
 * Корневые комментарии — те, у кого parent === null.
 */
const childrenMap = computed(() => {
  const map = new Map<number, NewsComment[]>();
  for (const comment of props.comments) {
    if (comment.parent === null) continue;
    const siblings = map.get(comment.parent);
    if (siblings) siblings.push(comment);
    else map.set(comment.parent, [comment]);
  }
  return map;
});

const rootComments = computed(() =>
  props.comments.filter(comment => comment.parent === null)
);

const commentsCount = computed(() => props.comments.length);

async function submit(text: string, parent: number | null): Promise<boolean> {
  try {
    const created = await createComment(props.postId, text, parent);
    emit("created", created);
    if (created.is_blocked) {
      $q.notify({
        type: "warning",
        message:
          "Комментарий отправлен, но не опубликован: фильтр обнаружил нецензурную лексику."
      });
      return true;
    }
    $q.notify({
      type: "positive",
      message: parent ? "Ответ добавлен" : "Комментарий добавлен"
    });
    return true;
  } catch (err) {
    const detail = (
      err as { response?: { data?: { detail?: string; text?: string[] } } }
    ).response?.data;
    $q.notify({
      type: "negative",
      message:
        detail?.detail ??
        detail?.text?.[0] ??
        "Не удалось отправить комментарий."
    });
    return false;
  }
}

async function submitNew() {
  const text = draft.value.trim();
  if (!text) return;
  submitting.value = true;
  const ok = await submit(text, null);
  submitting.value = false;
  if (ok) draft.value = "";
}

function onReply(parentId: number, text: string) {
  void submit(text, parentId);
}

watch(
  () => props.postId,
  () => {
    draft.value = "";
  }
);
</script>

<template>
  <section class="news-comments">
    <div class="news-comments__head">
      <q-icon name="forum_outlined" size="20px" />
      <h2>Комментарии</h2>
      <span v-if="commentsCount" class="news-comments__count">
        {{ commentsCount }}
        {{ pluralize(commentsCount, "ответ", "ответа", "ответов") }}
      </span>
    </div>

    <!-- Форма нового комментария -->
    <div v-if="!allowComments" class="news-comments__closed">
      <q-icon name="lock_outline" size="18px" />
      Комментарии к этой новости отключены.
    </div>

    <div v-else-if="!auth.isAuthenticated" class="news-comments__login">
      <q-icon name="person_outline" size="18px" />
      <span>
        Чтобы оставить комментарий,
        <a class="news-comments__link" @click="router.push('/login')"
          >войдите</a
        >
        в личный кабинет.
      </span>
    </div>

    <div v-else class="news-comments__form">
      <q-input
        v-model="draft"
        type="textarea"
        autogrow
        outlined
        dense
        placeholder="Написать комментарий..."
        maxlength="2000"
      />
      <div class="news-comments__form-actions">
        <q-btn
          unelevated
          no-caps
          color="primary"
          label="Отправить"
          :loading="submitting"
          :disable="!draft.trim()"
          @click="submitNew"
        />
      </div>
    </div>

    <!-- Ветки -->
    <div v-if="rootComments.length" class="news-comments__tree">
      <CommentNode
        v-for="root in rootComments"
        :key="root.id"
        :comment="root"
        :children-map="childrenMap"
        :can-reply="canWrite"
        :depth="0"
        @reply="onReply"
      />
    </div>

    <div v-else-if="allowComments" class="news-comments__empty">
      Пока никто не комментарировал — будьте первым.
    </div>
  </section>
</template>

<style scoped>
.news-comments {
  margin-top: 40px;
  padding-top: 28px;
  /* Удаляем разделительную полосу из карточки */
  /* border-top: 1px solid var(--border); */
}

.news-comments__head {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--brand-dark);
  margin-bottom: 18px;
}

.news-comments__head h2 {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 1.3rem;
  color: var(--text);
}

.news-comments__count {
  font-size: 0.8rem;
  color: var(--text-faint);
}

.news-comments__closed,
.news-comments__login {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 16px;
  font-size: 0.88rem;
  color: var(--text-muted);
  background: var(--bg-soft);
  border-radius: var(--radius);
  margin-bottom: 18px;
}

.news-comments__link {
  color: var(--brand);
  cursor: pointer;
  text-decoration: underline;
}

.news-comments__form {
  margin-bottom: 24px;
}

.news-comments__form-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
}

.news-comments__tree {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.news-comments__empty {
  padding: 18px 0;
  color: var(--text-faint);
  font-size: 0.9rem;
}
</style>
      <h2>Комментарии</h2>
      <span v-if="commentsCount" class="news-comments__count">
        {{ commentsCount }}
        {{ pluralize(commentsCount, "ответ", "ответа", "ответов") }}
      </span>
    </div>

    <!-- Форма нового комментария -->
    <div v-if="!allowComments" class="news-comments__closed">
      <q-icon name="lock_outline" size="18px" />
      Комментарии к этой новости отключены.
    </div>

    <div v-else-if="!auth.isAuthenticated" class="news-comments__login">
      <q-icon name="person_outline" size="18px" />
      <span>
        Чтобы оставить комментарий,
        <a class="news-comments__link" @click="router.push('/login')"
          >войдите</a
        >
        в личный кабинет.
      </span>
    </div>

    <div v-else class="news-comments__form">
      <q-input
        v-model="draft"
        type="textarea"
        autogrow
        outlined
        dense
        placeholder="Написать комментарий..."
        maxlength="2000"
      />
      <div class="news-comments__form-actions">
        <q-btn
          unelevated
          no-caps
          color="primary"
          label="Отправить"
          :loading="submitting"
          :disable="!draft.trim()"
          @click="submitNew"
        />
      </div>
    </div>

    <!-- Ветки -->
    <div v-if="rootComments.length" class="news-comments__tree">
      <CommentNode
        v-for="root in rootComments"
        :key="root.id"
        :comment="root"
        :children-map="childrenMap"
        :can-reply="canWrite"
        :depth="0"
        @reply="onReply"
      />
    </div>

    <div v-else-if="allowComments" class="news-comments__empty">
      Пока никто не комментарировал — будьте первым.
    </div>
  </section>
</template>

<style scoped>
.news-comments {
  margin-top: 40px;
  padding-top: 28px;
  border-top: 1px solid var(--border);
}

.news-comments__head {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--brand-dark);
  margin-bottom: 18px;
}

.news-comments__head h2 {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 1.3rem;
  color: var(--text);
}

.news-comments__count {
  font-size: 0.8rem;
  color: var(--text-faint);
}

.news-comments__closed,
.news-comments__login {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 16px;
  font-size: 0.88rem;
  color: var(--text-muted);
  background: var(--bg-soft);
  border-radius: var(--radius);
  margin-bottom: 18px;
}

.news-comments__link {
  color: var(--brand);
  cursor: pointer;
  text-decoration: underline;
}

.news-comments__form {
  margin-bottom: 24px;
}

.news-comments__form-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
}

.news-comments__tree {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.news-comments__empty {
  padding: 18px 0;
  color: var(--text-faint);
  font-size: 0.9rem;
}
</style>
