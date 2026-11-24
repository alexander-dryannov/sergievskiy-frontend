import api from "@/services/api";
import type {
  BlockedComment,
  NewsComment,
  NewsListItem,
  NewsPostDetail,
  NewsPostPayload
} from "@/types/news";

/** Стандартная страница DRF PageNumberPagination. */
export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

function buildFormData(
  payload: Partial<NewsPostPayload>,
  cover?: File | null
): FormData {
  const form = new FormData();
  if (payload.title !== undefined) form.append("title", payload.title);
  if (payload.lead !== undefined) form.append("lead", payload.lead);
  if (payload.body !== undefined) form.append("body", payload.body);
  if (payload.is_published !== undefined)
    form.append("is_published", String(payload.is_published));
  if (payload.is_pinned !== undefined)
    form.append("is_pinned", String(payload.is_pinned));
  if (payload.allow_comments !== undefined)
    form.append("allow_comments", String(payload.allow_comments));
  if (payload.remove_cover) form.append("remove_cover", "true");
  if (cover) form.append("cover", cover);
  return form;
}

// --- Чтение: доступно всем ---

export async function fetchNewsList(
  page = 1,
  excludePinned = false
): Promise<Paginated<NewsListItem>> {
  const { data } = await api.get<Paginated<NewsListItem>>("/news/posts/", {
    params: { page, ...(excludePinned ? { exclude_pinned: "true" } : {}) }
  });
  return data;
}

export async function fetchPinnedNews(): Promise<NewsListItem[]> {
  const { data } = await api.get<Paginated<NewsListItem> | NewsListItem[]>(
    "/news/posts/pinned/"
  );
  // pinned отдаёт ту же пагинацию, что и лента.
  return Array.isArray(data) ? data : data.results;
}

export async function fetchNewsPost(id: number): Promise<NewsPostDetail> {
  const { data } = await api.get<NewsPostDetail>(`/news/posts/${id}/`);
  return data;
}

// --- Комментарии: чтение всем, запись авторизованным ---

export async function fetchComments(postId: number): Promise<NewsComment[]> {
  const { data } = await api.get<NewsComment[]>(
    `/news/posts/${postId}/comments/`
  );
  return data;
}

export async function createComment(
  postId: number,
  text: string,
  parent?: number | null
): Promise<NewsComment> {
  const { data } = await api.post<NewsComment>(
    `/news/posts/${postId}/comments/`,
    {
      text,
      ...(parent ? { parent } : {})
    }
  );
  return data;
}

// --- Запись: только администраторы (403 для остальных на сервере) ---

export async function createNews(
  payload: NewsPostPayload,
  cover?: File | null
): Promise<NewsPostDetail> {
  const form = buildFormData(payload, cover);
  const { data } = await api.post<NewsPostDetail>("/news/posts/", form, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return data;
}

export async function updateNews(
  id: number,
  patch: Partial<NewsPostPayload>,
  cover?: File | null
): Promise<NewsPostDetail> {
  // PUT требует полного тела, поэтому PATCH: он принимает частичный набор
  // и multipart с новой обложкой.
  const form = buildFormData(patch, cover);
  const { data } = await api.patch<NewsPostDetail>(`/news/posts/${id}/`, form, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return data;
}

export async function deleteNews(id: number): Promise<void> {
  await api.delete(`/news/posts/${id}/`);
}

// --- Модерация комментариев (админ) ---

export async function fetchBlockedComments(): Promise<BlockedComment[]> {
  const { data } = await api.get<BlockedComment[]>("/news/comments/blocked/");
  return data;
}

export async function publishComment(id: number): Promise<NewsComment> {
  const { data } = await api.post<NewsComment>(`/news/comments/${id}/publish/`);
  return data;
}

export async function deleteComment(id: number): Promise<void> {
  await api.delete(`/news/comments/${id}/`);
}
