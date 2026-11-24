/**
 * Типы модуля «Новости».
 *
 * Соответствуют сериализаторам backend/apps/news/serializers.py.
 */

// --- Публикации ---

export interface NewsListItem {
  id: number;
  title: string;
  lead: string;
  cover_url: string;
  published_at: string | null;
  created_at: string;
  is_pinned: boolean;
  allow_comments: boolean;
  comments_count: number;
  is_published: boolean;
  cover_status: "pending" | "processing" | "ready" | "error";
}

export interface NewsPostDetail extends NewsListItem {
  body: string;
  cover_full_url: string;
  is_published: boolean;
}

export interface NewsPostPayload {
  title: string;
  lead: string;
  body: string;
  is_published: boolean;
  is_pinned: boolean;
  allow_comments: boolean;
  /** Удалить текущую обложку (multipart не передаёт null в FileField). */
  remove_cover?: boolean;
}

// --- Комментарии ---

export interface CommentAuthor {
  id: number;
  first_name: string;
  last_name: string;
}

export interface NewsComment {
  id: number;
  post: number;
  parent: number | null;
  author: CommentAuthor;
  text: string;
  status: "published" | "blocked";
  is_blocked: boolean;
  created_at: string;
}

export interface BlockedComment extends NewsComment {
  post_title: string;
}

// --- События WebSocket ---

export interface WsEvent {
  event: "connected" | "comment.blocked";
  payload: Record<string, unknown>;
}
