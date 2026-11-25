/**
 * WebSocket-уведомления модерации.
 *
 * Соединение поднимается только для администраторов (сервер закрывает
 * соединение кодом 4403 всем остальным). Токен передаётся в query —
 * WebSocket не умеет заголовки авторизации.
 *
 * Обработчики событий регистрируются страницами/компонентами; сервис
 * один на приложение, переподключение — с экспоненциальной задержкой.
 */

import { reactive } from "vue";
import type { WsEvent } from "@/types/news";

type Listener = (event: WsEvent) => void;

interface NotificationState {
  connected: boolean;
  /** Счётчик заблокированных комментариев с момента открытия панели. */
  blockedUnread: number;
}

export const notificationState = reactive<NotificationState>({
  connected: false,
  blockedUnread: 0
});

let socket: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectDelay = 1000;
let manualClose = false;

const listeners = new Set<Listener>();

export function onNotification(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit(event: WsEvent) {
  listeners.forEach(listener => listener(event));
}

function socketUrl(token: string): string {
  const scheme = window.location.protocol === "https:" ? "wss" : "ws";

  // Используем специфичный хост для WebSocket, если указан в переменных окружения
  // При запуске через Docker нужно использовать backend:8000 вместо localhost:8080
  const wsHost =
    import.meta.env.VITE_WS_HOST ||
    (window.location.hostname === "localhost"
      ? window.location.host
      : "backend:8000");
  return `${scheme}://${wsHost}/ws/notifications/?token=${encodeURIComponent(token)}`;
}

function scheduleReconnect(token: string) {
  if (manualClose || reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect(token);
  }, reconnectDelay);
  // 1s -> 2s -> 4s ... максимум 30s.
  reconnectDelay = Math.min(reconnectDelay * 2, 30000);
}

export function connect(token: string) {
  // Уже открыто то же соединение — не дублируем.
  if (
    socket &&
    (socket.readyState === WebSocket.OPEN ||
      socket.readyState === WebSocket.CONNECTING)
  ) {
    return;
  }
  manualClose = false;

  try {
    socket = new WebSocket(socketUrl(token));
  } catch {
    scheduleReconnect(token);
    return;
  }

  socket.onopen = () => {
    notificationState.connected = true;
    reconnectDelay = 1000;
  };

  socket.onmessage = raw => {
    let event: WsEvent;
    try {
      event = JSON.parse(raw.data) as WsEvent;
    } catch {
      return;
    }
    if (event.event === "comment.blocked") {
      notificationState.blockedUnread += 1;
    }
    emit(event);
  };

  socket.onclose = closeEvent => {
    notificationState.connected = false;
    socket = null;
    // 4403 — нет прав: переподключаться бессмысленно.
    if (closeEvent.code === 4403) {
      manualClose = true;
      return;
    }
    if (!manualClose) scheduleReconnect(token);
  };

  socket.onerror = () => {
    socket?.close();
  };
}

export function disconnect() {
  manualClose = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  socket?.close();
  socket = null;
  notificationState.connected = false;
}

export function clearBlockedUnread() {
  notificationState.blockedUnread = 0;
}
