import axios from "axios";

const API_URL = "/api";

const api = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" }
});

// --- JWT-интерцепторы ---

function clearStoredAuth() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
  localStorage.removeItem("user");
}

/**
 * Режим «ведутся работы»: выставляет флаг для гарда роутера и уводит
 * на заглушку. Возвращает true, если режим включён.
 */
async function enterMaintenanceIfNeeded(): Promise<boolean> {
  try {
    const { data } = await axios.get(`${API_URL}/settings/`);
    if (data?.maintenance_mode) {
      localStorage.setItem("maintenance_mode", "1");
      if (!window.location.pathname.startsWith("/maintenance")) {
        window.location.assign("/maintenance");
      }
      return true;
    }
  } catch {
    // Настройки недоступны — работаем как обычно.
  }
  return false;
}

api.interceptors.request.use(config => {
  const token = localStorage.getItem("access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  response => response,
  async error => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem("refresh_token");
      if (refreshToken) {
        try {
          const { data } = await axios.post(`${API_URL}/auth/refresh/`, {
            refresh: refreshToken
          });
          localStorage.setItem("access_token", data.access);
          if (data.refresh) {
            localStorage.setItem("refresh_token", data.refresh);
          }
          originalRequest.headers.Authorization = `Bearer ${data.access}`;
          return api(originalRequest);
        } catch {
          clearStoredAuth();
          // Сессия аннулирована — возможно, включили режим работ.
          if (!(await enterMaintenanceIfNeeded())) {
            window.location.reload();
          }
        }
      } else {
        clearStoredAuth();
        await enterMaintenanceIfNeeded();
      }
    }

    return Promise.reject(error);
  }
);

export default api;
