<script setup lang="ts">
import { ref } from "vue";
import { formatDateTime } from "@/utils/date";
import { useAuthStore } from "@/stores/auth";
import type { NewsComment } from "@/types/news";

const props = defineProps<{
  comment: NewsComment;
  /** Дети этого комментария (прямые ответы). */
  childrenMap: Map<number, NewsComment[]>;
  canReply: boolean;
  /** Глубина вложенности для ограничения отступов на мобильных. */
  depth?: number;
}>();

const emit = defineEmits<{
  (e: "reply", parentId: number, text: string): void;
}>();

const auth = useAuthStore();
const replying = ref(false);
const replyText = ref("");
const submitting = ref(false);

function initials(comment: NewsComment): string {
  const first = comment.author?.first_name?.[0] ?? "";
  const last = comment.author?.last_name?.[0] ?? "";
  return (first + last).toUpperCase() || "?";
}

function authorName(comment: NewsComment): string {
  const name =
    `${comment.author?.first_name ?? ""} ${comment.author?.last_name ?? ""}`.trim();
  return name || "Прихожанин";
}

function toggleReply() {
  replying.value = !replying.value;
}

async function submitReply() {
  const text = replyText.value.trim();
  if (!text) return;
  submitting.value = true;
  try {
    emit("reply", props.comment.id, text);
    replyText.value = "";
    replying.value = false;
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="comment-node">
    <div class="comment-node__main">
      <q-avatar size="34px" class="comment-node__avatar">
        {{ initials(comment) }}
      </q-avatar>
      <div class="comment-node__content">
        <div class="comment-node__head">
          <span class="comment-node__author">{{ authorName(comment) }}</span>
          <span class="comment-node__date">{{
            formatDateTime(comment.created_at)
          }}</span>
        </div>
        <p class="comment-node__text">{{ comment.text }}</p>
        <button
          v-if="canReply"
          type="button"
          class="comment-node__reply"
          @click="toggleReply"
        >
          {{ replying ? "Отмена" : "Ответить" }}
        </button>

        <div v-if="replying" class="comment-node__form">
          <q-input
            v-model="replyText"
            type="textarea"
            autogrow
            dense
            outlined
            placeholder="Ваш ответ..."
            maxlength="2000"
          />
          <div class="comment-node__form-actions">
            <q-btn
              unelevated
              no-caps
              dense
              color="primary"
              size="sm"
              label="Ответить"
              :loading="submitting"
              :disable="!replyText.trim()"
              @click="submitReply"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Ответы: визуальное смещение вправо -->
    <div
      v-if="childrenMap.get(comment.id)?.length"
      class="comment-node__children"
      :class="{ 'comment-node__children--deep': (depth ?? 0) >= 3 }"
    >
      <CommentNode
        v-for="child in childrenMap.get(comment.id)"
        :key="child.id"
        :comment="child"
        :children-map="childrenMap"
        :can-reply="canReply"
        :depth="(depth ?? 0) + 1"
        @reply="(parentId, text) => emit('reply', parentId, text)"
      />
    </div>
  </div>
</template>

<style scoped>
.comment-node__main {
  display: flex;
  gap: 12px;
}

.comment-node__avatar {
  flex: none;
  background: linear-gradient(145deg, var(--brand-soft), var(--sage-soft));
  color: var(--brand-dark);
  font-size: 0.78rem;
  font-weight: 600;
  border: 1px solid var(--border);
}

.comment-node__content {
  flex: 1;
  min-width: 0;
}

.comment-node__head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}

.comment-node__author {
  font-weight: 600;
  color: var(--text);
  font-size: 0.9rem;
}

.comment-node__date {
  font-size: 0.75rem;
  color: var(--text-faint);
}

.comment-node__text {
  margin: 4px 0 0;
  font-size: 0.92rem;
  line-height: 1.55;
  color: var(--text);
  white-space: pre-wrap;
  word-break: break-word;
}

.comment-node__reply {
  margin-top: 6px;
  padding: 0;
  border: none;
  background: none;
  color: var(--brand);
  font-size: 0.8rem;
  font-weight: 500;
  cursor: pointer;
}

.comment-node__reply:hover {
  color: var(--brand-dark);
}

.comment-node__form {
  margin-top: 10px;
}

.comment-node__form-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}

/* Смещение ответов вправо; на глубоких уровнях отступ меньше,
   чтобы ветка не упиралась в край экрана (mobile-first). */
.comment-node__children {
  margin-top: 14px;
  margin-left: 17px;
  padding-left: 16px;
  border-left: 2px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.comment-node__children--deep {
  margin-left: 8px;
  padding-left: 10px;
}

.comment-node__children .comment-node__children {
  margin-top: 14px;
}
</style>
